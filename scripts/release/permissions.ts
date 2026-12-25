// The Android permissions the release build may ask for, and how to read them from `aapt2 dump permissions`.

/**
 * INTERNET calls the server. VIBRATE stays for touch feedback. Android adds the last one by itself, so that only
 * this app can send messages to its own parts. A new feature that needs more adds it here, on purpose.
 */
export const allowedPermissions = [
  'android.permission.INTERNET',
  'android.permission.VIBRATE',
  'com.marginkite.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
];

/** Each line looks like `uses-permission: name='android.permission.INTERNET'`, with `-sdk-23` on some. */
const askedFor = /^uses-permission(?:-sdk-23)?: name='([^']+)'/gm;

function permissionsAskedFor(dump: string): string[] {
  return [...dump.matchAll(askedFor)].map((match) => match[1] ?? '');
}

/** What the app asks for beyond the allowed list, and what it no longer asks for. */
export function unwantedPermissions(dump: string) {
  const asked = permissionsAskedFor(dump);
  return {
    unexpected: [...new Set(asked.filter((name) => !allowedPermissions.includes(name)))].sort(),
    missing: allowedPermissions.filter((name) => !asked.includes(name)),
  };
}
