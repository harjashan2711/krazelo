"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { readEvents } from "@/lib/stream-parser";
import {
  emptyCampaign,
  SECTION_IDS,
  type Campaign,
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
export type ErrorAction = "login" | "upgrade";

export interface GenerationState {
  phase: "idle" | "running" | "done" | "error";
  stage: string;
  error: string | null;
  errorAction: ErrorAction | null;
  needsTranscript: boolean;
  meta: SourceMeta | null;
  campaign: Campaign | null;
  sections: Record<SectionId, SectionState>;
  timings: Record<string, number> | null;
}

const idleSections = (): Record<SectionId, SectionState> => ({
  hooks: { status: "idle" },
  thread: { status: "idle" },
  linkedin: { status: "idle" },
  clips: { status: "idle" },
  newsletter: { status: "idle" },
});

const initialState: GenerationState = {
  phase: "idle",
  stage: "",
  error: null,
  errorAction: null,
  needsTranscript: false,
  meta: null,
  campaign: null,
  sections: idleSections(),
  timings: null,
};

type Action =
  | { type: "start"; campaign: Campaign; sections: readonly SectionId[]; keepMeta: boolean }
  | { type: "event"; event: StreamEvent }
  | { type: "fail"; error: string; action?: ErrorAction }
  | { type: "load"; campaign: Campaign }
  | { type: "edit"; update: (c: Campaign) => Campaign }
  | { type: "reset" };

function applySection<S extends SectionId>(c: Campaign, section: S, data: SectionPayloads[S]): Campaign {
  switch (section) {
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
      return {
        ...initialState,
        phase: "running",
        stage: "Connecting",
        campaign: action.campaign,
        meta: action.keepMeta ? state.meta : null,
        sections,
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
          return {
            ...state,
            campaign: applySection(state.campaign, e.section, e.data),
            sections: {
              ...state.sections,
              [e.section]: { status: e.final ? "done" : "writing" },
            },
          };
        }

        case "section-error":
          return {
            ...state,
            sections: { ...state.sections, [e.section]: { status: "error", error: e.error } },
          };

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
      return {
        ...initialState,
        phase: "done",
        campaign: action.campaign,
        sections,
        meta: null,
      };
    }

    case "edit":
      return state.campaign ? { ...state, campaign: action.update(state.campaign) } : state;

    case "reset":
      return { ...initialState, sections: idleSections() };
  }
}

export interface GenerateParams extends GenerateRequest {
  tone: string;
  audience: string;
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
    async (params: GenerateParams, sections: readonly SectionId[], keepMeta: boolean) => {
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
      ? { youtubeUrl: campaign.youtubeUrl, tone: campaign.tone, audience: campaign.audience ?? "" }
      : null;
    dispatch({ type: "load", campaign });
  }, []);

  const edit = useCallback((update: (c: Campaign) => Campaign) => dispatch({ type: "edit", update }), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "reset" });
  }, []);

  return { state, generate, regenerate, restyle, cancel, load, edit, reset };
}
