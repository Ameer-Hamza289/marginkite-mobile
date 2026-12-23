import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { iconSize, radius, useColors } from '@/shared/theme';

import { Icon } from './Icon';

/** A product's photo, or a plain bag while there is none. The product is named beside it. */
export function ProductPicture({ url }: { url?: string | null }) {
  const colors = useColors();
  const [failedUrl, setFailedUrl] = useState<string>();
  // The address comes from the server; only a web picture may be loaded.
  const shown = url?.startsWith('https://') && url !== failedUrl ? url : undefined;

  return (
    <View style={[styles.frame, { backgroundColor: colors.background }]}>
      {shown ? (
        <Image
          source={{ uri: shown }}
          accessible={false}
          onError={() => setFailedUrl(shown)}
          style={styles.picture}
          testID="product-picture"
        />
      ) : (
        <Icon name="bag-handle-outline" size={iconSize.md} color={colors.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  picture: { width: '100%', height: '100%' },
});
