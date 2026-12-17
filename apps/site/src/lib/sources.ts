import sources from '@/generated/sources.json';
import type { SourceFile } from './catalog';

// Each effect's source files, read only by server components (the effect page), never shipped as a whole.
export type Sources = { spec: string | null; swift: SourceFile | null; metal: SourceFile | null; web: SourceFile[]; react: SourceFile | null };
export const sourcesOf = (name: string): Sources => (sources as unknown as Record<string, Sources>)[name] ?? { spec: null, swift: null, metal: null, web: [], react: null };
