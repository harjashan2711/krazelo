import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { buttonVariants } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
import { PRODUCT_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  const enabled = isSupabaseConfigured();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1180px] px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-[480px] rounded-[var(--radius-surface)] border bg-surface p-6 shadow-[var(--shadow-raised)] sm:p-10">
          <h1 className="heading text-[clamp(2rem,4vw,2.5rem)]">Sign in to keep your posts.</h1>
          <p className="mt-3 text-muted">Your history follows you across devices, and your plan limits apply to your account.</p>
          {/* The form streams in after the page; its space is held so the footer doesn't jump (CLS). */}
          <div className={cn("mt-8", enabled && "min-h-[196px]")}>
            {enabled ? (
              <Suspense fallback={null}>
                <LoginForm />
              </Suspense>
            ) : (
              <div className="rounded-[var(--radius-surface)] border bg-surface p-5">
                <p className="font-semibold">Accounts are not open yet.</p>
                <p className="mt-1 text-muted">{PRODUCT_NAME} works without one for now, and your posts stay in this browser.</p>
                <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-4")}>
                  Open the studio
                </Link>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
