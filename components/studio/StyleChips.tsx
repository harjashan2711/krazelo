"use client";

import { Check, ChevronDown, Mic2, Pencil, Plus, Trash2, UserRound, Users, Video } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { audienceLabel, AUDIENCE_INFO, TONE_INFO, toneLabel } from "@/lib/style-labels";
import { deleteVoice, prefsStore, updatePrefs, upsertVoice, voicesStore } from "@/lib/storage";
import { AUDIENCES, TONES, type Perspective } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_SAMPLE = 2000;

/** Whose video this is, as the studio holds it. "auto" means it is worked out, and can be changed. */
export interface VideoSetting {
  choice: "auto" | Perspective;
  /** What a run would use right now. */
  perspective: Perspective;
  onChoice: (choice: "auto" | Perspective) => void;
  speaker: string;
  onSpeaker: (name: string) => void;
}

const VIDEO_LABEL: Record<Perspective, string> = { other: "Someone else's", own: "Mine" };

function Chip({ icon, label, value, dimmed }: { icon: React.ReactNode; label: string; value: string; dimmed?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border bg-sage/60 pl-3 pr-2.5 text-sm hover:border-[color-mix(in_oklab,var(--ink)_28%,var(--line))] hover:bg-sage",
        dimmed && "opacity-60"
      )}
    >
      <span className="text-muted [&_svg]:size-3.5" aria-hidden="true">
        {icon}
      </span>
      <span className="text-muted">{label}</span>
      <span className="max-w-[10rem] truncate font-medium">{value}</span>
      <ChevronDown className="size-3.5 text-muted" aria-hidden="true" />
    </span>
  );
}

function Option({
  selected,
  title,
  hint,
  onSelect,
}: {
  selected: boolean;
  title: string;
  hint: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn("flex w-full items-start gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-left hover:bg-sage", selected && "bg-sage")}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
      <Check className={cn("mt-0.5 size-4 shrink-0 text-accent", !selected && "invisible")} aria-hidden="true" />
    </button>
  );
}

