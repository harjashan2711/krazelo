"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { readEvents } from "@/lib/stream-parser";
import {
  emptyCampaign,
  EXTRA_IDS,
  SECTION_IDS,
  type Campaign,
  type ExtraId,
  type FormatId,
  type GenerateRequest,
  type SectionId,
  type SectionPayloads,
  type SourceMeta,
  type StreamEvent,
} from "@/lib/types";

export type SectionStatus = "idle" | "waiting" | "writing" | "done" | "error";

export interface SectionState {
  status: SectionStatus;
  error?: string;
}

/** What the user can do about a refusal: sign in for more tries, or upgrade past a plan limit. */
export type ErrorAction = "login" | "upgrade" | "sample";

export interface GenerationState {
  phase: "idle" | "running" | "done" | "error";
  stage: string;
  error: string | null;
  errorAction: ErrorAction | null;
  needsTranscript: boolean;
  meta: SourceMeta | null;
  campaign: Campaign | null;
  sections: Record<SectionId, SectionState>;
  /** Status of the formats added after the first run. */
  extras: Record<ExtraId, SectionState>;
  timings: Record<string, number> | null;
}

const idleSections = (): Record<SectionId, SectionState> => ({
  hooks: { status: "idle" },
  thread: { status: "idle" },
  linkedin: { status: "idle" },
  clips: { status: "idle" },
  newsletter: { status: "idle" },
});

const idleExtras = (): Record<ExtraId, SectionState> => ({
  article: { status: "idle" },
  youtube: { status: "idle" },
  captions: { status: "idle" },
});

const isExtra = (id: FormatId): id is ExtraId => (EXTRA_IDS as readonly string[]).includes(id);

const initialState: GenerationState = {
  phase: "idle",
  stage: "",
  error: null,
  errorAction: null,
  needsTranscript: false,
  meta: null,
  campaign: null,
  sections: idleSections(),
  extras: idleExtras(),
  timings: null,
};

type Action =
  | { type: "start"; campaign: Campaign; sections: readonly FormatId[]; keepMeta: boolean }
  | { type: "event"; event: StreamEvent }
  | { type: "fail"; error: string; action?: ErrorAction }
  | { type: "load"; campaign: Campaign }
  | { type: "edit"; update: (c: Campaign) => Campaign }
  | { type: "reset" };

function applySection<S extends FormatId>(c: Campaign, section: S, data: SectionPayloads[S]): Campaign {
  switch (section) {
    case "article":
    case "youtube":
    case "captions":
      return { ...c, extras: { ...c.extras, [section]: data as string } };
    case "hooks": {
      const d = data as SectionPayloads["hooks"];
      return { ...c, thesis: d.thesis, hooks: d.hooks };
    }
    case "thread":
      return { ...c, thread: data as SectionPayloads["thread"] };
    case "linkedin":
      return { ...c, linkedin: data as SectionPayloads["linkedin"] };
    case "clips":
      return { ...c, clips: data as SectionPayloads["clips"] };
    case "newsletter":
      return { ...c, newsletter: data as SectionPayloads["newsletter"] };
    default:
      return c;
  }
}

function reducer(state: GenerationState, action: Action): GenerationState {
  switch (action.type) {
    case "start": {
      const sections = idleSections();
      for (const id of SECTION_IDS) {
        sections[id] = action.sections.includes(id)
          ? { status: "waiting" }
          : state.sections[id].status === "done"
            ? { status: "done" }
            : { status: "idle" };
      }
      const extras = idleExtras();
      for (const id of EXTRA_IDS) {
        extras[id] = action.sections.includes(id)
          ? { status: "waiting" }
          : state.extras[id].status === "done"
            ? { status: "done" }
            : { status: "idle" };
      }
      return {
        ...initialState,
        phase: "running",
        stage: "Connecting",
        // A section written again is no longer the lighter model's version.
        campaign: {
          ...action.campaign,
          degraded: action.campaign.degraded?.filter((s) => !action.sections.includes(s)),
          flags: action.campaign.flags?.filter((f) => !action.sections.includes(f.section)),
        },
        meta: action.keepMeta ? state.meta : null,
        sections,
        extras,
      };
    }

    case "event": {
      const e = action.event;
      switch (e.type) {
        case "stage":
          return { ...state, stage: e.stage };

        case "meta": {
          const base = state.campaign ?? emptyCampaign();
          return {
            ...state,
            meta: e.meta,
            campaign: {
              ...base,
              videoId: e.meta.videoId,
              videoTitle: e.meta.videoTitle,
              videoAuthor: e.meta.videoAuthor,
              origin: e.meta.origin,
              hasTiming: e.meta.hasTiming,
              usedShowNotesOnly: e.meta.usedShowNotesOnly,
              timeline: e.meta.timeline,
              transcript: e.meta.transcript,
            },
          };
        }

        case "section": {
          if (!state.campaign) return state;
          const status = { status: e.final ? ("done" as const) : ("writing" as const) };
          return {
            ...state,
            campaign: applySection(state.campaign, e.section, e.data),
            ...(isExtra(e.section)
              ? { extras: { ...state.extras, [e.section]: status } }
              : { sections: { ...state.sections, [e.section]: status } }),
          };
        }

        case "flags": {
          if (!state.campaign) return state;
          const kept = (state.campaign.flags ?? []).filter((f) => !(f.kind === e.kind && e.sections.includes(f.section)));
          return { ...state, campaign: { ...state.campaign, flags: [...kept, ...e.flags] } };
        }

        case "notice": {
          if (!state.campaign) return state;
          const known = state.campaign.degraded ?? [];
          const added = e.sections.filter((s): s is SectionId => !isExtra(s) && !known.includes(s as SectionId));
          if (added.length === 0) return state;
          return { ...state, campaign: { ...state.campaign, degraded: [...known, ...added] } };
        }

        case "section-error": {
          const failed = { status: "error" as const, error: e.error };
          return isExtra(e.section)
            ? { ...state, extras: { ...state.extras, [e.section]: failed } }
            : { ...state, sections: { ...state.sections, [e.section]: failed } };
        }

        case "error":
          return {
            ...state,
            phase: "error",
            error: e.error,
            needsTranscript: Boolean(e.needsTranscript),
            stage: "",
            campaign: state.meta ? state.campaign : null,
          };

        case "done":
          return { ...state, phase: state.phase === "error" ? "error" : "done", stage: "", timings: e.timings };
      }
      return state;
    }

    case "fail":
      return {
        ...state,
        phase: "error",
        error: action.error,
        errorAction: action.action ?? null,
        stage: "",
        campaign: state.meta ? state.campaign : null,
      };

    case "load": {
      const sections = idleSections();
      for (const id of SECTION_IDS) sections[id] = { status: "done" };
      const extras = idleExtras();
      for (const id of EXTRA_IDS) if (action.campaign.extras?.[id]) extras[id] = { status: "done" };
      return {
        ...initialState,
        phase: "done",
        campaign: action.campaign,
        sections,
        extras,
        meta: null,
      };
    }

    case "edit":
      return state.campaign ? { ...state, campaign: action.update(state.campaign) } : state;

    case "reset":
      return { ...initialState, sections: idleSections(), extras: idleExtras() };
  }
}

