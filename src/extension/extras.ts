import type { GeneratedRepoFile } from './templates';

const LANGUAGES: Record<string, GeneratedRepoFile['language']> = { js: 'js', css: 'css', md: 'md' };

// The .md files hold the third-party licenses. Loaded only when the files are shown or packaged, so that they stay out of the main bundle.
const sources = import.meta.glob<string>('../../extension/src/extra/*.{js,css,md}', {
  query: '?raw',
  import: 'default',
});

export function loadExtraFiles(): Promise<GeneratedRepoFile[]> {
  return Promise.all(
    Object.entries(sources).map(async ([path, load]) => ({
      path: path.replace('../../', ''),
      content: await load(),
      language: LANGUAGES[path.split('.').pop()!],
      category: 'extension' as const,
      description: 'Module optionnel (src/extra), désactivé par défaut.',
    }))
  );
}
