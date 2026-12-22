import { Alert } from 'react-native';

export type Question = { title: string; text: string; yes: string };

/** Asks before a change. Closing the question in any other way counts as no. */
export function approve({ title, text, yes }: Question): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      text,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: yes, onPress: () => resolve(true) },
      ],
      { onDismiss: () => resolve(false) },
    );
  });
}
