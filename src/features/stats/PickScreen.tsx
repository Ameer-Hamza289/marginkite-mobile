import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { StoreGate } from '@/features/auth';
import { dayIn } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Button, Card, DateField, ErrorText, Screen } from '@/shared/ui';

import type { Period } from './api';
import { addDays, pathOfPicked, problemWith } from './periods';

type FieldsProps = {
  title: string;
  period: Period;
  today: string;
  problem?: string;
  onChange: (period: Period) => void;
};

function PeriodFields({ title, period, today, problem, onChange }: FieldsProps) {
  return (
    <Card title={title} icon="calendar-outline">
      <DateField
        label="From"
        value={period.from}
        last={today}
        onChange={(from) => onChange({ ...period, from })}
      />
      <DateField
        label="To"
        value={period.to}
        last={today}
        onChange={(to) => onChange({ ...period, to })}
      />
      <ErrorText message={problem} />
    </Card>
  );
}

function PickPeriods({ today }: { today: string }) {
  const router = useRouter();
  // The last seven days and the seven before them.
  const [now, setNow] = useState({ from: addDays(today, -6), to: today });
  const [before, setBefore] = useState({ from: addDays(today, -13), to: addDays(today, -7) });
  const [isTried, setIsTried] = useState(false);
  const problems = [now, before].map((period) => problemWith(period, today));

  const compare = () => {
    setIsTried(true);
    if (problems.some(Boolean)) return;
    const params = { period: pathOfPicked(now, before) };
    router.push({ pathname: '/stats/[period]', params });
  };
  const shared = { today };
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <PeriodFields
        {...shared}
        title="These days"
        period={now}
        onChange={setNow}
        problem={isTried ? problems[0] : undefined}
      />
      <PeriodFields
        {...shared}
        title="Compared with"
        period={before}
        onChange={setBefore}
        problem={isTried ? problems[1] : undefined}
      />
      <Button label="Compare" onPress={compare} />
    </ScrollView>
  );
}

/** Two periods of someone's own choice. */
export function PickScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stats'));
  return (
    <Screen title="Pick two periods" onBack={back}>
      <StoreGate>{(store) => <PickPeriods today={dayIn(store.timezone, new Date())} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
