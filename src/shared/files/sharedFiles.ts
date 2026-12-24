import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

const folder = () => new Directory(Paths.cache, 'shared');

/** Shared files can name customers, so they stay no longer than needed. */
export function forgetSharedFiles() {
  try {
    const shared = folder();
    if (shared.exists) shared.delete();
  } catch {
    // The phone clears its cache by itself when it needs the room.
  }
}

/**
 * Hands a PDF to the phone, which offers to print, send or save it. Another app may still be reading the
 * file when this ends, so it is only removed before the next one and at logging out.
 */
export async function sharePdf(name: string, content: Uint8Array) {
  forgetSharedFiles();
  const shared = folder();
  shared.create({ intermediates: true, idempotent: true });
  const file = new File(shared, `${name}.pdf`);
  file.create({ overwrite: true });
  await file.write(content);
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
