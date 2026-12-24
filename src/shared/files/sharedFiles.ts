import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

const folder = () => new Directory(Paths.cache, 'shared');

/** Removes a file or folder. What the phone will not let go now is cleared the next time. */
function remove(item: Directory | File) {
  try {
    if (item.exists) item.delete();
  } catch {
    // The phone also clears its cache by itself when it needs the room.
  }
}

/** Shared files can name customers, so they are removed when the app starts and at logging out. */
export const forgetSharedFiles = () => remove(folder());

/**
 * Hands a PDF to the phone, which offers to print, send or save it, if it is still wanted once saved.
 * The file stays for now: the app it was sent to may read it later.
 */
export async function sharePdf(name: string, content: Uint8Array, isStillWanted: () => boolean) {
  const shared = folder();
  shared.create({ intermediates: true, idempotent: true });
  const file = new File(shared, `${name}.pdf`);
  file.create({ overwrite: true });
  await file.write(content);
  if (!isStillWanted()) return remove(file);
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
