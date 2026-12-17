import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CodePanel, { type CodeFile } from '@/components/CodePanel';
import { CommandBar } from '@/components/Copy';
import DocsShell from '@/components/DocsSidebar';
import EffectDoc from '@/components/EffectDoc';
import { Arrow, ArrowLeft } from '@/components/icons';
import ParityBadge from '@/components/ParityBadge';
import ProofButton from '@/components/ProofButton';
import { effects, firstSentence, getEffect, shortDate } from '@/lib/catalog';
import { swiftInstall, webInstall } from '@/lib/install';
import { highlight, type Lang } from '@/lib/highlight';
import { sourcesOf } from '@/lib/sources';
import { pageMeta } from '@/lib/meta';

export const dynamicParams = false;
export function generateStaticParams() {
  return effects.map((e) => ({ name: e.name }));
}

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  const e = getEffect(name);
  if (!e) return {};
  return pageMeta({
    title: `${e.title}, a ${e.kind} effect for SwiftUI and React`,
    description: e.description,
    path: `/effects/${name}`,
    shareTitle: `${e.title} · Isomer`,
  });
}

// An effect's docs page: what it is, the effect live in both frames, its knobs, how to install it, its code,
// its parity, and the next one.
export default async function EffectPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const effect = getEffect(name);
  if (!effect) notFound();
  const i = effects.findIndex((e) => e.name === name);
  const prev = effects[(i - 1 + effects.length) % effects.length];
  const next = effects[(i + 1) % effects.length];
  const web = webInstall(name);
  const p = effect.parity;
  const src = sourcesOf(name);
  const file = (key: string, label: string, path: string, code: string, lang: Lang): CodeFile => ({ key, label, path, code, html: highlight(code, lang) });
  const files = [
    src.react && file('react', 'React', src.react.file, src.react.content, 'tsx'),
    src.swift && file('swift', 'SwiftUI', src.swift.file, src.swift.content, 'swift'),
    src.spec && file('spec', 'Spec', effect.specFile ?? `specs/${name}.yaml`, src.spec, 'yaml'),
    src.metal && file('metal', 'Metal', src.metal.file, src.metal.content, 'metal'),
  ].filter(Boolean) as CodeFile[];
  return (
    <DocsShell>
      <header>
        <h1 className="t-h1">{effect.title}</h1>
        <p data-intro>{firstSentence(effect.description)}</p>
      </header>

      <EffectDoc effect={effect} />

      <section id="install">
        <h2 className="t-h2">Install</h2>
        <div className="install-cmds">
          <CommandBar label="React" cmd={web} shown={web.replace('https://', '')} bold={name} />
          <CommandBar label="SwiftUI" cmd={swiftInstall(name)} bold={name} />
        </div>
      </section>

      <section id="code">
        <h2 className="t-h2">Code</h2>
        <CodePanel files={files} />
      </section>

      {p && (
        <section id="parity">
          <h2 className="t-h2">Parity</h2>
          <div className="parity-line" data-parity="checked">
            <ParityBadge effect={effect} size="md" proof />
            <p data-rig>{`${p.device} against ${p.web}, ${shortDate(p)}.`}</p>
            <ProofButton name={name} />
          </div>
        </section>
      )}

      <nav className="pager" aria-label="More effects">
        <Link href={`/effects/${prev.name}`} data-pager="prev"><small><ArrowLeft />Previous</small><b>{prev.title}</b></Link>
        <Link className="next" href={`/effects/${next.name}`} data-pager="next"><small>Next<Arrow className="" /></small><b>{next.title}</b></Link>
      </nav>
    </DocsShell>
  );
}
