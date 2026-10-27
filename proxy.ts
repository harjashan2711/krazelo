import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "@/lib/supabase/config";

/**
 * Keeps the Supabase session fresh. Server code can only update cookies in a response, so this
 * runs before the page and passes refreshed cookies both to the request and back to the browser.
 */
export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl!, supabasePublishableKey!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // getClaims validates the token signature, so it is safe for protecting data (unlike getSession).
  await supabase.auth.getClaims();
  return response;
}

// Only routes that read the session. Static pages and the Stripe webhook are left alone.
export const config = {
  matcher: [
    "/studio/:path*",
    "/login",
    "/auth/:path*",
    "/api/me",
    "/api/generate",
    "/api/campaigns",
    "/api/billing/:path*",
  ],
};
