import type { Metadata, Viewport } from 'next';
import Nav from '@/components/Nav';
import Reveal from '@/components/Reveal';
import './globals.css';
import '@/generated/poster-shapes.css';

const tagline = 'Animated effects that ship as a SwiftUI view and a React component from one spec, checked frame by frame with a published score.';

// Pages set their own title and canonical path; the social card (public/og.png, drawn by
// scripts/sync-effects.mjs) is shared by every page.
export const metadata: Metadata = {
  metadataBase: new URL('https://isomer.sh'),
  title: { default: 'Isomer: animated effects for SwiftUI and React, scored frame by frame', template: '%s · Isomer' },
  description: tagline,
  openGraph: {
    type: 'website',
    siteName: 'Isomer',
    url: 'https://isomer.sh',
    title: 'Isomer',
    description: tagline,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: tagline }],
  },
  twitter: { card: 'summary_large_image', title: 'Isomer', description: tagline, images: ['/og.png'] },
};

export const viewport: Viewport = { themeColor: '#070708', colorScheme: 'dark light' };

// Theme before first paint: ?theme=light|dark wins (screenshots), then the visitor's toggle. Dark is the default.
const themeScript = `(function(){try{var q=new URLSearchParams(location.search).get('theme');var t=q||localStorage.getItem('isomer-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;if(new URLSearchParams(location.search).has('t'))document.documentElement.classList.add('static');}catch(e){}try{var u=navigator.userAgent;if(/AppleWebKit/.test(u)&&(!/(Chrome|Chromium|Edg|OPR)\\//.test(u)||/(CriOS|FxiOS|EdgiOS)\\//.test(u)))document.documentElement.dataset.engine='webkit';}catch(e){}})();`;
// A page reloaded or reached by Back/Forward: its entrance has been seen already (it plays once), so it does not play
// again (html.restored, globals.css: replayed, the cards on screen faded in from nothing); and the scroll position it
// was left at comes back before the first paint (scrollScript, at the end of the body), not after the page has shown
// its top (WebKit). The place is kept per address in session storage as the page scrolls and when it is left. While
// the page restores it, the browser's own restoring is off (two restorers put WebKit's page in two places in turn),
// and on again once the page has loaded.
const restoreScript = `(function(){try{var n=performance.getEntriesByType('navigation')[0];var k=n&&n.type;if(k==='reload'||k==='back_forward'){document.documentElement.classList.add('restored');var y=+sessionStorage.getItem('isomer-scroll:'+location.pathname+location.search);if(y>0){window.__isoScroll=y;if('scrollRestoration' in history)history.scrollRestoration='manual';}}}catch(e){}})();`;
// Where the mouse pointer is, from the document's start, before the site's scripts load (src/lib/pointer.ts reads it).
const pointerScript = `(function(){var f=function(e){if(e.pointerType==='mouse')window.__isoPtr=[e.clientX,e.clientY]};addEventListener('pointermove',f,{capture:true,passive:true});addEventListener('pointerover',f,{capture:true,passive:true});})();`;
const scrollScript = `(function(){try{var y=window.__isoScroll;if(y){scrollTo(0,y);addEventListener('load',function(){requestAnimationFrame(function(){history.scrollRestoration='auto'})})}var key='isomer-scroll:'+location.pathname+location.search,t=0,save=function(){try{sessionStorage.setItem(key,String(Math.round(scrollY)))}catch(e){}};addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(save,100)},{passive:true});addEventListener('pagehide',save);}catch(e){}})();`;
// (The engine: WebKit's demo posters are drawn in WebKit, since it lays text out a little differently. See
// scripts/sync-effects.mjs, DEMO_SHAPES.)

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: restoreScript }} />
        <script dangerouslySetInnerHTML={{ __html: pointerScript }} />
        {/* The page colour before the stylesheet arrives, so a first paint is never white. */}
        <style dangerouslySetInnerHTML={{ __html: "html{background:#070708;color-scheme:dark}html[data-theme='light']{background:#f3f1ec;color-scheme:light}" }} />
        <link rel="preload" href="/fonts/MonaSans-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <Nav />
        {children}
        <script dangerouslySetInnerHTML={{ __html: scrollScript }} />
        <Reveal />
      </body>
    </html>
  );
}
