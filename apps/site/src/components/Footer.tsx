import Link from 'next/link';
import { REPO } from '@/lib/install';
import { Wordmark } from './Nav';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <Wordmark />
        <nav aria-label="Footer">
          <Link href="/docs">Docs</Link>
          <Link href="/effects">Effects</Link>
          <Link href="/method">Parity</Link>
          <a href="/r/index.json">Registry</a>
          <a href={REPO}>GitHub</a>
        </nav>
        <span className="fine">MIT license. Fonts: Mona Sans and Monaspace Neon, SIL Open Font License.</span>
      </div>
    </footer>
  );
}