export interface GenerateParams extends GenerateRequest {
  tone: string;
  audience: string;
  /** Whether the person chose the perspective or it was worked out, kept so a choice can be remembered. */
  perspectiveSource?: "user" | "auto";
}

export function useGeneration() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const abortRef = useRef<AbortController | null>(null);
  const lastRequest = useRef<GenerateParams | null>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  });

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (params: GenerateParams, sections: readonly FormatId[], keepMeta: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      lastRequest.current = params;

      const previous = stateRef.current.campaign;
      const base: Campaign =
        keepMeta && previous
          ? previous
          : emptyCampaign({
              youtubeUrl: params.youtubeUrl ?? "",
              tone: params.tone,
              audience: params.audience,
              perspective: params.perspective ?? "own",
              speaker: params.speaker,
              perspectiveSource: params.perspectiveSource,
            });
      dispatch({ type: "start", campaign: base, sections, keepMeta });

      const body: GenerateRequest = {
        ...params,
        sections: [...sections],
        sourceId: keepMeta ? (stateRef.current.meta?.sourceId ?? params.sourceId) : undefined,
      };

      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string; action?: ErrorAction };
          dispatch({
            type: "fail",
            error: data.error || "Couldn't start that request. Try again.",
            action: data.action,
          });
          return;
        }

        for await (const event of readEvents(res, controller.signal)) {
          dispatch({ type: "event", event });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        dispatch({
          type: "fail",
          error: err instanceof Error && err.name !== "TypeError" ? err.message : "Lost the connection. Check your network and try again.",
        });
        return;
      }
    },
    []
  );

  const generate = useCallback(
    (params: GenerateParams) => run({ ...params, sections: undefined }, SECTION_IDS, false),
    [run]
  );

  const regenerate = useCallback(
    (section: SectionId) => {
      const last = lastRequest.current;
      if (!last) return;
      return run(last, [section], true);
    },
    [run]
  );

  /**
   * Write one more format from the same source. Returns false when there is nothing to write from,
   * such as pasted work reopened from history.
   */
  const addFormat = useCallback(
    (id: ExtraId) => {
      const last = lastRequest.current;
      if (!last) return false;
      void run(last, [id], true);
      return true;
    },
    [run]
  );

  /**
   * Rewrite all five sections in a new tone, audience or voice, from the same source. Returns
   * false when there is nothing to rewrite from, such as pasted work reopened from history.
   */
  const restyle = useCallback(
    (overrides: Partial<GenerateParams>) => {
      const last = lastRequest.current;
      if (!last) return false;
      void run({ ...last, ...overrides }, SECTION_IDS, true);
      return true;
    },
    [run]
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "fail", error: "Stopped." });
  }, []);

  const load = useCallback((campaign: Campaign) => {
    abortRef.current?.abort();
    lastRequest.current = campaign.youtubeUrl
      ? {
          youtubeUrl: campaign.youtubeUrl,
          tone: campaign.tone,
          audience: campaign.audience ?? "",
          perspective: campaign.perspective,
          speaker: campaign.speaker,
          perspectiveSource: campaign.perspectiveSource,
        }
      : null;
    dispatch({ type: "load", campaign });
  }, []);

  const edit = useCallback((update: (c: Campaign) => Campaign) => dispatch({ type: "edit", update }), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "reset" });
  }, []);

  return { state, generate, regenerate, restyle, addFormat, cancel, load, edit, reset };
}
