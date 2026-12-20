import { signal } from '@preact/signals';

export interface Route {
  /** Normalised path, e.g. "/songs/abc". */
  path: string;
  /** Path segments; never empty (defaults to ["live"]). */
  segments: string[];
}

export function parseHash(hash: string): Route {
  const segments = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const safe = segments.length ? segments : ['live'];
  return { path: '/' + safe.join('/'), segments: safe };
}

export const route = signal<Route>(parseHash(typeof location === 'undefined' ? '' : location.hash));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    route.value = parseHash(location.hash);
  });
}

/** Navigates to an app path such as "/songs/123". */
export function navigate(path: string, options: { replace?: boolean } = {}): void {
  const hash = '#' + path;
  if (options.replace) {
    history.replaceState(null, '', hash);
    route.value = parseHash(hash);
  } else if (location.hash !== hash) {
    location.hash = hash;
  }
}

/** Goes back in history if we navigated within the app, else to `fallback`. */
export function goBack(fallback: string): void {
  if (history.state?.inApp || history.length > 1) history.back();
  else navigate(fallback, { replace: true });
}
