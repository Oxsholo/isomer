import { createRoot } from 'react-dom/client';
import * as isomer from '../src/index.js';

// ?effect=<name>&t=<seconds> renders that component at that frame; with no ?t= the clock runs (?paused stops it).
const q = new URLSearchParams(location.search);
const name = q.get('effect') ?? 'aurora';
const Component = (isomer as Record<string, any>)[name[0].toUpperCase() + name.slice(1)];
if (!Component) throw new Error(`no component for effect "${name}"`);
const t = q.has('t') ? Number(q.get('t')) : undefined;
const paused = q.has('paused');
createRoot(document.getElementById('root')!).render(
  <div style={{ width: 402, height: 874 }}>
    <Component time={t} paused={paused} />
  </div>,
);
