import { Text } from 'react-native';

type Props = { value: Date; maximumDate?: Date; onValueChange: (event: object, day: Date) => void };

/** Stands in for the phone's own calendar: says how far it goes, and picks the 5th of its month. */
export function DateTimePicker({ value, maximumDate, onValueChange }: Props) {
  const fifth = new Date(value.getFullYear(), value.getMonth(), 5);
  return (
    <Text testID="calendar" onPress={() => onValueChange({}, fifth)}>
      {maximumDate ? `until ${maximumDate.getDate()}` : 'any day'}
    </Text>
  );
}
