// skill/EFFECTS.md: one line per effect for the agent skill. Rebuilding an effect replaces its line.
import { floatLit } from './spec.mjs';

export const SKILL_HEADER = `# Isomer effects

One line per effect, written by \`isomer build\`. Do not edit by hand.

`;

export function skillLine(spec) {
  const knobs = spec.knobs.map(k => `${k.name} = ${k.type === 'color' ? k.default : floatLit(k.default)}`).join(', ');
  const platforms = Object.entries(spec.platforms).map(([p, v]) => `${p} (${Object.values(v).join(', ')})`).join(', ');
  return `- **${spec.name}** (${spec.kind}). Knobs: ${knobs || 'none'}. Inputs: ${spec.inputs.join(', ')}. Platforms: ${platforms}.`;
}

// existing: the current file, or undefined
export function upsertSkillLine(existing, spec) {
  const line = skillLine(spec);
  const text = existing ?? SKILL_HEADER;
  const lines = text.split('\n');
  const at = lines.findIndex(l => l.startsWith(`- **${spec.name}** `));
  if (at >= 0) { lines[at] = line; return lines.join('\n'); }
  return (text.endsWith('\n') || text === '' ? text : text + '\n') + line + '\n';
}
