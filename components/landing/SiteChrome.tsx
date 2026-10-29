import { Footer } from "@/components/site/Footer";
import { Nav } from "@/components/site/Nav";
import "@/components/site/site.css";

// The secondary pages (login, share, legal, 404) wear the same nav and footer as the landing page.
export function SiteHeader() {
  return <Nav />;
}

export function SiteFooter() {
  return <Footer credits={false} />;
}
