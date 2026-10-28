"use client";

import { AlertCircle, Check, Copy, Download, Keyboard, Link2, Plus, Square, UserRound, Wand2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAccount } from "@/hooks/useAccount";
import { useCloudSync } from "@/hooks/useCloudSync";
import { useGeneration } from "@/hooks/useGeneration";
import { usePrefetch } from "@/hooks/usePrefetch";
import { parseAvoidWords } from "@/lib/brand";
import { copyToClipboard, downloadText } from "@/lib/download";
import { campaignToMarkdown, slugify } from "@/lib/format";
import { sampleCampaign } from "@/lib/mock-fixtures";
import {
  clearHistory,
  DEFAULT_PREFS,
  deleteCampaign,
  historyStore,
  migrateLegacyStorage,
  prefsStore,
  saveCampaign,
  updatePrefs,
  voicesStore,
} from "@/lib/storage";
import { activeFlags, flagKey, needsLook, SECTION_LABEL } from "@/lib/flags";
import { encodeShare, MAX_LINK_CHARS, toShared } from "@/lib/share-link";
import { resolvePerspective } from "@/lib/perspective";
import { normalizeYoutubeInput } from "@/lib/transcript";
import type { Campaign, ExtraId, FormatId, Perspective, SectionId, TextFlag } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { BrandSheet } from "./BrandSheet";
import { ChannelTabs, CHANNELS, type ChannelId } from "./ChannelTabs";
import { FlagsContext } from "./FlagsContext";
import { ClipsPanel, HooksPanel, LinkedInPanel, NewsletterPanel, ThreadPanel, type PanelProps } from "./Channels";
import { ArticlePanel, CaptionsPanel, YoutubePanel, type ExtraPanelProps } from "./ExtraPanels";
import { HistorySheet } from "./HistorySheet";
import { RestyleSheet } from "./RestyleSheet";
import { ShortcutsSheet } from "./ShortcutsSheet";
import { SourceInfo } from "./SourceInfo";
import { SourcePanel } from "./SourcePanel";
import { StartView } from "./StartView";
import { StyleChips, type VideoSetting } from "./StyleChips";
import { WeekPanel } from "./WeekPanel";

// What the server calls the author of pasted text (lib/server/source.ts).
const PASTED_AUTHOR = "Direct source";

const SECTION_NAMES: Record<SectionId, string> = {
  hooks: "the hooks",
  thread: "the X thread",
  linkedin: "the LinkedIn post",
  clips: "the clip moments",
  newsletter: "the newsletter",
};

/** The tab each section is read in, so a flag can point at it. */
const TAB_FOR_SECTION: Record<FormatId, ChannelId> = {
  thread: "x",
  linkedin: "linkedin",
  newsletter: "newsletter",
  hooks: "hooks",
  clips: "clips",
  article: "article",
  youtube: "youtube",
  captions: "captions",
};

const TAB_FOR_WEEK_ITEM = { x: "x", linkedin: "linkedin", newsletter: "newsletter", hooks: "hooks", clips: "clips" } as const;

/** True once the page has hydrated, so anything read from browser storage is the real value. */
const subscribeNever = () => () => undefined;

