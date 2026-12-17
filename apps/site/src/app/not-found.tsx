import type { Metadata } from 'next';
import Link from 'next/link';
import Footer from '@/components/Footer';
import { Arrow } from '@/components/icons';

export const metadata: Metadata = { title: 'Not found', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <main className="wrap nf">
        <h1 className="t-h1">Nothing here.</h1>
        <p className="c2">There is no page at this address. The effects are all in one place.</p>
        <div className="row">
          <Link className="btn btn-primary" href="/effects">Browse effects <Arrow /></Link>
          <Link className="btn btn-quiet" href="/">Home</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
