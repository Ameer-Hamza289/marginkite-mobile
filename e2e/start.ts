import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

import { createFakeServer } from './fakeServer.ts';

const PORT = 4010;
const answer = createFakeServer();

async function bodyOf(request: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  const text = Buffer.concat(parts).toString();
  return text ? JSON.parse(text) : undefined;
}

async function respond(request: IncomingMessage, response: ServerResponse) {
  const { pathname, searchParams } = new URL(request.url ?? '/', `http://localhost:${PORT}`);
  const { status, body } = answer({
    method: request.method ?? 'GET',
    path: pathname,
    query: searchParams,
    token: request.headers.authorization?.replace('Bearer ', ''),
    marked: request.headers['x-tj'] === '1',
    body: await bodyOf(request),
  });
  // What the app asked is the first thing to look at when a device test fails.
  console.log(new Date().toISOString(), request.method, request.url, status);
  if (body instanceof Uint8Array) {
    response.writeHead(status, { 'Content-Type': 'application/pdf' }).end(body);
    return;
  }
  response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
}

createServer((request, response) => {
  respond(request, response).catch((error: unknown) => {
    console.error(request.method, request.url, error);
    response.writeHead(500).end();
  });
}).listen(PORT, '127.0.0.1', () => console.log(`The fake server listens on ${PORT}`));
