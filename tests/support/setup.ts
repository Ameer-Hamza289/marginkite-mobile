import { brokenOperations, savedItems } from './secureStore';
import { server } from './server';

jest.mock('expo-secure-store', () => jest.requireActual('./secureStore').secureStoreMock);

// A request no test described is a mistake, not something to let through to a real server.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  savedItems.clear();
  brokenOperations.clear();
});
afterAll(() => server.close());
