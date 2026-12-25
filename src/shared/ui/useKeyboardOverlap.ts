import { type ComponentRef, type RefObject, useEffect, useState } from 'react';
import { Dimensions, Keyboard, type KeyboardEvent, Platform, View } from 'react-native';

/** Where the bottom of a view is on the screen, or the bottom of the screen where it cannot be told. */
type Shown = ComponentRef<typeof View> | null;

function bottomOf(view: Shown): Promise<number> {
  const screenBottom = Dimensions.get('window').height;
  if (typeof view?.measureInWindow !== 'function') return Promise.resolve(screenBottom);
  return new Promise((done) =>
    view.measureInWindow((_x: number, y: number, _w: number, height: number) => done(y + height)),
  );
}

/**
 * How much of a view the keyboard covers, on an iPhone, where nothing makes room for it by itself.
 * The view's own bottom must stay put as it grows, as a bar at the bottom of the screen does.
 */
export function useKeyboardOverlap(ref: RefObject<Shown>) {
  const [overlap, setOverlap] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (event: KeyboardEvent) => {
      void bottomOf(ref.current).then((bottom) =>
        setOverlap(Math.max(0, bottom - event.endCoordinates.screenY)),
      );
    });
    const hide = Keyboard.addListener('keyboardWillHide', () => setOverlap(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [ref]);
  return overlap;
}
