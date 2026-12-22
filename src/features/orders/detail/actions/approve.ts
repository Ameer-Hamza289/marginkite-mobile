import { Alert } from 'react-native';

export type Question = {
  title: string;
  text: string;
  yes: string;
  /** The way out; "Cancel" unless that could be taken for the change itself. */
  no?: string;
  /** Shown as dangerous, where the phone does that. */
  destructive?: boolean;
};

/** Asks before a change. Closing the question in any other way counts as no. */
export function approve({ title, text, yes, no, destructive }: Question): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      text,
      [
        { text: no ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: yes, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { onDismiss: () => resolve(false) },
    );
  });
}
