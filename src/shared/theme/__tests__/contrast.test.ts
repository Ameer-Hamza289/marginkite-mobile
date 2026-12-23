import { type Colors, darkColors, inkColors, lightColors } from '@/shared/theme';

// WCAG relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const pairs: [keyof Colors, keyof Colors][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['onBrand', 'brand'],
  ['onDanger', 'danger'],
  ['danger', 'surface'],
  ['danger', 'background'],
  ['onWarning', 'warning'],
  ['brand', 'background'],
  ['brand', 'surface'],
  ['brand', 'brandSoft'],
  ['danger', 'dangerSoft'],
  ['brand', 'dangerSoft'],
  ['textMuted', 'border'],
  ['textMuted', 'brandSoft'],
  ['text', 'brandSoft'],
  ['text', 'dangerSoft'],
  ['textMuted', 'dangerSoft'],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
  ['ink', inkColors],
])('%s colours', (_scheme, colors) => {
  it.each(pairs)('%s is readable on %s', (foreground, background) => {
    expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  // WCAG 1.4.11: the outline is what shows where a field is.
  it.each(['surface', 'background', 'dangerSoft'] as const)(
    'an input outline is visible on %s',
    (behind) => {
      expect(contrast(colors.inputBorder, colors[behind])).toBeGreaterThanOrEqual(3);
    },
  );
});
