import type { CSSProperties } from 'react';

export interface IsomerFrameProps {
  /** Effect name, for example "press". The page is `<base>/<effect>.html`. */
  effect: string;
  /** Knob values, merged over the effect's defaults by the effect page. */
  knobs?: Record<string, unknown>;
  /** A number in seconds shows that one frame and runs no clock. Leave it out for the live loop. */
  time?: number;
  /** Where the installed effect pages are served. Default `/isomer`. */
  base?: string;
  /** The whole page URL, if you serve it somewhere else. Replaces `base` and `effect`. */
  src?: string;
  title?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * v1 React surface for the DOM and spring effects (press, togglespring, sliderrubber, shimmerloader, counterroll).
 * It mounts the effect's own test page in an iframe, so the pixels are the ones the checker scored.
 * Native DOM components come with the compiler's scene kind.
 */
export function IsomerFrame({ effect, knobs, time, base = '/isomer', src, title, className, style }: IsomerFrameProps) {
  const q = new URLSearchParams();
  if (typeof time === 'number') q.set('t', String(time));
  if (knobs && Object.keys(knobs).length) q.set('knobs', JSON.stringify(knobs));
  const page = src ?? `${base.replace(/\/+$/, '')}/${effect}.html`;
  const qs = q.toString();
  return (
    <iframe
      src={qs ? `${page}${page.includes('?') ? '&' : '?'}${qs}` : page}
      title={title ?? effect}
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#000', ...style }}
    />
  );
}
