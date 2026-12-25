import { useState } from 'react';

import { type Page, StoreScroll, useStoreChange } from '@/features/business';
import { isSameTimezone } from '@/shared/format';
import { BottomBar, Button, Card, ErrorText, questions, Text, TextField } from '@/shared/ui';

import { AdminPage } from './AdminPage';
import { saveStore, STORE_SETTINGS, type StoreFields, type StoreSettings } from './api';
import { changesLocale, changesOf, localeEffect, type Problems, problemsOf } from './fields';

const timezoneOfPhone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

type CardProps = {
  fields: StoreFields;
  problems: Problems;
  onChange: (part: Partial<StoreFields>) => void;
};

function NameCard({ fields, problems, onChange }: CardProps) {
  return (
    <Card title="Name" icon="storefront-outline">
      <TextField
        testID="store-name"
        label="Store name"
        value={fields.name}
        error={problems.name}
        maxLength={80}
        onChangeText={(name) => onChange({ name })}
        onClear={() => onChange({ name: '' })}
        clearLabel="Clear the name"
      />
    </Card>
  );
}

function LocaleCard({ fields, problems, onChange }: CardProps) {
  const here = timezoneOfPhone();
  return (
    <Card title="Currency and time zone" icon="globe-outline">
      <Text size="label" color="textMuted">
        Shopify fills these in when it is connected. Change them only if they are wrong: amounts are
        not converted, and days start and end by this time zone.
      </Text>
      <TextField
        testID="store-currency"
        label="Currency"
        placeholder="Such as PKR"
        value={fields.currency}
        error={problems.currency}
        maxLength={3}
        autoCapitalize="characters"
        autoCorrect={false}
        onChangeText={(currency) => onChange({ currency })}
      />
      <TextField
        testID="store-timezone"
        label="Time zone"
        placeholder="Such as Asia/Karachi"
        value={fields.timezone}
        error={problems.timezone}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(timezone) => onChange({ timezone })}
      />
      {here && !isSameTimezone(here, fields.timezone) ? (
        <Button
          label={`Use this phone's: ${here}`}
          variant="quiet"
          onPress={() => onChange({ timezone: here })}
        />
      ) : null}
    </Card>
  );
}

const askAboutLocale = (saved: StoreFields, changes: Partial<StoreFields>) =>
  questions.ask({
    title: 'Change this for the whole store?',
    text: localeEffect(saved, changes),
    yes: 'Change',
    no: 'Keep it',
  });

const incomplete = (problems: Problems) =>
  Object.keys(problems).length ? 'Not saved yet. Correct what is marked.' : undefined;

function StoreForm({ page }: { page: Page<StoreSettings> }) {
  const { id, name, currency, timezone, localeSet } = page.data.store;
  const saved = { name, currency, timezone };
  // Only what was typed. The rest goes on following the server.
  const [typed, setTyped] = useState<Partial<StoreFields>>({});
  const [problems, setProblems] = useState<Problems>({});
  const fields = { ...saved, ...typed };
  const changes = changesOf(fields, { ...saved, localeSet });
  const isFilledIn = Object.keys(changes).length > 0;
  const saving = useStoreChange({
    storeId: id,
    change: saveStore,
    stale: [STORE_SETTINGS],
    renewsStore: true,
    next: '/settings',
    isFilledIn,
  });

  const save = async () => {
    const found = problemsOf(fields);
    setProblems(found);
    if (Object.keys(found).length) return;
    if (!changesLocale(changes) || (await askAboutLocale(saved, changes))) saving.run(changes);
  };
  const card = {
    fields,
    problems,
    onChange: (part: Partial<StoreFields>) => {
      setTyped({ ...typed, ...part });
      setProblems({});
    },
  };
  const bar = (
    <BottomBar>
      <ErrorText message={incomplete(problems) ?? saving.problem} />
      <Button
        label="Save"
        loading={saving.isPending}
        disabled={!isFilledIn || page.isOutdated || page.isReading}
        onPress={() => void save()}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <NameCard {...card} />
      <LocaleCard {...card} />
    </StoreScroll>
  );
}

export function EditStoreScreen() {
  return <AdminPage title="Edit store">{(page) => <StoreForm page={page} />}</AdminPage>;
}
