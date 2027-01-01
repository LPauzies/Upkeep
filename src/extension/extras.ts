import type { GeneratedRepoFile } from './templates';

// Loaded only when the files are shown or packaged, so that they stay out of the main bundle.
const sources = import.meta.glob<string>('../../extension/src/extra/*.{js,css}', {
  query: '?raw',
  import: 'default',
});

export function loadExtraFiles(): Promise<GeneratedRepoFile[]> {
  return Promise.all(
    Object.entries(sources).map(async ([path, load]) => ({
      path: path.replace('../../', ''),
      content: await load(),
      language: path.endsWith('.css') ? ('css' as const) : ('js' as const),
      category: 'extension' as const,
      description: 'Module optionnel (src/extra), désactivé par défaut.',
    }))
  );
}
