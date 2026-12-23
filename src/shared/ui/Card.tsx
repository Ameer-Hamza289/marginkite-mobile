import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, InkProvider, radius, spacing, useColors } from '@/shared/theme';

import { CardTitle } from './CardTitle';
import { Icon, type IconName } from './Icon';

/** `danger` needs a person to look; `success` is good news; `ink` is what the screen is about. */
export type CardTone = 'danger' | 'success' | 'ink';

type Props = { title?: string; tone?: CardTone; icon?: IconName; children: ReactNode };

function useLook(tone: CardTone | undefined, icon: IconName | undefined) {
  const colors = useColors();
  if (tone === 'danger') {
    return { fill: colors.dangerSoft, accent: colors.danger, icon: icon ?? 'alert-circle' };
  }
  if (tone === 'success') {
    return { fill: colors.brandSoft, accent: colors.brand, icon: icon ?? 'checkmark-circle' };
  }
  if (tone === 'ink') return { fill: colors.background, accent: colors.textMuted, icon };
  return { fill: colors.surface, accent: colors.textMuted, icon, border: colors.border };
}

function CardBody({ title, tone, icon, children }: Props) {
  const look = useLook(tone, icon);

  return (
    <View
      style={[styles.card, { backgroundColor: look.fill, borderColor: look.border ?? look.fill }]}
    >
      {title ? (
        <View style={styles.top}>
          {look.icon ? <Icon name={look.icon} size={iconSize.sm} color={look.accent} /> : null}
          <CardTitle>{title}</CardTitle>
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Card(props: Props) {
  if (props.tone !== 'ink') return <CardBody {...props} />;
  return (
    <InkProvider value>
      <CardBody {...props} />
    </InkProvider>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
