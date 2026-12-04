import { Link } from 'react-router-dom';
import { LEGAL_DOCS } from '@/content/legal';
import { cn } from '@/lib/utils';

export default function LegalNav({ active }) {
  return (
    <nav className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
      {LEGAL_DOCS.map((doc) => (
        <Link
          key={doc.slug}
          to={`/legal/${doc.slug}`}
          className={cn(
            'shrink-0 rounded-lg px-3 py-2 font-mono text-[9.5px] uppercase tracking-[0.18em] transition-colors',
            active === doc.slug
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground'
          )}
        >
          {doc.title}
        </Link>
      ))}
    </nav>
  );
}