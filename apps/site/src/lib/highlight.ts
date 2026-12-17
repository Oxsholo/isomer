// Grey-plus-accent syntax colouring (doctrine: syntax colours are greys plus the accent, nothing else).
// Classes: k keywords and keys, t types, n numbers and strings, c comments, p punctuation. Returns HTML.
export type Lang = 'yaml' | 'swift' | 'tsx' | 'js' | 'glsl' | 'metal' | 'sh';

const KEYWORDS: Record<string, string[]> = {
  swift: ['import', 'struct', 'var', 'let', 'func', 'init', 'self', 'return', 'if', 'else', 'some', 'in', 'public', 'private', 'static', 'nil', 'true', 'false', 'guard', 'for', 'while', 'switch', 'case', 'default', 'extension', 'enum', 'protocol', 'where', 'Self'],
  tsx: ['import', 'export', 'from', 'const', 'let', 'function', 'return', 'if', 'else', 'type', 'interface', 'extends', 'as', 'new', 'null', 'undefined', 'true', 'false', 'for', 'of', 'in', 'default', 'typeof', 'void', 'async', 'await'],
  glsl: ['return', 'if', 'else', 'for', 'const', 'in', 'out', 'uniform', 'precision', 'highp', 'static', 'constant', 'using', 'namespace', 'template', 'typename', 'inline'],
};
KEYWORDS.js = KEYWORDS.tsx;
KEYWORDS.metal = KEYWORDS.glsl;
const GLSL_TYPES = /^(void|bool|int|uint|float|half|vec[234]|ivec[234]|uvec[234]|mat[234]|float[234]|half[234]|int[234]|uint[234])$/;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (cls: string, s: string) => `<span class="${cls}">${esc(s)}</span>`;

export function highlight(code: string, lang: Lang): string {
  if (lang === 'yaml') return code.split('\n').map(yamlLine).join('\n');
  if (lang === 'sh') return esc(code);
  const kw = new Set(KEYWORDS[lang] ?? []);
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:e-?\d+)?[uf]?\b)|(@?[A-Za-z_]\w*)|([{}()[\]<>;,=+\-*/.:?!&|^%]+)/g;
  let out = '';
  let last = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(last, m.index));
    last = m.index! + m[0].length;
    const [all, com, str, num, word, punct] = m;
    if (com) out += span('c', com);
    else if (str) out += span('n', str);
    else if (num) out += span('n', num);
    else if (word) {
      if (kw.has(word) || word.startsWith('@')) out += span('k', word);
      else if (/^[A-Z]/.test(word) || ((lang === 'glsl' || lang === 'metal') && GLSL_TYPES.test(word))) out += span('t', word);
      else out += esc(word);
    } else if (punct) out += span('p', punct);
    else out += esc(all);
  }
  return out + esc(code.slice(last));
}

function yamlLine(line: string): string {
  const m = line.match(/^(\s*)(- )?([A-Za-z_][\w-]*)(:)(.*)$/);
  if (!m) {
    const c = line.match(/^(\s*)(#.*)$/);
    return c ? esc(c[1]) + span('c', c[2]) : yamlValue(line);
  }
  const [, ind, dash, key, colon, rest] = m;
  return esc(ind) + (dash ? span('p', dash) : '') + span('k', key + colon) + yamlValue(rest);
}

function yamlValue(s: string): string {
  const hash = s.search(/\s#/);
  const body = hash >= 0 ? s.slice(0, hash) : s;
  const comment = hash >= 0 ? s.slice(hash) : '';
  let out = '';
  let last = 0;
  for (const m of body.matchAll(/("(?:[^"\\]|\\.)*"|'[^']*')|(-?\b\d+(?:\.\d+)?\b)|([{}[\],|])|(\b[A-Za-z_]\w*:)/g)) {
    out += esc(body.slice(last, m.index));
    last = m.index! + m[0].length;
    if (m[1] || m[2]) out += span('n', m[0]);
    else if (m[3]) out += span('p', m[0]);
    else out += span('k', m[0]);
  }
  out += esc(body.slice(last));
  return out + (comment ? span('c', comment) : '');
}
