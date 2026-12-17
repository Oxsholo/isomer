'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { categories, effects } from '@/lib/catalog';
import { ChevronDown } from './icons';

// One sidebar for the whole site: the docs pages, then every effect by category. The effect pages are the docs.
export const DOCS = [
  { href: '/docs', label: 'Introduction' },
  { href: '/install', label: 'Installation' },
  { href: '/method', label: 'Parity' },
  { href: '/skill', label: 'Agent skill' },
];

export default function DocsShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const here = (href: string) => (path === href || path === href + '/' ? 'page' : undefined);
  const currentLabel = DOCS.find((d) => here(d.href))?.label ?? effects.find((e) => here(`/effects/${e.name}`))?.title ?? 'Docs';
  return (
    <div className="docs">
      <aside className="side" aria-label="Docs" data-open={open} data-side>
        <div>
          <h5>Getting started</h5>
          <ul>{DOCS.map((d) => <li key={d.href}><Link href={d.href} aria-current={here(d.href)}>{d.label}</Link></li>)}</ul>
        </div>
        {categories.map((c) => (
          <div key={c}>
            <h5>{c}</h5>
            <ul>
              {effects.filter((e) => e.category === c).map((e) => (
                <li key={e.name}><Link href={`/effects/${e.name}`} aria-current={here(`/effects/${e.name}`)} data-side-effect={e.name}>{e.title}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </aside>
      <main className="doc">
        <button type="button" className="side-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-side-toggle>
          <span>Docs / <b>{currentLabel}</b></span><ChevronDown />
        </button>
        {children}
      </main>
    </div>
  );
}
