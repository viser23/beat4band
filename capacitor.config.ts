import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'it.beat4band.app',
  appName: 'beat4band',
  // The PWA build (relative base) is bundled as is.
  webDir: 'dist',
  android: {
    // Android 15 (target SDK 35) draws apps edge to edge: keep the WebView
    // clear of the status and navigation bars so the bottom nav stays usable.
    adjustMarginsForEdgeToEdge: 'auto',
  },
};

export default config;
