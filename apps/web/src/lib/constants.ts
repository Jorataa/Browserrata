import { ViewportSize } from '@browserrata/shared';

export interface ResolutionPreset {
  label: string;
  viewport: ViewportSize;
}

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  { label: 'HD 1280×800 (Default)', viewport: { width: 1280, height: 800 } },
  { label: 'Standard 1024×768', viewport: { width: 1024, height: 768 } },
  { label: 'Full HD 1920×1080', viewport: { width: 1920, height: 1080 } },
  { label: 'Laptop 1366×768', viewport: { width: 1366, height: 768 } },
];

export const DEMO_URLS = [
  { name: 'Hacker News', url: 'https://news.ycombinator.com' },
  { name: 'Wikipedia', url: 'https://en.wikipedia.org' },
  { name: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
  { name: 'Example Domain', url: 'https://example.com' },
];
