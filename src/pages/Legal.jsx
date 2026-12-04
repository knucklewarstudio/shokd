import { Link, useParams } from 'react-router-dom';
import { LEGAL_BY_SLUG, LEGAL_META } from '@/content/legal';
import LegalDocument from '@/components/legal/LegalDocument';
import LegalNav from '@/components/legal/LegalNav';

export default function Legal() {
  const { slug } = useParams();
  const doc = LEGAL_BY_SLUG[slug || 'terms'] || LEGAL_BY_SLUG.terms;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="font-display text-base font-bold tracking-[0.2em]">SHOKD</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Legal</span>
          </Link>
          <Link
            to="/"
            className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to game
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-12 lg:py-14">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground/60">Documents</p>
          <LegalNav active={doc.slug} />
          <div className="mt-6 hidden rounded-xl border border-border/60 p-3 lg:block">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-muted-foreground/60">Version</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {LEGAL_META.version} &middot; effective at launch
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground/70">
              Questions? {LEGAL_META.contactEmail}
            </p>
          </div>
        </aside>

        <main className="min-w-0">
          <LegalDocument doc={doc} />

          <footer className="mt-12 border-t border-border/60 pt-6">
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground/60">
              {LEGAL_META.operator} &middot; doing business as {LEGAL_META.brand}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground/70">
              {LEGAL_META.contactEmail} &middot; Governed by the laws of {LEGAL_META.jurisdiction}.
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}