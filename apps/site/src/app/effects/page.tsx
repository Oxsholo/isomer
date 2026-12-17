import type { Metadata } from 'next';
import Catalog from '@/components/Catalog';
import Footer from '@/components/Footer';
import { effects } from '@/lib/catalog';
import { pageMeta } from '@/lib/meta';

export const metadata: Metadata = pageMeta({
  title: 'Effects',
  description: 'Every Isomer effect on the content it is made for, with its SwiftUI view, its React component and its parity score.',
  path: '/effects',
});

export default function Effects() {
  return (
    <>
      <main className="wrap">
        <header className="page-head">
          <h1 className="t-h1">Effects</h1>
          <p>{effects.length} effects, each on the thing you would use it on. Open one for its knobs, code and proof.</p>
        </header>
        <Catalog urlState dense />
        <div style={{ height: 'var(--s9)' }} />
      </main>
      <Footer />
    </>
  );
}