export function Studio({ initialId }: { initialId?: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const gen = useGeneration();
  const { state } = gen;

  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const voices = useSyncExternalStore(voicesStore.subscribe, voicesStore.getSnapshot, voicesStore.getServerSnapshot);
  const history = useSyncExternalStore(historyStore.subscribe, historyStore.getSnapshot, historyStore.getServerSnapshot);
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);

  const [url, setUrl] = useState(() => params.get("url") ?? "");
  const [pasted, setPasted] = useState("");
  const [showPaste, setShowPaste] = useState(() => params.get("mode") === "paste");
  const [channel, setChannel] = useState<ChannelId>("x");
  // The playhead on the source strip, and, separately, the cited moment a post has opened inline.
  // Keeping them apart means opening a chip far down the page never grows the card at the top.
  const [activeSec, setActiveSec] = useState<number | null>(null);
  const [openSec, setOpenSec] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [restyleOpen, setRestyleOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  // The id of the work whose lighter-model notice was closed, so it stays closed for that work only.
  const [dismissedNotice, setDismissedNotice] = useState<string | null>(null);

  const account = useAccount();
  const cloud = useCloudSync(Boolean(account?.user));

  const running = state.phase === "running";
  const campaign = state.campaign;
  const voiceSample = voices.find((v) => v.id === prefs.voiceId)?.sample ?? "";
  const prefetch = usePrefetch(url, !running);

  // Whose video this is. "auto" is worked out from the channel; anything else is the person's own choice.
  const [perspectiveChoice, setPerspectiveChoice] = useState<"auto" | Perspective>("auto");
  const [speaker, setSpeaker] = useState("");
  // A pasted transcript has no channel, so it is remembered under the name the server gives pasted work.
  const channelName = campaign ? campaign.videoAuthor : url.trim() ? (prefetch.author ?? "") : showPaste && pasted.trim() ? PASTED_AUTHOR : "";
  const autoPerspective = resolvePerspective({
    channel: channelName,
    displayName: prefs.displayName,
    brandChannel: prefs.brandChannel,
    history,
  });
  const perspective = perspectiveChoice === "auto" ? autoPerspective.perspective : perspectiveChoice;
  const video: VideoSetting = { choice: perspectiveChoice, perspective, onChoice: setPerspectiveChoice, speaker, onSpeaker: setSpeaker };
  const perspectiveParams = useMemo(
    () => ({
      perspective,
      speaker: perspective === "other" ? speaker.trim() || undefined : undefined,
      perspectiveSource: perspectiveChoice === "auto" ? ("auto" as const) : ("user" as const),
    }),
    [perspective, speaker, perspectiveChoice]
  );

  const notify = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((t) => (t === message ? null : t)), 2600);
  }, []);

  // Bring saved work from earlier versions across, once.
  useEffect(() => {
    migrateLegacyStorage();
  }, []);

  // Save every finished or edited campaign.
  const { schedulePush } = cloud;
  useEffect(() => {
    if (state.phase === "done" && state.campaign) {
      saveCampaign(state.campaign);
      schedulePush(state.campaign);
    }
  }, [state.phase, state.campaign, schedulePush]);

  // Opening /studio/<id> brings that piece of work back. It waits for the history to be read from
  // the browser, and again for work arriving from the account on a new device.
  const openedFromUrl = useRef<string | null>(null);
  const reopen = (c: Campaign) => {
    gen.load(c);
    setPerspectiveChoice(c.perspectiveSource === "user" && c.perspective ? c.perspective : "auto");
    setSpeaker(c.speaker ?? "");
    setActiveSec(null);
    setOpenSec(null);
    setChannel("week");
  };
  const reopenRef = useRef(reopen);
  useEffect(() => {
    reopenRef.current = reopen;
  });
  useEffect(() => {
    if (!initialId || campaign || openedFromUrl.current === initialId) return;
    const found = history.find((c) => c.id === initialId);
    if (!found) return;
    openedFromUrl.current = initialId;
    reopenRef.current(found);
  }, [initialId, history, campaign]);

  // The address always names the work on screen, so reload, back and bookmarks all land on it.
  // It also depends on the router's own idea of the path: if the router rewrites the address
  // back, this puts it right again instead of leaving the bar and the screen out of step.
  const campaignId = campaign?.id ?? null;
  const hadCampaign = useRef(false);
  useEffect(() => {
    if (campaignId) hadCampaign.current = true;
    const target = campaignId ? `/studio/${campaignId}` : hadCampaign.current ? "/studio" : null;
    if (target && pathname !== target) window.history.replaceState(null, "", target);
  }, [campaignId, pathname]);

  const start = useCallback(() => {
    const typed = url.trim();
    const text = showPaste ? pasted.trim() : "";
    if (!typed && !text) return;
    // Accept links without "https://", and show the cleaned link back in the box.
    const video = typed ? normalizeYoutubeInput(typed) : null;
    if (typed && !text && !video) {
      setLocalError("That doesn't look like a YouTube link. Check it, or paste the transcript instead.");
      return;
    }
    const link = video?.url ?? typed;
    if (video && link !== url) setUrl(link);
    setLocalError(null);
    setActiveSec(null);
    setOpenSec(null);
    setChannel("x");
    void gen.generate({
      youtubeUrl: link || undefined,
      pastedTranscript: text || undefined,
      tone: prefs.tone,
      audience: prefs.audience,
      voiceSample,
      includeEmojis: prefs.includeEmojis,
      brand: { avoidWords: prefs.avoidWords, signOff: prefs.signOff },
      ...perspectiveParams,
    });
  }, [gen, url, pasted, showPaste, perspectiveParams, prefs.tone, prefs.audience, prefs.includeEmojis, prefs.avoidWords, prefs.signOff, voiceSample]);

  // Arriving from the landing page with a link starts straight away. The `go` flag is removed
  // from the URL once used, so a refresh does not start a second run. (No "already started" ref:
  // React Strict Mode unmounts and remounts in development, which aborts the first request, so
  // the effect must be able to start again.)
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });
  useEffect(() => {
    if (params.get("go") !== "1") return;
    startRef.current();
    window.history.replaceState(null, "", "/studio");
  }, [params]);

  const loadSample = () => {
    gen.load(sampleCampaign());
    setActiveSec(null);
    setOpenSec(null);
    setChannel("x");
  };

  const newVideo = useCallback(() => {
    gen.reset();
    setUrl("");
    setPasted("");
    setShowPaste(false);
    setActiveSec(null);
    setOpenSec(null);
    setLocalError(null);
    setChannel("x");
  }, [gen]);

  const regenerate = (section: SectionId) => void gen.regenerate(section);

  // Another format from the same video. It needs the source, like restyling does.
  const addFormat = (id: ExtraId) => {
    if (!gen.addFormat(id)) {
      notify("This work was opened from history without its source. Start a new video to add formats.");
      return;
    }
    setChannel(id);
  };

  const restyle = () => {
    const started = gen.restyle({
      tone: prefs.tone,
      audience: prefs.audience,
      voiceSample,
      includeEmojis: prefs.includeEmojis,
      brand: { avoidWords: prefs.avoidWords, signOff: prefs.signOff },
      ...perspectiveParams,
    });
    if (!started) notify("This work was opened from history without its source. Start a new video to restyle it.");
  };
  // Restyling needs the source. A reopened video can be fetched again; reopened pasted text cannot.
  const canRestyle = Boolean(state.meta) || Boolean(campaign?.youtubeUrl);

  const copyAll = async () => {
    if (!campaign) return;
    notify((await copyToClipboard(campaignToMarkdown(campaign, prefs.numberedThread))) ? "Copied everything" : "Couldn't reach the clipboard");
  };

  // The posts travel inside the link, so nothing is stored anywhere and it works without an account.
  const share = async () => {
    if (!campaign) return;
    const name = prefs.displayName === DEFAULT_PREFS.displayName ? "" : prefs.displayName.trim();
    const link = `${window.location.origin}/share#${await encodeShare(toShared(campaign, name))}`;
    if (link.length > MAX_LINK_CHARS) {
      notify("That is too much to fit in a link. Use Download .md instead");
      return;
    }
    notify((await copyToClipboard(link)) ? "Link copied. Anyone who has it can read these posts" : "Couldn't reach the clipboard");
  };

  const download = () => {
    if (!campaign) return;
    downloadText(`scriptmatrix-${slugify(campaign.videoTitle)}.md`, campaignToMarkdown(campaign, prefs.numberedThread), "text/markdown");
  };

  // A chip opens the moment it cites; pressing it again closes it.
  const toggleMoment = (sec: number) => setOpenSec((current) => (current === sec ? null : sec));

  // Keyboard shortcuts. Keys that are plain letters or digits never fire while typing in a box.
  const keysRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    keysRef.current = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setHistoryOpen(true);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.key === "?") {
        setShortcutsOpen(true);
      } else if (campaign && /^[1-6]$/.test(e.key)) {
        const tab = CHANNELS[Number(e.key) - 1];
        if (tab) setChannel(tab.id);
      } else if (campaign && !running && e.key.toLowerCase() === "n") {
        newVideo();
      }
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keysRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const panelProps = (section: SectionId): PanelProps | null =>
    campaign
      ? {
          campaign,
          section: state.sections[section],
          voiceSample,
          running,
          displayName: prefs.displayName,
          handle: prefs.handle,
          headline: prefs.headline,
          avoid: parseAvoidWords(prefs.avoidWords),
          activeSec: openSec,
          onEdit: gen.edit,
          onRegenerate: () => regenerate(section),
          onCopied: (label) => notify(`${label} copied`),
          onNotice: notify,
          onJump: toggleMoment,
        }
      : null;

  const activePanel = (() => {
    const t = panelProps("thread");
    const l = panelProps("linkedin");
    const c = panelProps("clips");
    const h = panelProps("hooks");
    const n = panelProps("newsletter");
    if (!campaign || !t || !l || !c || !h || !n) return null;
    const extra = (id: ExtraId): ExtraPanelProps => ({
      campaign,
      state: state.extras[id],
      voiceSample,
      running,
      avoid: parseAvoidWords(prefs.avoidWords),
      onEdit: gen.edit,
      onRegenerate: () => addFormat(id),
      onCopied: t.onCopied,
    });
    switch (channel) {
      case "article":
        return <ArticlePanel {...extra("article")} />;
      case "youtube":
        return <YoutubePanel {...extra("youtube")} />;
      case "captions":
        return <CaptionsPanel {...extra("captions")} />;
      case "week":
        return (
          <WeekPanel
            campaign={campaign}
            numbered={prefs.numberedThread}
            running={running}
            onEdit={gen.edit}
            onCopied={t.onCopied}
            onNotice={notify}
            onOpenTab={(tab) => setChannel(TAB_FOR_WEEK_ITEM[tab])}
          />
        );
      case "x":
        return <ThreadPanel {...t} numbered={prefs.numberedThread} onNumbered={(v) => updatePrefs({ numberedThread: v })} />;
      case "linkedin":
        return <LinkedInPanel {...l} />;
      case "clips":
        return <ClipsPanel {...c} />;
      case "hooks":
        return <HooksPanel {...h} />;
      case "newsletter":
        return <NewsletterPanel {...n} />;
    }
  })();

  // Lines the transcript does not back up. Only the serious ones are counted; minor notes show in place.
  const worthALook = campaign ? needsLook(activeFlags(campaign)) : [];
  const flagCounts: Partial<Record<ChannelId, number>> = {};
  for (const f of worthALook) flagCounts[TAB_FOR_SECTION[f.section]] = (flagCounts[TAB_FOR_SECTION[f.section]] ?? 0) + 1;
  const dismissFlag = (flag: TextFlag) =>
    gen.edit((c) => ({ ...c, dismissedFlags: [...(c.dismissedFlags ?? []), flagKey(flag)] }));

  const totalSec = state.timings?.total ? (state.timings.total / 1000).toFixed(0) : null;
  const sourceError = localError ?? (state.phase === "error" ? state.error : null);
  const sourceErrorAction = localError ? null : state.errorAction;
  const missingWork = hydrated && Boolean(initialId) && !campaign && state.phase === "idle";

  return (
    <div className="min-h-screen">
      <header className="glass sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-14 w-full max-w-[1100px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden border-l pl-3 text-sm text-muted sm:inline">Studio</span>
          </div>
          <div className="flex items-center gap-1">
            <HistorySheet
              items={history}
              activeId={campaign?.id}
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              onOpen={reopen}
              onDelete={(id) => {
                deleteCampaign(id);
                cloud.remove(id);
              }}
              onClear={() => {
                for (const c of history) cloud.remove(c.id);
                clearHistory();
              }}
            />
            <Link href="/#pricing" className={cn(buttonVariants({ variant: "quiet", size: "sm" }), "hidden sm:inline-flex")}>
              Pricing
            </Link>
            <Button variant="quiet" size="sm" onClick={() => setBrandOpen(true)}>
              <UserRound /> <span className="max-sm:sr-only">Brand kit</span>
            </Button>
            <Button variant="quiet" size="icon" className="hidden sm:inline-flex" aria-label="Keyboard shortcuts" onClick={() => setShortcutsOpen(true)}>
              <Keyboard />
            </Button>
            <AccountMenu account={account} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <ShortcutsSheet open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <BrandSheet open={brandOpen} onOpenChange={setBrandOpen} />
      <RestyleSheet open={restyleOpen} onOpenChange={setRestyleOpen} onApply={restyle} video={video} />

      <div className="sr-only" aria-live="polite">
        {running ? `Working: ${state.stage}` : toast ?? ""}
      </div>

      {!campaign ? (
        <StartView
          notice={
            missingWork ? (
              <>
                That piece of work isn&apos;t saved on this device. It may have been deleted, interrupted before it finished, or
                made on another device. Start a new one below.
              </>
            ) : undefined
          }
          onPreset={(link) => {
            setUrl(link);
            setLocalError(null);
          }}
          onSample={loadSample}
        >
          <SourcePanel
            url={url}
            onUrl={(v) => {
              setUrl(v);
              setLocalError(null);
            }}
            pasted={pasted}
            onPasted={setPasted}
            showPaste={showPaste || state.needsTranscript}
            onShowPaste={setShowPaste}
            prefetch={prefetch}
            running={running}
            stage={state.stage}
            onSubmit={start}
            onCancel={gen.cancel}
            error={sourceError}
            errorAction={sourceErrorAction}
            onSample={loadSample}
            footer={<StyleChips video={video} />}
          />
        </StartView>
      ) : (
        <FlagsContext.Provider value={{ flags: campaign ? activeFlags(campaign) : [], sourceId: state.meta?.sourceId ?? null, onDismiss: dismissFlag }}>
        <main className="settle mx-auto w-full max-w-[860px] space-y-6 px-4 pb-32 pt-6 sm:px-6 sm:pt-8">
          <SourceInfo
            campaign={campaign}
            live={running && !campaign.timeline}
            activeSec={activeSec}
            onActiveSec={setActiveSec}
            onPinSelect={(pin) => {
              setActiveSec(pin.sec);
              setChannel(pin.id.startsWith("clip") ? "clips" : "x");
            }}
            action={
              running ? (
                <Button variant="outline" size="sm" onClick={gen.cancel}>
                  <Square className="size-3 fill-current" /> Stop
                </Button>
              ) : (
                <div className="flex items-center gap-1.5">
                  {canRestyle && (
                    <Button variant="outline" size="sm" onClick={() => setRestyleOpen(true)}>
                      <Wand2 /> <span className="max-sm:sr-only">Restyle</span>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={newVideo}>
                    <Plus /> <span className="max-sm:sr-only">New video</span>
                  </Button>
                </div>
              )
            }
          />

          <div className="space-y-4">
            {worthALook.length > 0 && !running && (
              <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-surface)] border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  {worthALook.length} {worthALook.length === 1 ? "line needs" : "lines need"} a look
                  {": "}
                  {Object.entries(
                    worthALook.reduce<Record<string, number>>((acc, f) => ({ ...acc, [SECTION_LABEL[f.section]]: (acc[SECTION_LABEL[f.section]] ?? 0) + 1 }), {})
                  )
                    .map(([name, n]) => `${name} ${n}`)
                    .join(", ")}
                </span>
                <button
                  type="button"
                  onClick={() => setChannel(TAB_FOR_SECTION[worthALook[0].section])}
                  className="font-medium underline underline-offset-4 hover:no-underline"
                >
                  Review
                </button>
              </p>
            )}
            <ChannelTabs
              active={channel}
              onChange={setChannel}
              sections={state.sections}
              extras={state.extras}
              campaign={campaign}
              canAdd={canRestyle && !running}
              onAddFormat={addFormat}
              flagCounts={flagCounts}
            />

            {campaign.degraded && campaign.degraded.length > 0 && dismissedNotice !== campaign.id && (
              <div role="status" className="flex items-start gap-2.5 rounded-[var(--radius-surface)] border border-warn/40 bg-warn-soft p-3.5 text-sm text-warn">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p className="min-w-0 flex-1">
                  The main writing model was not available, so {campaign.degraded.map((s) => SECTION_NAMES[s]).join(", ")}{" "}
                  {campaign.degraded.length === 1 ? "was" : "were"} written by a lighter one and may read flatter. Regenerate{" "}
                  {campaign.degraded.length === 1 ? "it" : "them"} later for the full version.
                </p>
                <button
                  type="button"
                  onClick={() => setDismissedNotice(campaign.id)}
                  className="shrink-0 font-medium underline underline-offset-4 hover:no-underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {state.phase === "error" && state.error && (
              <p role="alert" className="flex items-start gap-2.5 rounded-[var(--radius-surface)] border border-live/40 bg-live/10 p-3.5 text-sm">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-live" aria-hidden="true" />
                <span>
                  {state.error}{" "}
                  {state.errorAction === "login" && (
                    <Link href="/login?next=/studio" className="font-medium text-accent underline underline-offset-4">
                      Sign in
                    </Link>
                  )}
                  {state.errorAction === "upgrade" && (
                    <Link href="/#pricing" className="font-medium text-accent underline underline-offset-4">
                      See plans
                    </Link>
                  )}
                </span>
              </p>
            )}

            {(running || (state.phase === "done" && totalSec)) && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                {running ? (
                  <>
                    <span className="flex items-center gap-2">
                      <span className="pulse-live size-2 rounded-full bg-accent" aria-hidden="true" />
                      {state.stage || "Working"}…
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      Finished in {totalSec} {totalSec === "1" ? "second" : "seconds"}. Edits save automatically in this browser.
                    </span>
                    {channel !== "week" && (
                      <button
                        type="button"
                        onClick={() => setChannel("week")}
                        className="font-medium text-accent underline underline-offset-4 hover:no-underline"
                      >
                        See your week plan
                      </button>
                    )}
                  </>
                )}
              </p>
            )}

            <div id="channel-panel" role="tabpanel" aria-labelledby={`tab-${channel}`} tabIndex={-1}>
              {activePanel}
            </div>
          </div>
        </main>
        </FlagsContext.Provider>
      )}

      {campaign && !running && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div className="glass pointer-events-auto flex items-center gap-1.5 rounded-full border p-1.5 shadow-[var(--shadow-pop)]">
            <Button variant="outline" size="md" className="rounded-full" onClick={copyAll}>
              <Copy /> Copy all
            </Button>
            <Button variant="outline" size="md" className="rounded-full" onClick={() => void share()} aria-label="Copy a link to share these posts">
              <Link2 /> <span className="max-sm:sr-only">Share</span>
            </Button>
            <Button variant="primary" size="md" className="rounded-full" onClick={download}>
              <Download /> Download .md
            </Button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="settle glass fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-[var(--shadow-pop)]"
        >
          <Check className="size-4 shrink-0 text-ok" aria-hidden="true" /> <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export { CHANNELS };
