import type { ComponentProps, ReactNode } from 'react';

import { Card, Text } from '@/shared/ui';

export function Section(props: ComponentProps<typeof Card> & { title: string }) {
  return <Card {...props} />;
}

const looks = {
  muted: { size: 'label', color: 'textMuted' },
  warning: { size: 'label', color: 'danger' },
} as const;

/** A line of body text; `muted` for detail, `warning` for what needs a look. */
export function Line({ children, tone }: { children: ReactNode; tone?: keyof typeof looks }) {
  return <Text {...(tone && looks[tone])}>{children}</Text>;
}
