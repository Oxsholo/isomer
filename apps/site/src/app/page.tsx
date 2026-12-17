import Link from 'next/link';
import { Closing, GlassBand, Lettering, ShallowsBand } from '@/components/Bands';
import Catalog from '@/components/Catalog';
import { CommandBar } from '@/components/Copy';
import Footer from '@/components/Footer';
import { Arrow } from '@/components/icons';
import Stage from '@/components/Stage';
import { effects, featured, getEffect, hero, lettering } from '@/lib/catalog';
import { CLI } from '@/lib/install';
import { pageMeta } from '@/lib/meta';

export const metadata = pageMeta({ description: 'Animated effects that ship as a SwiftUI view and a React component from one spec, checked frame by frame with a published score.', path: '/' });

export default function Home() {
  const shallows = getEffect('shallows') ?? getEffect('rainpane');
  const glass = getEffect('glasscast');
  const gilt = getEffect('gilt');
  const closing = getEffect('ember') ?? hero;
  const checked = effects.filter((e) => e.parity?.summary.pass).length;
  return (
    <>
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="hero-head">
              <h1 className="t-display">One effect.<br />SwiftUI and React.</h1>
              <div className="hero-cta">
                <CommandBar cmd={`${CLI} add ${hero.name} --web .`} bold={hero.name} />
                <Link className="btn btn-primary" href="/effects" data-browse>Browse effects <Arrow /></Link>
              </div>
            </div>
            <Stage effect={hero} maxScale={1} />
          </div>
        </section>

        {shallows && <ShallowsBand effect={shallows} />}

        <section className="section" id="catalog">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 className="t-h1">The catalog</h2>
                <p>{effects.length} effects.{checked === effects.length ? ' Every one checked against the simulator.' : ''}</p>
              </div>
              <Link className="more" href="/effects">All {effects.length} effects <Arrow className="" /></Link>
            </div>
            <Catalog policy="viewport" filter={false} only={featured} />
          </div>
        </section>

        {glass && <GlassBand effect={glass} />}
        {gilt && <Lettering gilt={gilt} heading={lettering.name} text={lettering.text} posters={lettering.plainPosters} />}
        <Closing effect={closing} />
      </main>
      <Footer />
    </>
  );
}
