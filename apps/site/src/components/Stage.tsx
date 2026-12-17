'use client';

import { useEffect, useRef, useState } from 'react';
import EffectView from '@/fx/EffectView';
import { getEngine, type View } from '@/fx/engine';
import type { Effect, Knobs } from '@/lib/catalog';
import { LockIc, ReplayIc } from './icons';
import ParityBadge from './ParityBadge';

// The same effect in a browser frame and a phone frame, live, on one clock: the phone shows whatever moment
// and pointer the browser frame shows, and its demo page copies the browser frame's (a readout, a ring). The
// phone plays the simulator recording (clips/ios/<name>.mp4) when there is one, synced to that clock; until then
// it runs the same effect live, drawn at the phone's own width.
// Still (the effect page's Still frame): both frames reload standing on the poster moment, which is what reduced
// motion shows, and going live again carries on from that moment.
// Used by the home page hero and every effect page.
export default function Stage({ effect, knobs, follow = true, badge = true, height, maxScale = 1.3, live = true, onView }: {
  effect: Effect;
  knobs?: Knobs;
  follow?: boolean;
  badge?: boolean;
  height?: number;
  maxScale?: number;
  live?: boolean;
  onView?: (v: View | null) => void;
}) {
  const [source, setSource] = useState<View | null>(null);
  const [reload, setReload] = useState(0);
  // Going still starts both demos again on the poster moment (their state as reduced motion shows it).
  const wasLive = useRef(live);
  useEffect(() => { if (wasLive.current && !live) setReload((r) => r + 1); wasLive.current = live; }, [live]);
  const style = height ? ({ '--stage-h': `${height}px` } as React.CSSProperties) : undefined;
  return (
    <div className="stage" style={style} data-stage>
      <div className="browser">
        <div className="browser-bar">
          <div className="browser-dots"><i /><i /><i /></div>
          <div className="browser-url"><LockIc /><span>isomer.sh/effects/{effect.name}</span></div>
          <button type="button" className="icon-btn sm" aria-label="Replay from the start" onClick={() => setReload((r) => r + 1)} data-replay><ReplayIc /></button>
        </div>
        <div className="browser-view" data-stage-web>
          <EffectView
            effect={effect}
            knobs={knobs}
            follow={follow}
            maxDpr={2}
            maxScale={maxScale}
            live={live}
            reload={reload}
            onView={(v) => { setSource(v); onView?.(v); }}
            title={`${effect.title} in the browser: ${effect.demoCaption}`}
          />
        </div>
      </div>
      <div className="phone">
        <div className="phone-screen" data-stage-ios style={{ '--fx-bg': effect.bg } as React.CSSProperties}>
          {effect.iosClip ? <Clip effect={effect} source={source} /> : (
            // The page starts below the status bar, as in Safari on a phone: the island never covers it.
            <div className="phone-page">
              <EffectView effect={effect} knobs={knobs} designWidth={402} maxDpr={2} mirror={source} inert reload={reload} title={`${effect.title} at phone size`} />
            </div>
          )}
          <span className="island" aria-hidden="true" />
          <span className="home-ind" aria-hidden="true" />
        </div>
      </div>
      {badge && <div className="stage-foot"><ParityBadge effect={effect} size="md" /></div>}
    </div>
  );
}

// The simulator recording, held on the browser frame's clock.
function Clip({ effect, source }: { effect: Effect; source: View | null }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const engine = getEngine();
    return engine.onTick(() => {
      const v = video.current;
      if (!v || !v.duration || !source) return;
      const want = engine.timeOf(source) % v.duration;
      if (!engine.isRunning(source)) { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > 0.02) v.currentTime = want; }
      else { if (v.paused) v.play().catch(() => {}); if (Math.abs(v.currentTime - want) > 0.12) v.currentTime = want; }
    });
  }, [source]);
  return (
    <video ref={video} src={effect.iosClip!} poster={effect.poster ?? undefined} muted playsInline loop preload="auto" aria-label={`${effect.title} recorded on the iPhone simulator`} data-phone="clip" style={{ background: effect.bg }} />
  );
}
