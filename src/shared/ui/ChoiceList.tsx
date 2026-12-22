import { Button } from './Button';

type Props<Id extends string> = {
  choices: readonly { id: Id; name: string }[];
  chosen: string | undefined;
  onChoose: (id: Id) => void;
};

/** A few options of which one is picked, all in sight. */
export function ChoiceList<Id extends string>({ choices, chosen, onChoose }: Props<Id>) {
  return choices.map(({ id, name }) => (
    <Button
      key={id}
      label={id === chosen ? `✓ ${name}` : name}
      accessibilityLabel={name}
      variant="secondary"
      selected={id === chosen}
      onPress={() => onChoose(id)}
    />
  ));
}
