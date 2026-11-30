import { Children, isValidElement, type ReactNode } from "react";

/** Anchor id for a section title ("Seus direitos (LGPD)" → "seus-direitos-lgpd"). */
const legalId = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** One titled block of the Terms and Privacy pages. */
export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section id={legalId(title)} className="card-soft scroll-mt-24 p-4 sm:p-5">
      <h2 className="font-display text-lg font-extrabold">{title}</h2>
      <div className="mt-1.5 space-y-2 text-muted-foreground">{children}</div>
    </section>
  );
}

/**
 * The text of a legal page with a table of contents built from its LegalSection titles: a
 * collapsible "Nesta página" on phones and a fixed list beside the text on desktop.
 */
export function LegalBody({
  header,
  intro,
  children,
}: {
  header: ReactNode;
  intro: ReactNode;
  children: ReactNode;
}) {
  const titles = Children.toArray(children).flatMap((c) =>
    isValidElement<{ title?: unknown }>(c) && typeof c.props.title === "string"
      ? [c.props.title]
      : [],
  );
  const links = (
    <ol className="space-y-1.5 text-sm">
      {titles.map((t) => (
        <li key={t}>
          <a
            href={`#${legalId(t)}`}
            className="font-semibold text-muted-foreground hover:text-primary"
          >
            {t}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <div className="px-5 pb-10 lg:grid lg:grid-cols-[14rem_minmax(0,44rem)] lg:justify-center lg:gap-8">
      <nav aria-label="Nesta página" className="hidden lg:block">
        <div className="sticky top-24 pt-24">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
            Nesta página
          </p>
          {links}
        </div>
      </nav>
      <article className="min-w-0 space-y-4 text-sm leading-relaxed">
        <div className="-mx-5">{header}</div>
        {intro}
        <details className="card-soft p-4 lg:hidden">
          <summary className="cursor-pointer font-display text-base font-extrabold">
            Nesta página
          </summary>
          <nav aria-label="Nesta página" className="mt-2">
            {links}
          </nav>
        </details>
        {children}
      </article>
    </div>
  );
}
