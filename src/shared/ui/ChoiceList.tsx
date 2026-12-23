import { ActivityIndicator } from 'react-native';

import { iconSize, useColors } from '@/shared/theme';

import { Icon } from './Icon';
import { ListRow } from './ListRow';

type Props<Id extends string> = {
  choices: readonly { id: Id; name: string }[];
  chosen: string | undefined;
  onChoose: (id: Id) => void;
  /** The choice that is being made, while that takes time. */
  busy?: string;
  /** What screen readers say after the name of the chosen one, besides that it is selected. */
  chosenHint?: string;
};

/** A few options of which one is picked, all in sight. */
export function ChoiceList<Id extends string>(props: Props<Id>) {
  const { choices, chosen, onChoose, busy, chosenHint } = props;
  const colors = useColors();

  return choices.map(({ id, name }) => {
    const selected = id === chosen;
    const mark = selected ? 'checkmark-circle' : 'ellipse-outline';
    return (
      <ListRow
        key={id}
        label={name}
        accessibilityLabel={selected && chosenHint ? `${name}, ${chosenHint}` : name}
        accessibilityState={{ selected, busy: id === busy }}
        onPress={() => onChoose(id)}
        before={
          id === busy ? (
            <ActivityIndicator color={colors.brand} />
          ) : (
            <Icon
              name={mark}
              size={iconSize.md}
              color={selected ? colors.brand : colors.inputBorder}
            />
          )
        }
      />
    );
  });
}
