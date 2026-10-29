import { PRODUCT_NAME } from "@/lib/site";
import { formatTimecode, stripThreadNumbering } from "./format";
import { TONES, type Campaign, type ClipMoment, type Hook, type ThreadPost, type VoiceProfile } from "./types";

// localStorage wrapped as external stores so React reads them with useSyncExternalStore
// (no setState-in-effect, no hydration mismatch).

export interface LocalStore<T> {
  subscribe: (cb: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (value: T) => void;
}

export function createLocalStore<T>(key: string, empty: T, normalize: (raw: unknown) => T): LocalStore<T> {
  let cachedRaw: string | null | undefined;
  let cachedValue = empty;
  const listeners = new Set<() => void>();

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === cachedRaw) return cachedValue;
      cachedRaw = raw;
      cachedValue = raw ? normalize(JSON.parse(raw)) : empty;
    } catch {
      cachedValue = empty;
    }
    return cachedValue;
  };

  return {
    subscribe(cb) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) cb();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: read,
    getServerSnapshot: () => empty,
    set(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        console.warn(`[${PRODUCT_NAME}] could not save to localStorage:`, err);
      }
      listeners.forEach((l) => l());
    },
  };
}

// --- Campaign history -----------------------------------------------------------

const HISTORY_LIMIT = 30;
const EMPTY_CAMPAIGNS: Campaign[] = [];

function normalizeCampaigns(raw: unknown): Campaign[] {
  if (!Array.isArray(raw)) return EMPTY_CAMPAIGNS;
  return raw.filter((c): c is Campaign => Boolean(c && typeof c === "object" && "id" in c && "thread" in c));
}

export const historyStore = createLocalStore<Campaign[]>(
  "scriptmatrix_campaigns_v2",
  EMPTY_CAMPAIGNS,
  normalizeCampaigns
);

export function saveCampaign(campaign: Campaign): void {
  const current = historyStore.getSnapshot();
  const next = [campaign, ...current.filter((c) => c.id !== campaign.id)].slice(0, HISTORY_LIMIT);
  historyStore.set(next);
}

export function deleteCampaign(id: string): void {
  historyStore.set(historyStore.getSnapshot().filter((c) => c.id !== id));
}

export function clearHistory(): void {
  historyStore.set([]);
}

// --- Voice profiles & preferences -----------------------------------------------------

const EMPTY_VOICES: VoiceProfile[] = [];

export const voicesStore = createLocalStore<VoiceProfile[]>(
  "scriptmatrix_voices",
  EMPTY_VOICES,
  (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (v): v is VoiceProfile =>
            Boolean(v) && typeof v.id === "string" && typeof v.sample === "string"
        )
      : EMPTY_VOICES
);

export function upsertVoice(voice: VoiceProfile): void {
  const current = voicesStore.getSnapshot();
  voicesStore.set([voice, ...current.filter((v) => v.id !== voice.id)].slice(0, 10));
}

export function deleteVoice(id: string): void {
  voicesStore.set(voicesStore.getSnapshot().filter((v) => v.id !== id));
}

export interface Prefs {
  tone: string;
  audience: string;
  includeEmojis: boolean;
  numberedThread: boolean;
  voiceId: string | null;
  /** Name shown on the X and LinkedIn previews. */
  displayName: string;
  /** Brand kit: handle without the @, LinkedIn headline, words to avoid, newsletter sign-off. */
  handle: string;
  headline: string;
  /** The channel or name the person publishes under, so their own videos are not treated as someone else's. */
  brandChannel: string;
  avoidWords: string;
  signOff: string;
}

export const DEFAULT_PREFS: Prefs = {
  tone: TONES[0],
  audience: "Founders, Builders & Operators",
  includeEmojis: false,
  numberedThread: true,
  voiceId: null,
  displayName: "Your Name",
  handle: "",
  headline: "",
  brandChannel: "",
  avoidWords: "",
  signOff: "",
};

export const prefsStore = createLocalStore<Prefs>(
  "scriptmatrix_prefs",
  DEFAULT_PREFS,
  (raw) => ({ ...DEFAULT_PREFS, ...(raw && typeof raw === "object" ? raw : {}) })
);

export function updatePrefs(patch: Partial<Prefs>): void {
  prefsStore.set({ ...prefsStore.getSnapshot(), ...patch });
}

// --- One-time migration from the earlier VerveCast / pre-rewrite formats ----------------

