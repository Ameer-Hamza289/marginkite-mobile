import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { type ReactNode, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';

import { fullDay } from '@/shared/format';
import { controlHeight, iconSize, radius, spacing, useColors } from '@/shared/theme';

import { Button } from './Button';
import { ErrorText } from './ErrorText';
import { Icon } from './Icon';
import { Text } from './Text';
import { usePressFeedback } from './usePressFeedback';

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
  /** For a day that may stay empty: what the button that empties it again says. */
  clearLabel?: string;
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

const isInline = Platform.OS === 'ios';

type PickerProps = Pick<Props, 'first' | 'last' | 'onChange'> & {
  day: string;
  onClose: () => void;
};

function Picker({ day, first, last, onChange, onClose }: PickerProps) {
  const { brand } = useColors();
  const pick = (moment: Date) => {
    // The iPhone's calendar also reports each month it is turned to, so there it stays until "Done".
    if (!isInline) onClose();
    onChange(toDay(moment));
  };
  return (
    <>
      <DateTimePicker
        value={toMoment(day)}
        mode="date"
        display={isInline ? 'inline' : 'default'}
        minimumDate={first ? toMoment(first) : undefined}
        maximumDate={last ? toMoment(last) : undefined}
        accentColor={brand}
        onValueChange={(_event, moment) => pick(moment)}
        onDismiss={onClose}
      />
      {isInline ? <Button label="Done" variant="secondary" onPress={onClose} /> : null}
    </>
  );
}

type BoxProps = {
  label: string;
  isOpen: boolean;
  hasError: boolean;
  onPress: () => void;
  testID?: string;
  children: ReactNode;
};

/** Looks like a text field, and opens the calendar. */
function Box({ label, isOpen, hasError, onPress, testID, children }: BoxProps) {
  const colors = useColors();
  const { android_ripple, pressedStyle } = usePressFeedback();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.box,
        {
          backgroundColor: colors.surface,
          borderColor: hasError ? colors.danger : colors.inputBorder,
        },
        pressedStyle(pressed),
      ]}
    >
      {children}
      <Icon name="calendar-outline" size={iconSize.sm} color={colors.textMuted} />
    </Pressable>
  );
}

type CalendarProps = Pick<Props, 'value' | 'clearLabel' | 'onChange'> & { day: string };

/** Opening and closing the calendar, and what that does to the day. */
function useCalendar({ value, day, clearLabel, onChange }: CalendarProps) {
  const [isOpen, setIsOpen] = useState(false);
  // A day that may stay empty, filled in only by opening the calendar: closing it without a pick empties it again.
  const [isOnlyOpened, setIsOnlyOpened] = useState(false);

  const open = () => {
    // This calendar shows a day as chosen from the start, and does not report a press on that one.
    if (isInline && !value) {
      onChange(day);
      setIsOnlyOpened(Boolean(clearLabel));
    }
    setIsOpen(true);
  };
  const close = () => {
    if (isOnlyOpened) onChange('');
    setIsOnlyOpened(false);
    setIsOpen(false);
  };
  const pick = (picked: string) => {
    setIsOnlyOpened(false);
    onChange(picked);
  };
  const toggle = () => {
    Keyboard.dismiss();
    if (isOpen) close();
    else open();
  };
  return { isOpen, toggle, close, pick };
}

/** Picks a calendar day with the phone's own picker: a dialog on Android, below the field on an iPhone. */
export function DateField({ label, value, onChange, placeholder = 'Pick a day', ...rest }: Props) {
  const { first, last, error, clearLabel, testID } = rest;
  const shown = value ? fullDay(value) : placeholder;
  const day = value || first || last || toDay(new Date());
  const { isOpen, toggle, close, pick } = useCalendar({ value, day, clearLabel, onChange });

  return (
    <View style={styles.field}>
      <Text size="label" strong>
        {label}
      </Text>
      <Box
        label={`${label}: ${shown}`}
        isOpen={isOpen}
        hasError={Boolean(error)}
        onPress={toggle}
        testID={testID}
      >
        <Text color={value ? 'text' : 'textMuted'} style={styles.day}>
          {shown}
        </Text>
      </Box>
      {isOpen ? (
        <Picker day={day} first={first} last={last} onChange={pick} onClose={close} />
      ) : null}
      {value && clearLabel ? (
        <Button label={clearLabel} variant="quiet" onPress={() => onChange('')} />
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
    // Keeps Android's ripple within the rounded box.
    overflow: 'hidden',
  },
  day: { flex: 1 },
});
