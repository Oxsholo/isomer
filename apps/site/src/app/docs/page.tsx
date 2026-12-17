import type { Metadata } from 'next';
import Link from 'next/link';
import DocsShell from '@/components/DocsSidebar';
import { Arrow } from '@/components/icons';
import { categories, effects } from '@/lib/catalog';
import { pageMeta } from '@/lib/meta';

export const metadata: Metadata = pageMeta({
  title: 'Introduction',
  description: 'What Isomer is: animated effects that ship as a SwiftUI view and a React component from one spec, checked frame by frame.',
  path: '/docs',
});

export default function Introduction() {
  return (
    <DocsShell>
      <header>
        <h1 className="t-h1">Introduction</h1>
        <p>Isomer is a set of animated effects for SwiftUI and React. Each one is written once and ships to both.</p>
      </header>
      <section className="prose">
        <p>Every effect starts as a spec: a shader, its springs and the knobs a designer can turn. The compiler turns it into a SwiftUI view with a Metal shader and a React component with WebGL2. Swing, the one effect built from springs and letters instead of a shader, becomes SwiftUI views and DOM elements. Same maths, same knob names, no runtime to install.</p>
        <p>Then we check it. Both sides render the same moments, and a checker scores the difference out of 100. The score is on every effect, next to the effect, with the captures it came from. <Link className="link" href="/method">How the score works</Link>.</p>
        <h2 className="t-h2">What you get</h2>
        <ul>
          <li><strong>Source, not a package.</strong> Installing copies the files into your project. They are yours to change.</li>
          <li><strong>The same knobs on both sides.</strong> Tune it in the browser, paste the same numbers into Swift.</li>
          <li><strong>Reduced motion for free.</strong> Both platforms pause at the time set in the spec.</li>
          <li><strong>No dependencies.</strong> Plain WebGL2 on the web and a Metal shader on iOS 17 and later (plain DOM and SwiftUI for Swing).</li>
        </ul>
        <p>Without the parallel shader compilation extension, the site compiles one shader program at a time, and the page can pause while the first one finishes.</p>
        <h2 className="t-h2">The effects</h2>
        <p>{effects.length} of them, in {categories.length} groups: {categories.join(', ').toLowerCase()}. Each has its own page in the sidebar with the effect live, its knobs and its code.</p>
        <p><Link className="more" href="/install">Install one <Arrow className="" /></Link></p>
      </section>
    </DocsShell>
  );
}
