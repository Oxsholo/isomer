import type { MetadataRoute } from 'next';
import { effects } from '@/lib/catalog';
import { SITE } from '@/lib/install';

export const dynamic = 'force-static';

// Every page a visitor can land on: the five section pages and one page per catalog effect.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['', '/effects', '/docs', '/install', '/method', '/skill'];
  return [...pages.map((p) => ({ url: `${SITE}${p}` })), ...effects.map((e) => ({ url: `${SITE}/effects/${e.name}` }))];
}
