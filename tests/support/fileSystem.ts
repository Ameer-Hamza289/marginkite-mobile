/** The files the app keeps on the phone, by address; native code does the real thing. */
export const savedFiles = new Map<string, Uint8Array>();

const addressOf = (parts: (string | { uri: string })[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');

class Directory {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = addressOf(parts);
  }

  get exists() {
    return [...savedFiles.keys()].some((address) => address.startsWith(`${this.uri}/`));
  }

  create() {}

  delete() {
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

  create() {
    savedFiles.set(this.uri, new Uint8Array());
  }

  async write(content: Uint8Array) {
    savedFiles.set(this.uri, content);
  }
}

export const fileSystemMock = { Directory, File, Paths: { cache: { uri: 'file://cache' } } };
