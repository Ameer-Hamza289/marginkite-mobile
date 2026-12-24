/** The files the app keeps on the phone, by address; native code does the real thing. */
export const savedFiles = new Map<string, Uint8Array>();
const folders = new Set<string>();

const addressOf = (parts: (string | { uri: string })[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');

class Directory {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = addressOf(parts);
  }

  get exists() {
    return folders.has(this.uri);
  }

  create() {
    folders.add(this.uri);
  }

  delete() {
    folders.delete(this.uri);
    for (const address of savedFiles.keys()) {
      if (address.startsWith(`${this.uri}/`)) savedFiles.delete(address);
    }
  }
}

class File {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = addressOf(parts);
  }

  get exists() {
    return savedFiles.has(this.uri);
  }

  create() {
    const folder = this.uri.slice(0, this.uri.lastIndexOf('/'));
    if (!folders.has(folder)) throw new Error(`There is no folder ${folder}`);
    savedFiles.set(this.uri, new Uint8Array());
  }

  async write(content: Uint8Array) {
    // Later, as on a phone: a caller that does not wait finds the file empty.
    await Promise.resolve();
    savedFiles.set(this.uri, content);
  }

  delete() {
    savedFiles.delete(this.uri);
  }
}

export const fileSystemMock = { Directory, File, Paths: { cache: { uri: 'file://cache' } } };
