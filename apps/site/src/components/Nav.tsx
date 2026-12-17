'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { effects, firstColour, singular } from '@/lib/catalog';
import { REPO } from '@/lib/install';
import { CloseIc, GithubIc, Mark, MenuIc, SearchIc, ThemeIc } from './icons';

const LINKS = [
  { href: '/docs', label: 'Docs', also: ['/install', '/skill'] },
  { href: '/effects', label: 'Browse effects', also: [] as string[] },
  { href: '/method', label: 'Parity', also: [] as string[] },
];

export function Wordmark({ href = '/' }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Isomer home">
      <Mark />
      isomer
    </Link>
  );
}

export default function Nav() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const current = (href: string) => {
    const l = LINKS.find((x) => x.href === href);
    // The effect pages are docs pages; Effects is the grid itself.
    const docsPage = href === '/docs' && path.startsWith('/effects/');
    const on = docsPage || (href === '/effects' ? path === '/effects' || path === '/effects/' : path === href || path.startsWith(href + '/')) || !!l?.also.some((a) => path === a || path.startsWith(a + '/'));
    return on ? 'page' : undefined;
  };

  useEffect(() => setMenu(false), [path]);
  // Tells tests the page is interactive.
  useEffect(() => { document.documentElement.dataset.hydrated = '1'; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((s) => !s); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const toggleTheme = () => {
    const r = document.documentElement;
    const next = r.dataset.theme === 'light' ? 'dark' : 'light';
    r.dataset.theme = next;
    try { localStorage.setItem('isomer-theme', next); } catch {}
  };

  return (
    <header className="nav">
      <div className="wrap">
        <Wordmark />
        <nav className="nav-links" aria-label="Main">
          {LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={current(l.href)} data-nav={l.href}>{l.label}</Link>)}
        </nav>
        <div className="nav-right">
          <button type="button" className="search" aria-label="Search effects" onClick={() => setSearch(true)} data-search>
            <SearchIc /><span>Search effects</span><kbd>Ctrl K</kbd>
          </button>
          <a className="icon-btn" href={REPO} aria-label="GitHub"><GithubIc /></a>
          <button type="button" className="icon-btn" data-theme-toggle aria-label="Switch light or dark" onClick={toggleTheme}><ThemeIc /></button>
          <button type="button" className="icon-btn menu-btn" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>{menu ? <CloseIc /> : <MenuIc />}</button>
        </div>
      </div>
      {menu && (
        <nav className="menu-sheet" aria-label="Menu">
          <Link href="/" aria-current={path === '/' ? 'page' : undefined}>Home</Link>
          {LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={current(l.href)}>{l.label}</Link>)}
          <a href={REPO}>GitHub</a>
        </nav>
      )}
      {search && <Palette onClose={() => setSearch(false)} />}
    </header>
  );
}

type Item = { href: string; label: string; kind: string; swatch?: string };
const ITEMS: Item[] = [
  ...effects.map((e) => ({ href: `/effects/${e.name}`, label: e.title, kind: singular(e.category), swatch: firstColour(e) })),
  { href: '/effects', label: 'All effects', kind: 'Page' },
  { href: '/docs', label: 'Introduction', kind: 'Docs' },
  { href: '/install', label: 'Installation', kind: 'Docs' },
  { href: '/method', label: 'Parity', kind: 'Docs' },
  { href: '/skill', label: 'Agent skill', kind: 'Docs' },
];

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(() => ITEMS.filter((i) => `${i.label} ${i.kind}`.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => setActive(0), [q]);
  const go = (i: Item | undefined) => { if (!i) return; onClose(); router.push(i.href); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(list.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') go(list[active]);
  };
  return (
    <div className="palette-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Search" onKeyDown={key}>
        <div className="palette-input"><SearchIc /><input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search effects and docs" aria-label="Search" /></div>
        {list.length ? (
          <ul>
            {list.map((i, n) => (
              <li key={i.href}>
                <Link href={i.href} data-active={n === active} onMouseEnter={() => setActive(n)} onClick={onClose}>
                  {i.swatch ? <span className="sw" style={{ background: i.swatch }} /> : null}
                  {i.label}<span className="kind">{i.kind}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="empty">Nothing matches “{q}”.</p>}
      </div>
    </div>
  );
}
