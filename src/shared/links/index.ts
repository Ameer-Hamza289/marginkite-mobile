import { Alert, Linking } from 'react-native';

/** Hands a link to the phone, and says so if no app can take it. Resolves with whether one did. */
export async function openLink(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert('Could not open', 'No app on this phone can open that.');
    return false;
  }
}

/** Where the person can allow what they refused before. */
export const openPhoneSettings = () => void Linking.openSettings().catch(() => undefined);
