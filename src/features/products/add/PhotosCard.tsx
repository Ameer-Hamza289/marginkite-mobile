import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { useOneAtATime } from '@/shared/api';
import { openPhoneSettings } from '@/shared/links';
import { iconSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';
import { Button, ButtonRow, Card, ErrorText, Icon, Text } from '@/shared/ui';

import { CameraRefused, type Chosen, choosePhotos, takePhoto } from './choosePhotos';
import { MOST_PHOTOS, type Photo } from './fields';

const SIZE = 96;

type PictureProps = { photo: Photo; index: number; disabled: boolean; onRemove: () => void };

function Picture({ photo, index, disabled, onRemove }: PictureProps) {
  const colors = useColors();
  return (
    <View>
      <Image
        source={{ uri: photo.uri }}
        accessible
        accessibilityLabel={`Photo ${index + 1}`}
        style={[styles.picture, { backgroundColor: colors.background }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove photo ${index + 1}`}
        disabled={disabled}
        onPress={onRemove}
        style={styles.remove}
      >
        <View style={[styles.cross, { backgroundColor: colors.surface }]}>
          <Icon name="close" size={iconSize.sm} color={colors.text} />
        </View>
      </Pressable>
    </View>
  );
}

/** Choosing photos and making them small, which takes a while in which more can be typed. */
export function useChoosing(onAdd: (photos: Photo[]) => void) {
  const [isCamera, setCamera] = useState(false);
  const { run, isPending, error, data } = useOneAtATime((pick: () => Promise<Chosen>) => pick());
  const start = (fromCamera: boolean, pick: () => Promise<Chosen>) => {
    setCamera(fromCamera);
    run(pick, ({ photos }) => onAdd(photos));
  };
  return {
    choose: (most: number) => start(false, () => choosePhotos(most)),
    take: () => start(true, takePhoto),
    isChoosing: isPending && !isCamera,
    isTaking: isPending && isCamera,
    isPending,
    error,
    unusable: data?.unusable ?? 0,
  };
}
type Choosing = ReturnType<typeof useChoosing>;

function problemOf({ error, unusable }: Choosing) {
  if (error instanceof CameraRefused) return error.message;
  if (error) return 'Could not open your photos. Try again.';
  if (!unusable) return undefined;
  return unusable === 1
    ? 'One photo could not be used. Try another one.'
    : `${unusable} photos could not be used. Try others.`;
}

type Props = {
  photos: Photo[];
  choosing: Choosing;
  /** They are too large together. */
  problem?: string;
  disabled: boolean;
  onRemove: (photo: Photo) => void;
};

export function PhotosCard({ photos, choosing, problem, disabled, onRemove }: Props) {
  const left = MOST_PHOTOS - photos.length;
  const isOff = disabled || left <= 0 || choosing.isPending;
  const isRefusedForGood =
    choosing.error instanceof CameraRefused && choosing.error.isForGood && !choosing.isPending;

  return (
    <Card title="Photos" icon="images-outline">
      {photos.length ? (
        <View style={styles.pictures}>
          {photos.map((photo, index) => (
            <Picture
              key={photo.uri}
              photo={photo}
              index={index}
              disabled={disabled}
              onRemove={() => onRemove(photo)}
            />
          ))}
        </View>
      ) : null}
      <ButtonRow>
        <Button
          label="Choose photos"
          variant="secondary"
          loading={choosing.isChoosing}
          disabled={isOff}
          onPress={() => choosing.choose(left)}
        />
        <Button
          label="Take a photo"
          variant="secondary"
          loading={choosing.isTaking}
          disabled={isOff}
          onPress={choosing.take}
        />
      </ButtonRow>
      <ErrorText message={problem ?? problemOf(choosing)} />
      {isRefusedForGood ? (
        <Button label="Open phone settings" variant="quiet" onPress={openPhoneSettings} />
      ) : null}
      <Text size="label" color="textMuted">
        {left > 0
          ? `Up to ${MOST_PHOTOS}. The first one is shown in your store’s lists.`
          : `These are ${MOST_PHOTOS}, the most you can add here.`}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  pictures: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  picture: { width: SIZE, height: SIZE, borderRadius: radius.md },
  remove: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: touchTarget,
    height: touchTarget,
    alignItems: 'flex-end',
    padding: spacing.xs,
  },
  cross: { borderRadius: radius.round, padding: spacing.xs },
});
