import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';

import { fullDay } from '@/shared/format';
import { controlHeight, iconSize, radius, spacing, useColors } from '@/shared/theme';

import { ErrorText } from './ErrorText';
import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  label: string;
  /** A calendar day (YYYY-MM-DD), or empty while none is picked. */
  value: string;
  onChange: (day: string) => void;
  /** What an empty field says. */
  placeholder?: string;
  first?: string;
  last?: string;
  error?: string;
  testID?: string;
};

const twoDigits = (part: number) => String(part).padStart(2, '0');

/** The picker works with moments. Noon on the phone's own clock is on the same day whatever it does with them. */
function toMoment(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}
const toDay = (moment: Date) =>
  [moment.getFullYear(), twoDigits(moment.getMonth() + 1), twoDigits(moment.getDate())].join('-');

type PickerProps = Pick<Props, 'value' | 'first' | 'last'> & {
  onPick: (day: string) => void;
  onClose: () => void;
};

function Picker({ value, first, last, onPick, onClose }: PickerProps) {
  const { brand } = useColors();
  return (
    <DateTimePicker
      value={toMoment(value || last || first || toDay(new Date()))}
      mode="date"
      display={Platform.OS === 'ios' ? 'inline' : 'default'}
      minimumDate={first ? toMoment(first) : undefined}
      maximumDate={last ? toMoment(last) : undefined}
      accentColor={brand}
      onValueChange={(_event, moment) => onPick(toDay(moment))}
      onDismiss={onClose}
    />
  );
}

/** Picks a calendar day with the phone's own picker: a dialog on Android, below the field on an iPhone. */
export function DateField({ label, value, onChange, placeholder = 'Pick a day', ...rest }: Props) {
  const { first, last, error, testID } = rest;
  const colors = useColors();
  const [isOpen, setIsOpen] = useState(false);
  const shown = value ? fullDay(value) : placeholder;

  const toggle = () => {
    Keyboard.dismiss();
    setIsOpen(!isOpen);
  };
  const pick = (day: string) => {
    setIsOpen(false);
    onChange(day);
  };
  return (
    <View style={styles.field}>
      <Text size="label" strong>
        {label}
      </Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={toggle}
        style={[
          styles.box,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.inputBorder,
          },
        ]}
      >
        <Text color={value ? 'text' : 'textMuted'} style={styles.day}>
          {shown}
        </Text>
        <Icon name="calendar-outline" size={iconSize.sm} color={colors.textMuted} />
      </Pressable>
      {isOpen ? (
        <Picker
          value={value}
          first={first}
          last={last}
          onPick={pick}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
      <ErrorText message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: controlHeight,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  day: { flex: 1 },
});
