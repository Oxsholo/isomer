export function liveMarkdown(live) {
  return ['## Live', '', `Date: ${live.date}. **${live.pass ? 'PASS' : 'FAIL'}**`, '',
    '| Check | Result | Reason |', '|---|---|---|',
    ...Object.entries(live.checks).map(([name, check]) => `| ${name} | ${check.pass ? 'pass' : 'fail'} | ${check.detail.replaceAll('|', '\\|').replaceAll('\n', ' ')} |`), ''].join('\n');
}
export function withLive(parity, live) {
  // Derive the frozen verdict from its original fields so a later live success can recover.
  const frozenPass = parity.frames?.some(f => f.variant === 'base')
    && parity.frames.filter(f => f.variant === 'base').every(f => f.headline >= (parity.summary?.passLine ?? 95));
  return { ...parity, summary: { ...parity.summary, pass: Boolean(frozenPass && live.pass) }, live };
}
export function appendLive(markdown, live) {
  return markdown.replace(/\n## Live\b[\s\S]*?(?=\n## [^\n]+(?:\n|$)|$)/g, '').trimEnd() + '\n\n' + liveMarkdown(live);
}
