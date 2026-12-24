import { Platform } from 'react-native';

/** Keep a copy of the app itself in the browser, so it opens with no signal at all. */
export function registerOffline() {
  if (Platform.OS !== 'web' || __DEV__ || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register('/sw.js').catch(() => {});
  // The very first visit loads before the worker exists, so tell it what to keep.
  void navigator.serviceWorker.ready.then(({ active }) => {
    const loaded = performance.getEntriesByType('resource').map(({ name }) => name);
    active?.postMessage({ keep: loaded.filter((url) => url.startsWith(window.location.origin) && !url.includes('/api/')) });
  });
}
