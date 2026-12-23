import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

/**
 * Ends its content where the keyboard starts, so that a field can be scrolled into sight. Only Android
 * needs it: on an iPhone the scrolling page does this itself. It must start at the top of the screen,
 * as it takes its own place for the place on the screen.
 */
export function KeyboardSpace({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS === 'android'}
      style={styles.fill}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
