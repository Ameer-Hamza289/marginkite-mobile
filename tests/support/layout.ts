import { screen } from './app';

type Element = { type: unknown; parent: Element | null };

/** Whether a button stays in place below what scrolls, under the thumb, rather than at the end of the page. */
export async function staysBelowTheScroll(name: string) {
  let element: Element | null = await screen.findByRole('button', { name });
  while (element) {
    if (element.type === 'RCTScrollView') return false;
    element = element.parent;
  }
  return true;
}
