import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const PORT = 4480;
export const BASE = `http://127.0.0.1:${PORT}`;

export type Event =
  'failDelivery' | 'forgetParcel' | 'payInPart' | 'failToFulfill' | 'postexDown' | 'postexUp';

/** The recording is public and starts with an empty store, so real keys and databases are kept out. */
function databaseFor(folder: string): string {
  const database = process.env.DATABASE_URL ?? '';
  if (!existsSync(join(folder, 'server.js'))) throw new Error(`No server in "${folder}"`);
  if (existsSync(join(folder, '.env'))) {
    throw new Error('This server has a .env, which can hold real keys. Use a clean copy.');
  }
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(database)) {
    throw new Error('Set DATABASE_URL to an empty database on this computer.');
  }
  return database;
}

async function answers(): Promise<boolean> {
  return fetch(`${BASE}/login`).then(
    () => true,
    () => false,
  );
}

/** Starts the server in `folder`. `tell` makes something happen at Shopify or PostEx. */
export async function startServer(folder: string) {
  const env = {
    NODE_ENV: 'test' as const,
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    DATABASE_URL: databaseFor(folder),
    MARGINKITE_SERVER: folder,
    PORT: String(PORT),
    HOST: '127.0.0.1',
    APP_URL: BASE,
    MASTER_KEY: randomBytes(32).toString('base64'),
    DISABLE_SERVICE: '1',
  };
  const network = join(import.meta.dirname, 'fakeNetwork.cjs');
  const child = spawn(process.execPath, ['--require', network, 'server.js'], {
    cwd: folder,
    env,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  const stop = () => child.kill();

  for (let tries = 0; !(await answers()); tries += 1) {
    if (tries === 60 || child.exitCode !== null) {
      stop();
      throw new Error('The server did not start');
    }
    await new Promise((wait) => setTimeout(wait, 500));
  }
  const tell = async (event: Event) => {
    child.send(event);
    await once(child, 'message');
  };
  return { stop, tell };
}