/** Tone, audience and voice as three small choices instead of a settings form. */
export function StyleChips({ video }: { video?: VideoSetting }) {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const voices = useSyncExternalStore(voicesStore.subscribe, voicesStore.getSnapshot, voicesStore.getServerSnapshot);
  const active = voices.find((v) => v.id === prefs.voiceId) ?? null;

  // Each menu closes as soon as a choice is made, so a pick never leaves a layer over the page.
  const [openMenu, setOpenMenu] = useState<"tone" | "audience" | "voice" | "video" | null>(null);
  const menu = (id: "tone" | "audience" | "voice" | "video") => ({
    open: openMenu === id,
    onOpenChange: (open: boolean) => {
      setOpenMenu(open ? id : null);
      if (!open && id === "voice") setEditing(null);
    },
  });
  const [editing, setEditing] = useState<"new" | "edit" | null>(null);
  const [name, setName] = useState("");
  const [sample, setSample] = useState("");

  const openEditor = (mode: "new" | "edit") => {
    setName(mode === "edit" && active ? active.name : "");
    setSample(mode === "edit" && active ? active.sample : "");
    setEditing(mode);
  };

  const save = () => {
    const trimmed = sample.trim();
    if (!trimmed) return;
    const id = editing === "edit" && active ? active.id : crypto.randomUUID();
    upsertVoice({ id, name: name.trim() || "My voice", sample: trimmed.slice(0, MAX_SAMPLE) });
    updatePrefs({ voiceId: id });
    setEditing(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Style">
      <Popover {...menu("tone")}>
        <PopoverTrigger aria-label={`Tone: ${toneLabel(prefs.tone)}`} className="rounded-full">
          <Chip icon={<Pencil />} label="Tone" value={toneLabel(prefs.tone)} dimmed={Boolean(active)} />
        </PopoverTrigger>
        <PopoverContent>
          <div role="menu" aria-label="Tone">
            {active && (
              <p className="px-3 pb-1 pt-2 text-sm text-muted">Your voice &ldquo;{active.name}&rdquo; is in use, so tone is a backup.</p>
            )}
            {TONES.map((t) => (
              <Option key={t} selected={prefs.tone === t} title={TONE_INFO[t].label} hint={TONE_INFO[t].hint} onSelect={() => {
                  updatePrefs({ tone: t });
                  setOpenMenu(null);
                }} />
            ))}
          </div>
          <label className="mt-1 flex items-center gap-2.5 border-t px-3 pb-2 pt-3 text-sm">
            <input
              type="checkbox"
              checked={prefs.includeEmojis}
              onChange={(e) => updatePrefs({ includeEmojis: e.target.checked })}
              className="size-4 accent-[var(--accent)]"
            />
            Allow an occasional emoji
          </label>
        </PopoverContent>
      </Popover>

      <Popover {...menu("audience")}>
        <PopoverTrigger aria-label={`Audience: ${audienceLabel(prefs.audience)}`} className="rounded-full">
          <Chip icon={<Users />} label="For" value={audienceLabel(prefs.audience)} />
        </PopoverTrigger>
        <PopoverContent>
          <div role="menu" aria-label="Audience">
            {AUDIENCES.map((a) => (
              <Option key={a} selected={prefs.audience === a} title={AUDIENCE_INFO[a].label} hint={AUDIENCE_INFO[a].hint} onSelect={() => {
                  updatePrefs({ audience: a });
                  setOpenMenu(null);
                }} />
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {video && (
        <Popover {...menu("video")}>
          <PopoverTrigger
            aria-label={`Whose video: ${video.choice === "auto" ? "Auto, " : ""}${VIDEO_LABEL[video.perspective]}`}
            className="rounded-full"
          >
            <Chip
              icon={<Video />}
              label="Video"
              value={`${video.choice === "auto" ? "Auto · " : ""}${VIDEO_LABEL[video.perspective]}`}
            />
          </PopoverTrigger>
          <PopoverContent>
            <div role="menu" aria-label="Whose video is this?">
              <Option
                selected={video.choice === "other"}
                title="Someone else's"
                hint={'Posts say "the speaker says…". Their stories stay theirs.'}
                onSelect={() => {
                  video.onChoice("other");
                  setOpenMenu(null);
                }}
              />
              <Option
                selected={video.choice === "own"}
                title="My own video"
                hint="Written in the first person, as you."
                onSelect={() => {
                  video.onChoice("own");
                  setOpenMenu(null);
                }}
              />
              <Option
                selected={video.choice === "auto"}
                title="Work it out"
                hint="Mine if the channel is yours in the Brand kit, or if you said so before. Otherwise someone else's."
                onSelect={() => {
                  video.onChoice("auto");
                  setOpenMenu(null);
                }}
              />
            </div>
            {video.perspective === "other" && (
              <div className="mt-1 border-t px-3 pb-2 pt-3">
                <label htmlFor="video-speaker" className="mb-1.5 block text-sm font-medium">
                  Speaker <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="video-speaker"
                  value={video.speaker}
                  onChange={(e) => video.onSpeaker(e.target.value)}
                  maxLength={80}
                  placeholder="Julian Treasure"
                  className="h-10 w-full rounded-[var(--radius-control)] border bg-paper px-3 text-sm placeholder:text-muted focus:border-accent"
                />
              </div>
            )}
          </PopoverContent>
        </Popover>
      )}

      <Popover {...menu("voice")}>
        <PopoverTrigger aria-label={`Voice: ${active ? active.name : "not set"}`} className="rounded-full">
          <Chip icon={<Mic2 />} label="Voice" value={active ? active.name : "Not set"} />
        </PopoverTrigger>
        <PopoverContent className="w-[min(26rem,calc(100vw-2rem))]">
          {editing ? (
            <div className="space-y-3 p-2.5">
              <div>
                <label htmlFor="voice-name" className="mb-1.5 block text-sm font-medium">
                  Name
                </label>
                <input
                  id="voice-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. My LinkedIn voice"
                  maxLength={40}
                  className="h-10 w-full rounded-[var(--radius-control)] border bg-paper px-3 text-sm placeholder:text-muted focus:border-accent"
                />
              </div>
              <div>
                <label htmlFor="voice-sample" className="mb-1.5 block text-sm font-medium">
                  A few paragraphs you wrote
                </label>
                <textarea
                  id="voice-sample"
                  value={sample}
                  onChange={(e) => setSample(e.target.value.slice(0, MAX_SAMPLE))}
                  rows={6}
                  placeholder="Paste something you have published. Posts and emails work well."
                  className="w-full rounded-[var(--radius-control)] border bg-paper p-3 text-sm leading-relaxed placeholder:text-muted focus:border-accent"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tabular text-muted">
                  {sample.length}/{MAX_SAMPLE}
                </span>
                <div className="flex gap-1.5">
                  <Button variant="quiet" size="sm" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" disabled={!sample.trim()} onClick={save}>
                    Save voice
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="px-3 pb-1 pt-2 text-sm text-muted">Paste a few paragraphs you wrote and the posts will follow your sentences.</p>
              <div role="menu" aria-label="Voice">
                <Option selected={!active} title="Use a tone" hint="No sample. Posts follow the tone you picked." onSelect={() => {
                    updatePrefs({ voiceId: null });
                    setOpenMenu(null);
                  }} />
                {voices.map((v) => (
                  <Option key={v.id} selected={prefs.voiceId === v.id} title={v.name} hint={`${v.sample.slice(0, 56).trim()}…`} onSelect={() => {
                      updatePrefs({ voiceId: v.id });
                      setOpenMenu(null);
                    }} />
                ))}
              </div>
              <div className="mt-1 flex items-center gap-1.5 border-t px-1.5 pt-2">
                <Button variant="ghost" size="sm" onClick={() => openEditor("new")}>
                  <Plus /> Add a voice
                </Button>
                {active && (
                  <>
                    <Button variant="quiet" size="sm" onClick={() => openEditor("edit")}>
                      <UserRound /> Edit
                    </Button>
                    <Button
                      variant="danger"
                      size="icon-sm"
                      aria-label={`Delete voice ${active.name}`}
                      onClick={() => {
                        deleteVoice(active.id);
                        updatePrefs({ voiceId: null });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
