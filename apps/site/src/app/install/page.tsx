import type { Metadata } from 'next';
import { CommandBar } from '@/components/Copy';
import DocsShell from '@/components/DocsSidebar';
import { hero, reactName } from '@/lib/catalog';
import { highlight } from '@/lib/highlight';
import { CLI, REPO, SITE, swiftInstall, webInstall } from '@/lib/install';
import Link from 'next/link';
import { pageMeta } from '@/lib/meta';

export const metadata: Metadata = pageMeta({
  title: 'Installation',
  description: 'Add an Isomer effect to a React project with shadcn, or to a SwiftUI app with the Isomer CLI.',
  path: '/install',
});

export default function Install() {
  const name = hero.name;
  const comp = reactName(hero);
  const colour = hero.knobs.find((k) => k.type === 'color');
  const reactUse = `import { ${comp} } from "@/components/isomer/${name}";\n\n<div style={{ position: "relative", height: 560 }}>\n  <${comp}${colour ? ` ${colour.name}="${colour.default}"` : ''} />\n</div>`;
  const swiftUse = `ZStack {\n    ${hero.swiftView}()          // runs its own clock\n        .ignoresSafeArea()\n    ContentView()\n}\n\n${hero.swiftView}(t: 1.0)       // one frame, at 1 s`;
  const web = webInstall(name);
  return (
    <DocsShell>
      <header>
        <h1 className="t-h1">Installation</h1>
        <p>Effects are copied into your project as source. The examples use <code>{name}</code>; any effect name works.</p>
      </header>
      <section className="prose">
        <h2 className="t-h2">React</h2>
        <p>The registry at <code>{SITE.replace('https://', '')}/r</code> is a standard shadcn registry. This copies the component and its runtime into <code>components/isomer/</code>, with no dependencies.</p>
        <CommandBar label="React" cmd={web} shown={web.replace('https://', '')} bold={name} />
        <p>shadcn needs a <code>components.json</code> and Tailwind CSS. In a project that has never used shadcn, run <code>npx shadcn@latest init</code> first. In a project without Tailwind, use the CLI instead: <code>{CLI} add {name} --web .</code> writes the same files and needs neither.</p>
        <p>It fills its parent, so give the parent a size. Props are the knobs on the effect&apos;s page.</p>
        <pre className="code" dangerouslySetInnerHTML={{ __html: highlight(reactUse, 'tsx') }} />
        <h2 className="t-h2">SwiftUI</h2>
        <p>The CLI writes the SwiftUI view, and its Metal shader where the effect has one, into <code>Isomer/</code> under the folder you name. Add <code>--web .</code> to install both sides at once.</p>
        <CommandBar label="SwiftUI" cmd={swiftInstall(name)} bold={name} />
        <p>Without <code>t</code> the view runs its own clock. With it, it draws one moment, which is what reduced motion and the parity check use.</p>
        <pre className="code" dangerouslySetInnerHTML={{ __html: highlight(swiftUse, 'swift') }} />
        <p>Add every file in <code>Isomer/</code> to your app target, the <code>.metal</code> file too, or the view stays black. Needs iOS 17.</p>
        <p>Every effect is also in one Swift package, <code>Isomer</code>: in Xcode, File, Add Package Dependencies, <code>{REPO}</code> at a release tag (Up to Next Major Version from 0.1.0, never a branch), then <code>import Isomer</code>.</p>
        <h2 className="t-h2">With an agent</h2>
        <p>Point your coding agent at the <Link className="link" href="/skill">Isomer skill</Link> and ask for the effect by name.</p>
      </section>
    </DocsShell>
  );
}
