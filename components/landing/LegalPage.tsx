import { SiteFooter, SiteHeader } from "./SiteChrome";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8">
        <article className="max-w-[68ch]">
          <h1 className="display text-[clamp(2.25rem,5vw,3.5rem)]">{title}</h1>
          <p className="mt-3 text-sm text-muted">Last updated {updated}</p>
          <div className="mt-8 space-y-5 text-base leading-relaxed [&_h2]:heading [&_h2]:mt-10 [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
            {children}
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
