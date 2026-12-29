export interface AndroidSourceFile {
  path: string;
  content: string;
  group: string;
  language: string;
}

const rawModules = import.meta.glob<string>('/android-pulse/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function detectGroup(relativePath: string): string {
  if (relativePath === 'README.md') return 'Documentation';
  if (
    relativePath.endsWith('.gradle.kts') ||
    relativePath.endsWith('.properties') ||
    relativePath.endsWith('.pro')
  ) {
    return 'Gradle & Build';
  }
  if (relativePath.endsWith('AndroidManifest.xml') || relativePath.startsWith('app/src/main/res/')) {
    return 'Manifest & Resources';
  }
  if (relativePath.includes('/data/')) return 'data/';
  if (relativePath.includes('/sms/')) return 'sms/';
  if (relativePath.includes('/notify/')) return 'notify/';
  if (relativePath.includes('/util/')) return 'util/';
  if (relativePath.includes('/ui/')) return 'ui/';
  return 'App Root';
}

function detectLanguage(relativePath: string): string {
  if (relativePath.endsWith('.kt') || relativePath.endsWith('.kts')) return 'kotlin';
  if (relativePath.endsWith('.xml')) return 'xml';
  if (relativePath.endsWith('.md')) return 'markdown';
  return 'text';
}

const GROUP_ORDER = [
  'Gradle & Build',
  'Manifest & Resources',
  'App Root',
  'data/',
  'sms/',
  'notify/',
  'util/',
  'ui/',
  'Documentation',
];

export const ANDROID_PROJECT_FILES: AndroidSourceFile[] = Object.entries(rawModules)
  .map(([fullPath, content]) => {
    const relativePath = fullPath.replace(/^\/android-pulse\//, '');
    return {
      path: relativePath,
      content,
      group: detectGroup(relativePath),
      language: detectLanguage(relativePath),
    };
  })
  .sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(a.group);
    const gb = GROUP_ORDER.indexOf(b.group);
    if (ga !== gb) return ga - gb;
    return a.path.localeCompare(b.path);
  });
