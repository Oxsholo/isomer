import type { Metadata } from 'next';

// One page's metadata: its title, description and address, also on its share card (Open Graph and X), so a shared
// effect page shows that effect, not the home page. The card image (public/og.png) is the same for every page.
export const OG_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'Isomer: one effect, SwiftUI and React' };

export function pageMeta({ title, description, path, shareTitle }: { title?: string; description: string; path: string; shareTitle?: string }): Metadata {
  const share = shareTitle ?? (title ? `${title} · Isomer` : 'Isomer');
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'Isomer', url: path, title: share, description, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title: share, description, images: [OG_IMAGE.url] },
  };
}
