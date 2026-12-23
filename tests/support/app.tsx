import { renderRouter } from 'expo-router/testing-library';

import { queryDefaults } from '@/shared/api';

export { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';

/** Starts the whole app at a path, with read retries that do not wait. */
export function openApp(initialUrl = '/') {
  jest.replaceProperty(queryDefaults, 'retryDelay', 0);
  return renderRouter('./src/app', { initialUrl });
}
