import { phoneNotifications } from './phoneNotifications';
import { brokenOperations, savedItems } from './secureStore';
import { savedFiles } from './fileSystem';
import { server } from './server';

jest.mock('expo-secure-store', () => jest.requireActual('./secureStore').secureStoreMock);
jest.mock('expo-file-system', () => jest.requireActual('./fileSystem').fileSystemMock);
jest.mock('expo-notifications', () => jest.requireActual('./phoneNotifications').notificationsMock);
jest.mock('expo-image-picker', () => jest.requireActual('./photos').pickerMock);
jest.mock('expo-image-manipulator', () => jest.requireActual('./photos').manipulatorMock);
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('@expo/ui/community/datetime-picker', () => jest.requireActual('./calendar'));
// The phone makes these ids in native code; Node has its own.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual('node:crypto').randomUUID(),
}));

// A request no test described is a mistake, not something to let through to a real server.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  phoneNotifications.reset();
  savedItems.clear();
  savedFiles.clear();
  brokenOperations.clear();
});
afterAll(() => server.close());
