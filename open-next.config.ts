import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Prerendered pages are served from the Worker's static assets. That cache is read-only, which
// suits this app: no route revalidates, so a page only changes with a new deploy.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  // Answers cached pages before Next.js loads. Only safe while partial prerendering is off.
  enableCacheInterception: true,
});
