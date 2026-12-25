import { Platform, StyleSheet, Switch, View } from 'react-native';

import { spacing, touchTarget, useColors } from '@/shared/theme';

import { Text } from './Text';

type Props = {
  label: string;
  /** What it does, below the label. */
  details?: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
};

export function SwitchRow({ label, details, value, disabled, onChange, testID }: Props) {
  const colors = useColors();
  // Android would draw its own teal. On an iPhone the knob is white in every app.
  const androidThumb = value ? colors.onBrand : colors.inputBorder;

  return (
    <View style={styles.row}>
      {/* The switch itself carries the label, so it is not read twice. */}
      <View style={styles.label}>
        <Text accessible={false} importantForAccessibility="no">
          {label}
        </Text>
        {details ? (
          <Text size="label" color="textMuted" accessible={false} importantForAccessibility="no">
            {details}
          </Text>
        ) : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={details}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.brand }}
        thumbColor={Platform.OS === 'android' ? androidThumb : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  label: { flex: 1 },
});