function migrateLegacyCampaign(raw: unknown): Campaign | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.videoId !== "string") return null;

  const thread: ThreadPost[] = [];
  for (const item of Array.isArray(o.twitterThread) ? o.twitterThread : []) {
    if (typeof item === "string") {
      const text = stripThreadNumbering(item);
      if (text) thread.push({ text });
    } else if (item && typeof item === "object") {
      const t = item as Record<string, unknown>;
      const text = typeof t.text === "string" ? t.text.trim() : "";
      if (text) thread.push({ text, sourceSec: typeof t.sourceSec === "number" ? t.sourceSec : undefined });
    }
  }

  const hooks: Hook[] = (Array.isArray(o.viralHooks) ? o.viralHooks : []).map((h, i) => {
    if (typeof h === "string") return { angle: `Variation ${i + 1}`, hook: h };
    const v = (h ?? {}) as Record<string, unknown>;
    return {
      angle: typeof v.angle === "string" ? v.angle : "Direct",
      hook: typeof v.hook === "string" ? v.hook : "",
    };
  });

  const clips: ClipMoment[] = (Array.isArray(o.clipHighlights) ? o.clipHighlights : []).map((c) => {
    const v = (c ?? {}) as Record<string, unknown>;
    const startSec = typeof v.startSec === "number" ? v.startSec : 0;
    const verification =
      v.verification === "Verified" || v.verification === "Paraphrased" || v.verification === "Not found"
        ? v.verification
        : "Paraphrased";
    return {
      startSec,
      timestamp: typeof v.timestamp === "string" ? v.timestamp : formatTimecode(startSec),
      headline: typeof v.headline === "string" ? v.headline : "Key moment",
      quote: typeof v.quote === "string" ? v.quote : "",
      verification,
    };
  });

  const createdRaw = typeof o.createdAt === "string" ? o.createdAt : "";
  return {
    id: o.id,
    createdAt: Number.isNaN(Date.parse(createdRaw)) ? new Date().toISOString() : createdRaw,
    youtubeUrl: typeof o.youtubeUrl === "string" ? o.youtubeUrl : "",
    videoId: o.videoId,
    videoTitle: typeof o.videoTitle === "string" ? o.videoTitle : "YouTube video",
    videoAuthor: typeof o.videoAuthor === "string" ? o.videoAuthor : "Creator",
    usedShowNotesOnly: Boolean(o.usedShowNotesOnly),
    timeline: o.timeline && typeof o.timeline === "object" ? (o.timeline as Campaign["timeline"]) : undefined,
    transcript: Array.isArray(o.transcriptPreview) ? (o.transcriptPreview as Campaign["transcript"]) : undefined,
    hasTiming: Boolean(o.timeline),
    tone: typeof o.tone === "string" ? o.tone : TONES[0],
    thesis: typeof o.thesis === "string" ? o.thesis : "",
    hooks,
    thread,
    linkedin: typeof o.linkedInPost === "string" ? o.linkedInPost : "",
    clips,
    newsletter: typeof o.newsletterBrief === "string" ? o.newsletterBrief : "",
  };
}

/** Pull saved work from the two earlier storage formats into the current one, once. */
export function migrateLegacyStorage(): void {
  try {
    const legacyKeys = [
      ["vervecast_manuscripts", "vervecast_voice_sample"],
      ["scriptmatrix_manuscripts", "scriptmatrix_voice_sample"],
    ] as const;
    const migrated: Campaign[] = [];
    let voiceSample = "";

    for (const [campaignsKey, voiceKey] of legacyKeys) {
      const raw = localStorage.getItem(campaignsKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            const c = migrateLegacyCampaign(entry);
            if (c) migrated.push(c);
          }
        }
        localStorage.removeItem(campaignsKey);
      }
      const voice = localStorage.getItem(voiceKey);
      if (voice) {
        voiceSample ||= voice;
        localStorage.removeItem(voiceKey);
      }
    }

    if (migrated.length > 0) {
      const existing = historyStore.getSnapshot();
      const ids = new Set(existing.map((c) => c.id));
      historyStore.set([...existing, ...migrated.filter((c) => !ids.has(c.id))].slice(0, HISTORY_LIMIT));
    }
    if (voiceSample.trim() && voicesStore.getSnapshot().length === 0) {
      const id = crypto.randomUUID();
      upsertVoice({ id, name: "My voice", sample: voiceSample });
      updatePrefs({ voiceId: id });
    }
  } catch (err) {
    console.warn(`[${PRODUCT_NAME}] legacy storage migration skipped:`, err);
  }
}

// --- First-visit tip ---------------------------------------------------------------------

/** True once the person has dismissed the short "how this works" tip on the start screen. */
export const introStore = createLocalStore<boolean>("scriptmatrix_intro_seen", false, (raw) => raw === true);
