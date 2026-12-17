// The folders scripts/sync-effects.mjs writes (public/ itself holds og.png and skill.md), and what a finished sync must
// have put there. scripts/verify-output.mjs refuses the site when any of them holds INCOMPLETE or lacks a file.
export const OUTPUT_DIRS = ['src/generated', 'public/fx', 'public/posters', 'public/captures', 'public/clips', 'public/r', 'public/_shared', 'public'];
export const REQUIRED = ['src/generated/site.json', 'src/generated/sources.json', 'public/r/index.json', 'public/skill.md'];
