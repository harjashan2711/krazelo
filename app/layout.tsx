import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { navScript } from "@/lib/nav-script";
import { DISPLAY_FACE, PRODUCT_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f6f2",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${PRODUCT_NAME}: turn one video into a week of posts`,
    template: `%s · ${PRODUCT_NAME}`,
  },
  description:
    "Paste a YouTube link or transcript and get an X thread, LinkedIn post, hooks, clip quotes and a newsletter, each tied to the moment it was spoken and checked against the real transcript.",
  openGraph: {
    title: `${PRODUCT_NAME}: one video, a week of posts`,
    description:
      "Turn a YouTube video into an X thread, LinkedIn post and newsletter with timestamps and verified quotes.",
    type: "website",
    siteName: PRODUCT_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: `${PRODUCT_NAME}: one video, a week of posts`,
    description:
      "Turn a YouTube video into an X thread, LinkedIn post and newsletter with timestamps and verified quotes.",
  },
};

// The file each display face needs first (Erode's italic loads only if used).
const DISPLAY_FONT_FILE = {
  bricolage: "/fonts/bricolage/BricolageGrotesque-Latin.woff2",
  erode: "/fonts/erode/Erode-Variable.woff2",
} as const;

// Runs before first paint so a saved theme never flashes. Light is the default; only an explicit choice of dark overrides it.
const themeScript = `(function(){try{var t=localStorage.getItem('scriptmatrix_theme');if(t!=='light'&&t!=='dark'){t='light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme="light"
      data-display={DISPLAY_FACE}
      data-scroll-behavior="smooth"
      className={`${geist.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* The landing header's scroll and tone; no-op on pages without it. */}
        <script dangerouslySetInnerHTML={{ __html: navScript }} />
        {/* The display face is preloaded: every page's first heading is set in it. */}
        <link rel="preload" href={DISPLAY_FONT_FILE[DISPLAY_FACE]} as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-paper font-ui text-ink antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
