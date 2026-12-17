import type { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SiteInteractions from "@/components/SiteInteractions";
import Icon from "@/components/visual/Icon";
import { PREVIEW } from "@/lib/preview";
import type { Metadata } from "next";

/** A service page's title, description, address and link preview. */
export function serviceMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, siteName: "Gainwright", locale: "en_GB", title, description, images: PREVIEW },
    twitter: { card: "summary_large_image", title, description, images: PREVIEW },
  };
}

/** The frame the three service pages share: the name and a picture first, the page's own sections, then the call. */
export default function ServicePage({
  label,
  title,
  intro,
  more,
  visual,
  ask,
  children,
}: {
  label: string;
  title: ReactNode;
  intro: string;
  /** A second, quieter link beside the button, such as the demo. */
  more?: { href: string; text: string };
  visual: ReactNode;
  /** The last heading on the page, above the button to book. */
  ask: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <Header />
      <main>
        <section className="svc-top">
          <div className="wrap">
            <div className="svc-copy">
              <div className="mono">
                <b>What we build</b>
                {label}
              </div>
              <h1 className="display">{title}</h1>
              <p className="lede">{intro}</p>
              <div className="svc-ctas">
                <a className="btn" href="/book">
                  Book your 20 minute call <span className="arr">→</span>
                </a>
                {more && (
                  <a className="btn ghost" href={more.href} target="_blank" rel="noopener">
                    {more.text}
                  </a>
                )}
              </div>
            </div>
            <div className="svc-viz">{visual}</div>
          </div>
        </section>
        {children}
        <section className="section contact" id="call">
          <div className="wrap svc-ask">
            <h2 className="display">{ask}</h2>
            <a className="btn ac" href="/book">
              Pick a time <span className="arr">→</span>
            </a>
          </div>
        </section>
      </main>
      <Footer />
      <SiteInteractions />
    </>
  );
}

/** One numbered section of a service page: a heading, a line at most, then the visual. */
export function ServiceSection({ id, n, label, title, line, children }: { id: string; n: string; label: string; title: ReactNode; line?: string; children: ReactNode }) {
  return (
    <section className="section" id={id}>
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>{n}</b>
            {label}
          </div>
          <div>
            <h2 className="display">{title}</h2>
            {line && <p className="lede svc-line">{line}</p>}
            <div className="svc-body">{children}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Four short cards in a row, each with its own icon. `steps` joins them up as a sequence. */
export function ServiceCards({ items, steps = false }: { items: { icon: string; title: string; note: string }[]; steps?: boolean }) {
  return (
    <ul className={`isteps ${steps ? "" : "plain"}`}>
      {items.map((s) => (
        <li key={s.title} className="istep">
          <span className="istep-ic">
            <Icon name={s.icon} size={28} />
          </span>
          <h3>{s.title}</h3>
          <p>{s.note}</p>
        </li>
      ))}
    </ul>
  );
}
