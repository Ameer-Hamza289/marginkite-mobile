/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { allowedPermissions, unwantedPermissions } from '../release/permissions';

const check = path.join(__dirname, '../release/check-permissions.ts');

/** What `aapt2 dump permissions` prints for an APK that asks for these. */
function dump(asked: string[]) {
  const lines = asked.map((name) => `uses-permission: name='${name}'`);
  return [
    'package: com.marginkite.app',
    'permission: com.marginkite.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
    ...lines,
  ].join('\n');
}

function runCheck(input: string) {
  return spawnSync(process.execPath, [check], { input, encoding: 'utf8' });
}

describe('the permissions of the release build', () => {
  it('are fine when the app asks for exactly the allowed ones', () => {
    expect(unwantedPermissions(dump([...allowedPermissions].reverse()))).toEqual({
      unexpected: [],
      missing: [],
    });
  });

  it('names a permission no feature needs', () => {
    const asked = [...allowedPermissions, 'android.permission.SYSTEM_ALERT_WINDOW'];

    expect(unwantedPermissions(dump(asked)).unexpected).toEqual([
      'android.permission.SYSTEM_ALERT_WINDOW',
    ]);
  });

  it('counts one asked for only on some Android versions', () => {
    const output = `${dump(allowedPermissions)}
uses-permission-sdk-23: name='android.permission.CAMERA'
uses-permission: name='android.permission.READ_EXTERNAL_STORAGE' maxSdkVersion='32'`;

    expect(unwantedPermissions(output).unexpected).toEqual([
      'android.permission.CAMERA',
      'android.permission.READ_EXTERNAL_STORAGE',
    ]);
  });

  it('names an allowed permission the app lost, as it cannot reach the server without it', () => {
    const asked = allowedPermissions.filter((name) => name !== 'android.permission.INTERNET');

    expect(unwantedPermissions(dump(asked)).missing).toEqual(['android.permission.INTERNET']);
  });

  it('lets the release go on when the list is right', () => {
    const run = runCheck(dump(allowedPermissions));

    expect(run.status).toBe(0);
  });

  it('stops the release and says why when the list is wrong', () => {
    const run = runCheck(dump([...allowedPermissions, 'android.permission.SYSTEM_ALERT_WINDOW']));

    expect(run.status).toBe(1);
    expect(run.stdout).toContain('::error::');
    expect(run.stdout).toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });

  it('stops the release when it reads nothing', () => {
    expect(runCheck('').status).toBe(1);
  });
});
