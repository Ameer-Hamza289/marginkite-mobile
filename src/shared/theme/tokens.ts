export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 10, md: 14, lg: 20, round: 999 } as const;

/** The smallest area a finger can reliably hit. */
export const touchTarget = 44;

/** Fields and main buttons, which are used most. */
export const controlHeight = 52;

export const iconSize = { sm: 18, md: 24 } as const;

/** The typeface of the web dashboard. The name is the one inside the font files. */
export const fontFamily = 'Plus Jakarta Sans';

export const fontSize = {
  caption: 12,
  label: 14,
  body: 16,
  heading: 20,
  title: 28,
  display: 36,
} as const;

/**
 * Larger sizes leave this to the typeface: Android enlarges a fixed line less than its letters, which
 * cuts them off.
 */
export const lineHeight: Partial<Record<keyof typeof fontSize, number>> = {
  caption: 16,
  label: 20,
  body: 24,
};
