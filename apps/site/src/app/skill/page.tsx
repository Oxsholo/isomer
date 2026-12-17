import type { Metadata } from 'next';
import { CommandBar } from '@/components/Copy';
import DocsShell from '@/components/DocsSidebar';
import { hero } from '@/lib/catalog';
import { SITE, SKILL_URL } from '@/lib/install';
import { pageMeta } from '@/lib/meta';

export const metadata: Metadata = pageMeta({
  title: 'Agent skill',
  description: 'The Isomer skill teaches a coding agent which effects exist and how to install them on both platforms.',
  path: '/skill',
});

export default function Skill() {
  return (
    <DocsShell>
      <header>
        <h1 className="t-h1">Agent skill</h1>
        <p>One markdown file that teaches a coding agent, such as Claude Code, how to use Isomer.</p>
      </header>
      <section className="prose">
        <p>It lists the effects, says which files go where on each platform and what to verify after installing, and tells the agent not to improvise a lookalike for an effect that is not in the registry.</p>
        <h2 className="t-h2">Add it to a project</h2>
        <CommandBar label="Skill" cmd={`curl -fsSL --create-dirs -o .claude/skills/isomer/SKILL.md ${SKILL_URL}`} />
        <h2 className="t-h2">Then ask</h2>
        <CommandBar label="Prompt" prompt=">" cmd={`Add the Isomer ${hero.name} effect behind my hero. Read ${SKILL_URL} first.`} shown={`Add the Isomer ${hero.name} effect behind my hero. Read ${SITE.replace('https://', '')}/skill.md first.`} />
        <p><a className="link" href={SKILL_URL} data-skill-link>Read SKILL.md</a>.</p>
      </section>
    </DocsShell>
  );
}
