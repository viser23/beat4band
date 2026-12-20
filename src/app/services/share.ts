export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Hands a file to the system share sheet when it accepts files (Android),
 * otherwise downloads it.
 */
export async function shareFile(name: string, content: string, type: string): Promise<ShareOutcome> {
  const file = new File([content], name, { type });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      // NotAllowedError (e.g. activation expired): fall back to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** Reads a user-picked file as text. */
export const readFileText = (file: File): Promise<string> => file.text();

export const CSV_TYPE = 'text/csv;charset=utf-8';
export const JSON_TYPE = 'application/json';
