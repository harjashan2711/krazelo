import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Literata } from "next/font/google";
import "./globals.css";

// Variable axes are requested so the display style can use optical size and width.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  axes: ["opsz", "wdth"],
  display: "swap",
});

const literata = Literata({
  subsets: ["latin"],
  variable: "--font-literata",
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500"],
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edefea" },
    { media: "(prefers-color-scheme: dark)", color: "#0b161b" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ScriptMatrix: turn a video into posts that cite the second you said them",
    template: "%s · ScriptMatrix",
  },
  description:
    "Paste a YouTube link or transcript and get an X thread, LinkedIn post, hooks, clip quotes and a newsletter, each tied to the moment it was spoken and checked against the real transcript.",
  openGraph: {
    title: "ScriptMatrix: posts that cite the second you said them",
    description:
      "Turn a YouTube video into an X thread, LinkedIn post and newsletter with timestamps and verified quotes.",
    type: "website",
    siteName: "ScriptMatrix",
  },
  twitter: {
    card: "summary_large_image",
    title: "ScriptMatrix: posts that cite the second you said them",
    description:
      "Turn a YouTube video into an X thread, LinkedIn post and newsletter with timestamps and verified quotes.",
  },
};

// Runs before first paint so a saved or system dark theme never flashes light.
const themeScript = `(function(){try{var t=localStorage.getItem('scriptmatrix_theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${literata.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-paper font-ui text-ink antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
