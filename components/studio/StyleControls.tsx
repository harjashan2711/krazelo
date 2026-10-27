"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  deleteVoice,
  prefsStore,
  updatePrefs,
  upsertVoice,
  voicesStore,
} from "@/lib/storage";
import { AUDIENCES, TONES } from "@/lib/types";

const fieldClass =
  "h-9 w-full rounded-[var(--radius-control)] border bg-surface px-2.5 text-sm focus:border-accent";
const MAX_SAMPLE = 2000;

export function StyleControls() {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const voices = useSyncExternalStore(voicesStore.subscribe, voicesStore.getSnapshot, voicesStore.getServerSnapshot);
  const active = voices.find((v) => v.id === prefs.voiceId) ?? null;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [sample, setSample] = useState("");

  const openEditor = (mode: "new" | "edit") => {
    setName(mode === "edit" && active ? active.name : "");
    setSample(mode === "edit" && active ? active.sample : "");
    setEditing(true);
  };

  const save = () => {
    const trimmed = sample.trim();
    if (!trimmed) return;
    const id = active && name === active.name ? active.id : crypto.randomUUID();
    upsertVoice({ id, name: name.trim() || "My voice", sample: trimmed.slice(0, MAX_SAMPLE) });
    updatePrefs({ voiceId: id });
    setEditing(false);
  };

  return (
    <details className="group rounded-[var(--radius-surface)] border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-surface)] px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-semibold">Voice and style</span>
          <span className="block truncate text-muted">{active ? active.name : prefs.tone}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>

      <div className="space-y-3 border-t px-4 py-3">
        <div>
          <label htmlFor="voice-select" className="mb-1 block text-sm text-muted">
            Your voice
          </label>
          <select
            id="voice-select"
            className={fieldClass}
            value={prefs.voiceId ?? ""}
            onChange={(e) => updatePrefs({ voiceId: e.target.value || null })}
          >
            <option value="">Use a tone instead</option>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <div className="mt-1.5 flex gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openEditor("new")}>
              Add a voice
            </Button>
            {active && (
              <>
                <Button variant="quiet" size="sm" onClick={() => openEditor("edit")}>
                  Edit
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

        {editing && (
          <div className="space-y-2 rounded-[var(--radius-control)] bg-sage/50 p-3">
            <label htmlFor="voice-name" className="block text-sm text-muted">
              Name
            </label>
            <input id="voice-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. LinkedIn voice" maxLength={40} />
            <label htmlFor="voice-sample" className="block text-sm text-muted">
              A few paragraphs you wrote
            </label>
            <textarea
              id="voice-sample"
              value={sample}
              onChange={(e) => setSample(e.target.value.slice(0, MAX_SAMPLE))}
              rows={6}
              placeholder="Paste something you have published. Posts and emails work well."
              className="w-full rounded-[var(--radius-control)] border bg-surface p-2.5 text-sm leading-relaxed placeholder:text-muted focus:border-accent"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tabular text-muted">
                {sample.length}/{MAX_SAMPLE}
              </span>
              <div className="flex gap-1.5">
                <Button variant="quiet" size="sm" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button variant="ink" size="sm" disabled={!sample.trim()} onClick={save}>
                  Save voice
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className={active ? "opacity-50" : undefined}>
          <label htmlFor="tone-select" className="mb-1 block text-sm text-muted">
            Tone {active && "(your voice takes priority)"}
          </label>
          <select id="tone-select" className={fieldClass} value={prefs.tone} onChange={(e) => updatePrefs({ tone: e.target.value })}>
            {TONES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audience-select" className="mb-1 block text-sm text-muted">
            Who is it for
          </label>
          <select id="audience-select" className={fieldClass} value={prefs.audience} onChange={(e) => updatePrefs({ audience: e.target.value })}>
            {AUDIENCES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="display-name" className="mb-1 block text-sm text-muted">
            Name on previews
          </label>
          <input id="display-name" className={fieldClass} value={prefs.displayName} maxLength={40} onChange={(e) => updatePrefs({ displayName: e.target.value })} />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.includeEmojis}
            onChange={(e) => updatePrefs({ includeEmojis: e.target.checked })}
            className="size-4 accent-[var(--accent)]"
          />
          Allow an occasional emoji
        </label>
      </div>
    </details>
  );
}
