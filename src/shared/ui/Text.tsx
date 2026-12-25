import type { ComponentProps } from 'react';
import { StyleSheet, Text as PlainText } from 'react-native';

import { type Colors, fontFamily, fontSize, lineHeight, useColors } from '@/shared/theme';

import { useTextScaleCap } from './textScale';

type Props = ComponentProps<typeof PlainText> & {
  size?: keyof typeof fontSize;
  color?: keyof Colors;
  /** Makes small text stand out. Headings and larger always do. */
  strong?: boolean;
};

/** All words of the app, in its own typeface. Digits are equally wide, so that amounts line up. */
export function Text({ size = 'body', color = 'text', strong, style, ...props }: Props) {
  const colors = useColors();
  const cap = useTextScaleCap();
  return (
    <PlainText
      maxFontSizeMultiplier={cap}
      {...props}
      style={[
        styles.text,
        { fontSize: fontSize[size], lineHeight: lineHeight[size], color: colors[color] },
        strong && styles.strong,
        size === 'heading' && styles.heading,
        (size === 'title' || size === 'display') && styles.large,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  // Android's extra space is mostly above the letters, which moves them off the middle.
  text: {
    fontFamily,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  strong: { fontWeight: '700' },
  heading: { fontWeight: '700', letterSpacing: -0.3 },
  large: { fontWeight: '800', letterSpacing: -0.8 },
});
