"use client";

import { Copy, Download } from "lucide-react";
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
import { ChannelTabs, CHANNELS, type ChannelId } from "./ChannelTabs";
import { ClipsPanel, HooksPanel, LinkedInPanel, NewsletterPanel, ThreadPanel, type PanelProps } from "./Channels";
import { EmptyState } from "./EmptyState";
import { PreviewColumn } from "./PreviewColumn";
import { RecentList } from "./RecentList";
import { SourceInfo } from "./SourceInfo";
import { AccountMenu } from "./AccountMenu";
import { SourcePanel } from "./SourcePanel";
import { StyleControls } from "./StyleControls";
import Link from "next/link";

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
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [railTab, setRailTab] = useState<"new" | "recent">("new");
  const [activeSec, setActiveSec] = useState<number | null>(null);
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
    setRailTab("new");
    setView("edit");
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

  const jump = (sec: number) => setActiveSec(sec);

  const panelProps = (section: SectionId): PanelProps | null =>
    campaign
      ? {
          campaign,
          section: state.sections[section],
          voiceSample,
          running,
          onEdit: gen.edit,
          onRegenerate: () => regenerate(section),
          onCopied: (label) => notify(`${label} copied`),
          onJump: jump,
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

  const preview = campaign && (
    <PreviewColumn
      campaign={campaign}
      channel={channel}
      displayName={prefs.displayName}
      numbered={prefs.numberedThread}
      activeSec={activeSec}
      onJump={jump}
    />
  );

  const totalSec = state.timings?.total ? (state.timings.total / 1000).toFixed(0) : null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b bg-paper">
        <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden border-l pl-3 text-sm text-muted sm:inline">Studio</span>
          </div>
          <div className="flex items-center gap-1.5">
            {campaign && !running && (
              <>
                <Button variant="outline" size="sm" onClick={copyAll}>
                  <Copy /> <span className="hidden sm:inline">Copy all</span>
                </Button>
                <Button variant="ink" size="sm" onClick={download}>
                  <Download /> <span className="hidden sm:inline">Download .md</span>
                </Button>
              </>
            )}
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

      <div className="mx-auto grid w-full max-w-[1480px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_380px]">
        {/* Left rail: source, style, history */}
        <aside className="space-y-4 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-5.5rem)] lg:self-start lg:overflow-y-auto lg:pr-1 scroll-thin">
          <div role="tablist" aria-label="Rail" className="grid grid-cols-2 gap-1 rounded-[var(--radius-surface)] bg-sage p-1">
            {(["new", "recent"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={railTab === t}
                onClick={() => setRailTab(t)}
                className={cn(
                  "rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium",
                  railTab === t ? "bg-surface shadow-[var(--shadow-raised)]" : "text-muted hover:text-ink"
                )}
              >
                {t === "new" ? "New" : `Recent${history.length ? ` (${history.length})` : ""}`}
              </button>
            ))}
          </div>

          {railTab === "new" ? (
            <>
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
                onSubmit={start}
                onCancel={gen.cancel}
                error={localError ?? (state.phase === "error" ? state.error : null)}
                errorAction={localError ? null : state.errorAction}
              />
              <StyleControls />
              {campaign && (
                <SourceInfo
                  campaign={campaign}
                  live={running && !campaign.timeline}
                  activeSec={activeSec}
                  onActiveSec={setActiveSec}
                  onPinSelect={(pin) => {
                    setActiveSec(pin.sec);
                    setChannel(pin.id.startsWith("clip") ? "clips" : "x");
                  }}
                />
              )}
            </>
          ) : (
            <RecentList
              items={history}
              activeId={campaign?.id}
              onOpen={(c) => {
                gen.load(c);
                setActiveSec(null);
                setRailTab("new");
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
          )}
        </aside>

        {/* Centre: the work */}
        <main className={cn("min-w-0 space-y-4", !campaign && "xl:col-span-2")}>
          {!campaign ? (
            <EmptyState
              onPreset={(link) => {
                setUrl(link);
                setRailTab("new");
              }}
              onSample={loadSample}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ChannelTabs active={channel} onChange={setChannel} sections={state.sections} />
                <div role="group" aria-label="View" className="flex gap-1 rounded-[var(--radius-surface)] bg-sage p-1 xl:hidden">
                  {(["edit", "preview"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      className={cn(
                        "rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium capitalize",
                        view === v ? "bg-surface shadow-[var(--shadow-raised)]" : "text-muted"
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {(running || (state.phase === "done" && totalSec)) && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  {running ? (
                    <>
                      <span className="pulse-live size-2 rounded-full bg-live" aria-hidden="true" />
                      {state.stage || "Working"}…
                    </>
                  ) : (
                    <>Finished in {totalSec} seconds. Edits save automatically in this browser.</>
                  )}
                </p>
              )}

              <div id="channel-panel" role="tabpanel" aria-labelledby={`tab-${channel}`} tabIndex={-1}>
                <div className={cn(view === "preview" && "hidden xl:block")}>{activePanel}</div>
                <div className={cn("xl:hidden", view === "edit" && "hidden")}>{preview}</div>
              </div>
            </>
          )}
        </main>

        {/* Right: live preview on wide screens */}
        <aside className="hidden xl:sticky xl:top-[4.5rem] xl:block xl:max-h-[calc(100vh-5.5rem)] xl:self-start xl:overflow-y-auto scroll-thin">
          {campaign && preview}
        </aside>
      </div>

      {toast && (
        <div className="settle fixed bottom-5 right-5 z-50 rounded-[var(--radius-control)] bg-ink px-4 py-2.5 text-sm font-medium text-paper shadow-[var(--shadow-pop)]">
          {toast}
        </div>
      )}
    </div>
  );
}

export { CHANNELS };
