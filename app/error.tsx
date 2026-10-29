"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { PRODUCT_NAME } from "@/lib/site";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(`[${PRODUCT_NAME}] unhandled error:`, error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[640px] flex-col justify-center px-4 py-16">
      <h1 className="heading text-3xl">Something broke on our side.</h1>
      <p className="mt-3 text-muted">
        Your saved posts are safe in this browser. Try again, and if it keeps happening, reload the page.
      </p>
      <div className="mt-6">
        <Button variant="ink" size="lg" onClick={reset}>
          Try again
        </Button>
      </div>
    </main>
  );
}
