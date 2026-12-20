import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import groteskUrl from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url';

/**
 * Loads the UI fonts (Latin subset only). They ship with the app and are
 * precached by the service worker; until they load the system font is used.
 */
export function loadFonts(): void {
  if (typeof FontFace === 'undefined' || !document.fonts) return;
  const faces = [
    new FontFace('Inter', `url(${interUrl}) format('woff2')`, { weight: '100 900', display: 'swap' }),
    new FontFace('Space Grotesk', `url(${groteskUrl}) format('woff2')`, { weight: '300 700', display: 'swap' }),
  ];
  for (const face of faces) {
    face
      .load()
      .then((loaded) => document.fonts.add(loaded))
      .catch(() => {});
  }
}
