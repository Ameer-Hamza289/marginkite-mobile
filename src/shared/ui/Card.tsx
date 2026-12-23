import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { CardTitle } from './CardTitle';

/** `danger` needs a person to look; `success` is good news. */
export type CardTone = 'danger' | 'success';

type Props = { title?: string; tone?: CardTone; children: ReactNode };

export function Card({ title, tone, children }: Props) {
  const colors = useColors();
  const looks = {
    danger: { fill: colors.dangerSoft, accent: colors.danger, icon: 'alert-circle' },
    success: { fill: colors.brandSoft, accent: colors.brand, icon: 'checkmark-circle' },
  } as const;
  const look = tone && looks[tone];
  const fill = look?.fill ?? colors.surface;

  return (
    <View
      style={[styles.card, { backgroundColor: fill, borderColor: look?.fill ?? colors.border }]}
    >
      {title ? (
        <View style={styles.top}>
          {look ? <Icon name={look.icon} size={iconSize.sm} color={look.accent} /> : null}
          <CardTitle>{title}</CardTitle>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
