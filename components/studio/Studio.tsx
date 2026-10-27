"use client";

import { AlertCircle, Check, Copy, Download, Plus, Square } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAccount } from "@/hooks/useAccount";
import { useCloudSync } from "@/hooks/useCloudSync";
import { useGeneration } from "@/hooks/useGeneration";
import { usePrefetch } from "@/hooks/usePrefetch";
import { copyToClipboard, downloadText } from "@/lib/download";
import { campaignToMarkdown, slugify } from "@/lib/format";
import { sampleCampaign } from "@/lib/mock-fixtures";
import {
  clearHistory,
  deleteCampaign,
  historyStore,
  migrateLegacyStorage,
  prefsStore,
  saveCampaign,
  updatePrefs,
  voicesStore,
} from "@/lib/storage";
import { extractVideoId } from "@/lib/transcript";
import type { SectionId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { ChannelTabs, CHANNELS, type ChannelId } from "./ChannelTabs";
import { ClipsPanel, HooksPanel, LinkedInPanel, NewsletterPanel, ThreadPanel, type PanelProps } from "./Channels";
import { HistorySheet } from "./HistorySheet";
import { SourceInfo } from "./SourceInfo";
import { SourcePanel } from "./SourcePanel";
import { StartView } from "./StartView";
import { StyleChips } from "./StyleChips";

export function Studio() {
  const params = useSearchParams();
  const gen = useGeneration();
  const { state } = gen;

  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const voices = useSyncExternalStore(voicesStore.subscribe, voicesStore.getSnapshot, voicesStore.getServerSnapshot);
  const history = useSyncExternalStore(historyStore.subscribe, historyStore.getSnapshot, historyStore.getServerSnapshot);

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

  const account = useAccount();
  const cloud = useCloudSync(Boolean(account?.user));

  const running = state.phase === "running";
  const campaign = state.campaign;
  const voiceSample = voices.find((v) => v.id === prefs.voiceId)?.sample ?? "";
  const prefetch = usePrefetch(url, !running);

  const notify = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((t) => (t === message ? null : t)), 2200);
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

  const start = useCallback(() => {
    const link = url.trim();
    const text = showPaste ? pasted.trim() : "";
    if (!link && !text) return;
    if (link && !text && !extractVideoId(link)) {
      setLocalError("That doesn't look like a YouTube link. Check it, or paste the transcript instead.");
      return;
    }
    setLocalError(null);
    setActiveSec(null);
    setOpenSec(null);
    void gen.generate({
      youtubeUrl: link || undefined,
      pastedTranscript: text || undefined,
      tone: prefs.tone,
      audience: prefs.audience,
      voiceSample,
      includeEmojis: prefs.includeEmojis,
    });
  }, [gen, url, pasted, showPaste, prefs.tone, prefs.audience, prefs.includeEmojis, voiceSample]);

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

  const newVideo = () => {
    gen.reset();
    setUrl("");
    setPasted("");
    setShowPaste(false);
    setActiveSec(null);
    setOpenSec(null);
    setLocalError(null);
    setChannel("x");
  };

  const regenerate = (section: SectionId) => void gen.regenerate(section);

  const copyAll = async () => {
    if (!campaign) return;
    notify((await copyToClipboard(campaignToMarkdown(campaign, prefs.numberedThread))) ? "Copied everything" : "Couldn't reach the clipboard");
  };

  const download = () => {
    if (!campaign) return;
    downloadText(`scriptmatrix-${slugify(campaign.videoTitle)}.md`, campaignToMarkdown(campaign, prefs.numberedThread), "text/markdown");
  };

  // A chip opens the moment it cites; pressing it again closes it.
  const toggleMoment = (sec: number) => setOpenSec((current) => (current === sec ? null : sec));

  const panelProps = (section: SectionId): PanelProps | null =>
    campaign
      ? {
          campaign,
          section: state.sections[section],
          voiceSample,
          running,
          displayName: prefs.displayName,
          activeSec: openSec,
          onEdit: gen.edit,
          onRegenerate: () => regenerate(section),
          onCopied: (label) => notify(`${label} copied`),
          onJump: toggleMoment,
        }
      : null;

  const activePanel = (() => {
    const t = panelProps("thread");
    const l = panelProps("linkedin");
    const c = panelProps("clips");
    const h = panelProps("hooks");
    const n = panelProps("newsletter");
    if (!t || !l || !c || !h || !n) return null;
    switch (channel) {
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

  const totalSec = state.timings?.total ? (state.timings.total / 1000).toFixed(0) : null;
  const sourceError = localError ?? (state.phase === "error" ? state.error : null);
  const sourceErrorAction = localError ? null : state.errorAction;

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
              onOpen={(c) => {
                gen.load(c);
                setActiveSec(null);
                setOpenSec(null);
                setChannel("x");
              }}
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
            <AccountMenu account={account} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="sr-only" aria-live="polite">
        {running ? `Working: ${state.stage}` : toast ?? ""}
      </div>

      {!campaign ? (
        <StartView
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
            footer={<StyleChips />}
          />
        </StartView>
      ) : (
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
                <Button variant="outline" size="sm" onClick={newVideo}>
                  <Plus /> New video
                </Button>
              )
            }
          />

          <div className="space-y-4">
            <ChannelTabs active={channel} onChange={setChannel} sections={state.sections} />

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
              <p className="flex items-center gap-2 text-sm text-muted">
                {running ? (
                  <>
                    <span className="pulse-live size-2 rounded-full bg-accent" aria-hidden="true" />
                    {state.stage || "Working"}…
                  </>
                ) : (
                  <>Finished in {totalSec} seconds. Edits save automatically in this browser.</>
                )}
              </p>
            )}

            <div id="channel-panel" role="tabpanel" aria-labelledby={`tab-${channel}`} tabIndex={-1}>
              {activePanel}
            </div>
          </div>
        </main>
      )}

      {campaign && !running && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div className="glass pointer-events-auto flex items-center gap-1.5 rounded-full border p-1.5 shadow-[var(--shadow-pop)]">
            <Button variant="outline" size="md" className="rounded-full" onClick={copyAll}>
              <Copy /> Copy all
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
          className="settle glass fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-[var(--shadow-pop)]"
        >
          <Check className="size-4 text-ok" aria-hidden="true" /> {toast}
        </div>
      )}
    </div>
  );
}

export { CHANNELS };
