import { createContext, useContext } from 'react';

/**
 * How far the person's text size may grow inside a part, such as a bar fixed to the bottom of the
 * screen: there, full size would let the bar cover the page it serves. Undefined lets it grow freely.
 */
export const TextScaleCap = createContext<number | undefined>(undefined);

export const useTextScaleCap = () => useContext(TextScaleCap);

/** A bar at the bottom keeps its words this large at most, so that it stays well under half the screen. */
export const LARGEST_IN_BAR = 1.4;
