"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { PRODUCT_NAME } from "@/lib/site";

type Status = "idle" | "sending" | "sent" | "error";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/studio";
  const callbackFailed = params.get("error") === "1";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    } else {
      setStatus("sent");
    }
  };

  const google = async () => {
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    }
  };

  if (status === "sent") {
    return (
      <div role="status" className="rounded-[var(--radius-surface)] border bg-surface p-5">
        <h2 className="text-lg font-semibold">Check your email</h2>
        <p className="mt-1 text-muted">
          We sent a sign-in link to <span className="text-ink">{email}</span>. It opens {PRODUCT_NAME} signed in.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {callbackFailed && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-live/10 p-3 text-sm">
          That sign-in link did not work. It may have expired, so request a new one.
        </p>
      )}
      <form onSubmit={sendLink} className="space-y-3">
        <label htmlFor="email" className="block text-sm font-semibold">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-12 w-full rounded-[var(--radius-control)] border bg-surface px-4 text-base placeholder:text-muted focus:border-accent"
        />
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={status === "sending" || !email.trim()}>
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </Button>
      </form>

      {process.env.NEXT_PUBLIC_SUPABASE_GOOGLE === "1" && (
        <Button variant="outline" size="lg" className="w-full" onClick={google}>
          Continue with Google
        </Button>
      )}

      {status === "error" && (
        <p role="alert" className="text-sm text-live">
          {message || "Something went wrong. Try again."}
        </p>
      )}
      <p className="text-sm text-muted">No password to remember. New here? The same link creates your account.</p>
    </div>
  );
}
