import type { Metadata } from 'next';
import Link from 'next/link';
import DocsShell from '@/components/DocsSidebar';
import { Controls, HashDrift, Threshold, Ties } from '@/components/Lessons';
import ParityBadge from '@/components/ParityBadge';
import ProofStage from '@/components/ProofStage';
import { controls, effects } from '@/lib/catalog';
import proof from '@/lib/proof.json';
import { pageMeta } from '@/lib/meta';

export const metadata: Metadata = pageMeta({
  title: 'Parity',
  description: 'Compare SwiftUI and React captures at fixed times. See how we score the differences and why 95 passes.',
  path: '/method',
});

export default function Method() {
  const checked = effects.filter((e) => e.parity);
  const passLine = checked[0]?.parity!.summary.passLine ?? 95;
  const all = checked.flatMap((e) => controls(e.parity!));
  const rows = checked.map((e) => ({ name: e.name, base: e.parity!.summary.minHeadline, wrong: controls(e.parity!).map((c) => c.minHeadline) }));
  return (
    <DocsShell>
      <header>
        <h1 className="t-h1">Parity</h1>
        <p>Compare each effect in Chromium and iOS Simulator at the same moments. The lowest score across those moments must reach {passLine} out of 100.</p>
      </header>

      <section>
        <ProofStage sets={proof.sets} />
      </section>

      <section className="prose">
        <h2 className="t-h2">How a check runs</h2>
        <ol>
          <li><strong>Freeze time.</strong> Time is a plain number, so both sides draw the exact same instants. No clock runs.</li>
          <li><strong>Render both.</strong> We capture Chromium on a Mac and the showcase app in iOS Simulator at 402 by 874 points, at 3x.</li>
          <li><strong>Crop the frames.</strong> We leave out the top 420 and bottom 102 rows of pixels for the status bar and home indicator.</li>
          <li><strong>Score it.</strong> We count visible pixel differences, measure the largest regional colour shift and check the red, green or blue gap at the 99th percentile. We round the score to one decimal place. Even at 100.0, individual pixels can differ. The badge shows the largest gap separately.</li>
        </ol>
      </section>

      <section>
        <h2 className="t-h2">Things we learned</h2>
        <div className="lessons">
          <HashDrift />
          <Ties />
          <Threshold />
          {rows.length > 0 && <Controls rows={rows} total={all.length} caught={all.filter((c) => c.caught).length} />}
        </div>
      </section>

      <section>
        <h2 className="t-h2">Every effect</h2>
        <div className="ledger" data-ledger>
          {effects.map((e) => (
            <Link key={e.name} href={`/effects/${e.name}`} data-evidence={e.parity ? e.name : undefined}><span>{e.title}</span><ParityBadge effect={e} /></Link>
          ))}
        </div>
      </section>

      <section className="prose">
        <h2 className="t-h2">What it does not prove</h2>
        <ul>
          <li>The score covers iOS Simulator. A physical iPhone needs a separate check.</li>
          <li>It checks fixed moments. A spring interrupted by a real finger at some other moment is not checked.</li>
          <li>The content around each demo on this site (a booking card, a journal) is decoration. Only the effect is compared.</li>
        </ul>
      </section>
    </DocsShell>
  );
}
