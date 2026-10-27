"use client";

import { useCallback, useEffect, useRef } from "react";
import { historyStore } from "@/lib/storage";
import type { Campaign } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUSH_DELAY_MS = 1500;

async function put(campaign: Campaign) {
  await fetch("/api/campaigns", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(campaign),
  });
}

/**
 * Backs the local history up to the account and brings other devices' work in. The browser store
 * stays the source the UI reads from, so the studio works the same signed in or out.
 */
export function useCloudSync(signedIn: boolean) {
  const synced = useRef(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    if (!signedIn || synced.current) return;
    synced.current = true;

    (async () => {
      try {
        const res = await fetch("/api/campaigns");
        if (!res.ok) return;
        const { campaigns } = (await res.json()) as { campaigns: Campaign[] };

        const local = historyStore.getSnapshot();
        const localIds = new Set(local.map((c) => c.id));
        const remoteIds = new Set(campaigns.map((c) => c.id));

        const incoming = campaigns.filter((c) => !localIds.has(c.id));
        if (incoming.length > 0) {
          const merged = [...local, ...incoming].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          historyStore.set(merged.slice(0, 30));
        }
        // Work done before signing in is uploaded once.
        for (const c of local) if (UUID.test(c.id) && !remoteIds.has(c.id)) await put(c);
      } catch {
        // Offline: the local copy is intact and syncs next time.
      }
    })();
  }, [signedIn]);

  const schedulePush = useCallback(
    (campaign: Campaign) => {
      if (!signedIn || !UUID.test(campaign.id)) return;
      const pending = timers.current.get(campaign.id);
      if (pending) clearTimeout(pending);
      timers.current.set(
        campaign.id,
        setTimeout(() => {
          timers.current.delete(campaign.id);
          void put(campaign).catch(() => undefined);
        }, PUSH_DELAY_MS)
      );
    },
    [signedIn]
  );

  const remove = useCallback(
    (id: string) => {
      if (!signedIn || !UUID.test(id)) return;
      void fetch(`/api/campaigns?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
    },
    [signedIn]
  );

  return { schedulePush, remove };
}
