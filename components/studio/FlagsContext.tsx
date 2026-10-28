"use client";

import { createContext, useContext } from "react";
import type { TextFlag } from "@/lib/types";

export interface FlagsValue {
  /** Flags still worth showing, across every format. */
  flags: TextFlag[];
  /** The id of the transcript the server still holds, or null once it is gone (work reopened from history). */
  sourceId: string | null;
  onDismiss: (flag: TextFlag) => void;
}

export const FlagsContext = createContext<FlagsValue>({ flags: [], sourceId: null, onDismiss: () => undefined });

export const useFlags = () => useContext(FlagsContext);
