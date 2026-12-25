// Stops a release that asks for other Android permissions than the allowed ones.
// Usage: aapt2 dump permissions app-release.apk | node scripts/release/check-permissions.ts
import { readFileSync } from 'node:fs';

import { unwantedPermissions } from './permissions.ts';

const { unexpected, missing } = unwantedPermissions(readFileSync(0, 'utf8'));

if (unexpected.length > 0) {
  console.log(`::error::The app asks for permissions no feature needs: ${unexpected.join(', ')}.`);
}
if (missing.length > 0) {
  console.log(`::error::The app no longer asks for: ${missing.join(', ')}.`);
}
if (unexpected.length > 0 || missing.length > 0) process.exit(1);

console.log('The app asks only for the permissions it needs.');
