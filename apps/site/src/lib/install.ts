// Install commands, in one place so the effect pages, /install and the docs agree.
export const SITE = 'https://isomer.sh';
export const REPO = 'https://github.com/Oxsholo/isomer';

// The bare npm name `isomer` belongs to another project (jdan/isomer), so `npx isomer` would run that.
// The CLI is packages/cli, published as @isomerui/cli; its binary is `isomer` once installed.
export const CLI = 'npx @isomerui/cli';

export const webInstall = (name: string) => `npx shadcn@latest add ${SITE}/r/${name}.json`;
export const swiftInstall = (name: string, dir = 'MyApp') => `${CLI} add ${name} --swift ${dir}`;

// The agent skill is also served from the site (scripts/sync-effects.mjs copies skill/SKILL.md to public/skill.md).
export const SKILL_URL = `${SITE}/skill.md`;
