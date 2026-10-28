"use client";

import { useId, useSyncExternalStore } from "react";
import { cleanHandle, MAX_AVOID_FIELD, MAX_SIGN_OFF, parseAvoidWords } from "@/lib/brand";
import { DEFAULT_PREFS, prefsStore, updatePrefs } from "@/lib/storage";
import { Sheet, SheetContent } from "@/components/ui/sheet";

const field =
  "h-10 w-full rounded-[var(--radius-control)] border bg-surface px-3 text-sm placeholder:text-muted focus:border-accent";

function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: React.ReactNode; htmlFor: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** The few things that should follow a person into every post: who is posting, and how they write. */
export function BrandSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const id = useId();
  const avoided = parseAvoidWords(prefs.avoidWords);
  // An unset name is stored as the placeholder, but the box should show as empty.
  const name = prefs.displayName === DEFAULT_PREFS.displayName ? "" : prefs.displayName;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Brand kit" description="Used in every preview and every new set of posts. Saved in this browser.">
        <div className="space-y-5">
          <Field label="Your name" htmlFor={`${id}-name`} hint="Shown on the X and LinkedIn previews.">
            <input
              id={`${id}-name`}
              className={field}
              value={name}
              maxLength={40}
              placeholder="Dana Reyes"
              onChange={(e) => updatePrefs({ displayName: e.target.value })}
            />
          </Field>

          <Field
            label="Your channel"
            htmlFor={`${id}-channel`}
            hint="The YouTube channel you publish on. Videos from it are written in the first person; anyone else's are written as commentary."
          >
            <input
              id={`${id}-channel`}
              className={field}
              value={prefs.brandChannel}
              maxLength={80}
              placeholder="Dana Reyes Talks"
              onChange={(e) => updatePrefs({ brandChannel: e.target.value })}
            />
          </Field>

          <Field label="Handle" htmlFor={`${id}-handle`} hint="Without the @. Letters, numbers and underscores.">
            <input
              id={`${id}-handle`}
              className={field}
              value={prefs.handle}
              maxLength={15}
              placeholder="danareyes"
              onChange={(e) => updatePrefs({ handle: cleanHandle(e.target.value) })}
            />
          </Field>

          <Field label="LinkedIn headline" htmlFor={`${id}-headline`}>
            <input
              id={`${id}-headline`}
              className={field}
              value={prefs.headline}
              maxLength={120}
              placeholder="Founder at Acme. Writing about onboarding."
              onChange={(e) => updatePrefs({ headline: e.target.value })}
            />
          </Field>

          <Field
            label="Words to avoid"
            htmlFor={`${id}-avoid`}
            hint={
              avoided.length > 0
                ? `${avoided.length} saved. They are kept out of new posts, and flagged if they appear when you edit.`
                : "Separate with commas. They are kept out of new posts, and flagged if they appear when you edit."
            }
          >
            <textarea
              id={`${id}-avoid`}
              rows={3}
              className="w-full rounded-[var(--radius-control)] border bg-surface p-3 text-sm leading-relaxed placeholder:text-muted focus:border-accent"
              value={prefs.avoidWords}
              maxLength={MAX_AVOID_FIELD}
              placeholder="leverage, synergy, circle back"
              onChange={(e) => updatePrefs({ avoidWords: e.target.value })}
            />
          </Field>

          <Field label="Newsletter sign-off" htmlFor={`${id}-signoff`} hint="Ends every newsletter, word for word. Leave empty for none.">
            <input
              id={`${id}-signoff`}
              className={field}
              value={prefs.signOff}
              maxLength={MAX_SIGN_OFF}
              placeholder="Until next week, Dana"
              onChange={(e) => updatePrefs({ signOff: e.target.value })}
            />
          </Field>
        </div>
      </SheetContent>
    </Sheet>
  );
}
