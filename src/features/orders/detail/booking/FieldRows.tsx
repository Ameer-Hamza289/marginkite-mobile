import type { ComponentProps } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { TextField } from '@/shared/ui';

import { Line, Section } from '../Section';

/** The fields from top to bottom; two short ones share a line. */
export type FieldLines<Name extends string> = {
  name: Name;
  label: string;
  input?: Partial<ComponentProps<typeof TextField>>;
}[][];

type Props<Name extends string> = {
  lines: FieldLines<Name>;
  fields: Record<Name, string>;
  problems: Partial<Record<Name, string>>;
  /** Said under a field, such as what a code that was typed stands for. */
  notes?: Partial<Record<Name, string>>;
  onChange: (name: Name, value: string) => void;
};

/** The details of a parcel, open for correction. */
export function FieldRows<Name extends string>(props: Props<Name>) {
  const { lines, fields, problems, notes, onChange } = props;
  const { fontScale } = useWindowDimensions();
  return (
    <Section title="Parcel" icon="cube-outline">
      <Line tone="muted">
        Changes here are for this parcel only. To correct the order itself, use Change address.
      </Line>
      {lines.map((inputs) => (
        <View key={inputs[0]?.name} style={styles.line}>
          {inputs.map(({ name, label, input }) => (
            <View key={name} style={[styles.cell, { flexBasis: 120 * fontScale }]}>
              <TextField
                {...input}
                testID={`parcel-${name}`}
                label={label}
                value={fields[name]}
                onChangeText={(value) => onChange(name, value)}
                error={problems[name]}
              />
              {notes?.[name] && !problems[name] ? <Line tone="muted">{notes[name]}</Line> : null}
            </View>
          ))}
        </View>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  // Wraps at a large font size.
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { flexGrow: 1, flexShrink: 1, gap: spacing.xs },
});
