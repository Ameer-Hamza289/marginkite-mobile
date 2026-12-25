import type { ComponentProps } from 'react';

import { SwitchRow, TextField } from '@/shared/ui';

import type { SwitchName, TextName } from './fields';
import type { Form } from './useSettingsForm';

type ToggleProps = { form: Form; name: SwitchName; label: string; details?: string };

export const Toggle = ({ form: { fields, onChange }, name, ...words }: ToggleProps) => (
  <SwitchRow
    {...words}
    testID={`setting-${name}`}
    value={fields[name]}
    onChange={(value) => onChange({ [name]: value })}
  />
);

type TypedProps = Pick<
  ComponentProps<typeof TextField>,
  'label' | 'placeholder' | 'keyboardType' | 'autoCapitalize' | 'autoComplete' | 'maxLength'
> & { form: Form; name: TextName };

export const Typed = ({ form: { fields, problems, onChange }, name, ...field }: TypedProps) => (
  <TextField
    {...field}
    testID={`setting-${name}`}
    value={fields[name]}
    error={problems[name]}
    onChangeText={(value) => onChange({ [name]: value })}
  />
);
