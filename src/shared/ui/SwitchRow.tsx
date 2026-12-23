import { Platform, StyleSheet, Switch, Text, View } from 'react-native';

import { fontSize, spacing, touchTarget, useColors } from '@/shared/theme';

type Props = { label: string; value: boolean; onChange: (value: boolean) => void };

export function SwitchRow({ label, value, onChange }: Props) {
  const colors = useColors();
  // Android would draw its own teal. On an iPhone the knob is white in every app.
  const androidThumb = value ? colors.onBrand : colors.inputBorder;

  return (
    <View style={styles.row}>
      {/* The switch itself carries the label, so it is not read twice. */}
      <Text
        accessible={false}
        importantForAccessibility="no"
        style={[styles.label, { color: colors.text }]}
      >
        {label}
      </Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.brand }}
        thumbColor={Platform.OS === 'android' ? androidThumb : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  label: { flex: 1, fontSize: fontSize.body },
});
