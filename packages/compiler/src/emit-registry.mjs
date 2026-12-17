// effects/<name>/registry-item.json: a shadcn registry item. `files` is what `npx shadcn add` installs on
// the web; the `isomer` object carries the spec facts and the iOS files: the standalone view and, for a
// shader, its .metal file (and IsomerMotion.swift when the spec has `live:`). The showcase's
// <Name>View+TestMode.swift is not part of the item.
import { SCENE_KINDS, knobGroups } from './spec.mjs';

// live as the spec wrote it: { inputs: { name: source }, follow, event: { trigger, state, from } }
const liveFacts = ({ inputs, follow, event, trail }) => ({
  ...(inputs.length && { inputs: Object.fromEntries(inputs.map(i => [i.name, i.source])), follow }),
  ...(trail && { trail }),
  ...(event && { event: { trigger: event.trigger, ...(event.state && { state: event.state }), ...(event.from && { from: event.from }) } }),
});

const knobFacts = k => ({ name: k.name, type: k.type, default: k.default, ...(k.min !== undefined && { min: k.min }), ...(k.max !== undefined && { max: k.max }) });

// iosExtra: hand-written files the view needs, as { path, content } (IsomerMotion.swift for a live spec)
export function emitRegistryItem(spec, files, iosExtra = []) {
  const pick = paths => paths.map(path => {
    const f = files.find(x => x.path === path);
    if (!f) throw new Error(`registry: ${path} was not generated`);
    return f;
  });
  const { name } = spec;
  const scene = SCENE_KINDS.includes(spec.kind);
  const web = scene
    ? pick([`effects/${name}/web/${name}.js`, ...['spring.js', 'scene-live.js', 'scene-font.js'].filter(n => files.some(f => f.path === `effects/${name}/web/${n}`)).map(n => `effects/${name}/web/${n}`)])
    : pick([`effects/${name}/web/${name}.js`, `effects/${name}/web/${name}.glsl.js`, ...(spec.image ? [`effects/${name}/web/${name}.image.js`] : []), ...(spec.live?.trail ? [`effects/${name}/web/trail.js`] : [])]);
  const ios = [...pick([`apps/showcase-ios/Sources/Generated/${spec.view}.swift`, ...(scene ? [] : [`effects/${name}/${name}.metal`])]), ...iosExtra];
  const groups = knobGroups(spec.knobs);
  const what = scene ? 'micro interaction' : `${spec.kind} shader`;
  const item = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name,
    type: 'registry:component',
    title: spec.title,
    description: spec.description ?? `${spec.title}, a ${what} that renders the same on SwiftUI and the web.`,
    files: web.map(f => ({ path: f.path, type: 'registry:lib', content: f.content })),
    isomer: {
      kind: spec.kind,
      knobs: spec.knobs.map(k => ({ ...knobFacts(k), ...groups[k.name] })),
      inputs: spec.inputs,
      ...(scene && spec.shapes.some(s => s.shape === 'text') && { parity: 'geometry' }),
      ...(scene && spec.poster && { poster: spec.poster }),
      ...(spec.live && { live: liveFacts(spec.live) }),
      // The PNG travels as text: <name>.image.js among the web files is its data URL (the component's default for
      // text, a sample for a host image). iOS needs the PNG itself in the app bundle under `file`, decoded from `png`.
      ...(spec.image && { image: {
        width: spec.image.width, height: spec.image.height, file: spec.image.file, path: `effects/${name}/${spec.image.file}`,
        module: `${name}.image.js`, ...(spec.text && { text: spec.text }),
        png: { encoding: 'base64', content: Buffer.from(files.find(f => f.path === `effects/${name}/${spec.image.file}`).content).toString('base64') },
      } }),
      // the installed host's clock: the reduced-motion frame, a one-shot's stop, and whether t matters at all
      ...(!scene && {
        poster: spec.poster,
        ...(spec.settleAt !== undefined && { settleAt: spec.settleAt }),
        ...(spec.redraw.mode !== 'clock' && { redraw: spec.redraw.mode === 'inputs' ? 'inputs' : { clockWhile: spec.redraw.name } }),
      }),
      ...(spec.rules && { rules: spec.rules }),
      platforms: {
        ios: { ...spec.platforms.ios, files: ios.map(f => ({ path: f.path, content: f.content })) },
        web: { ...spec.platforms.web },
      },
    },
  };
  return JSON.stringify(item, null, 2) + '\n';
}
