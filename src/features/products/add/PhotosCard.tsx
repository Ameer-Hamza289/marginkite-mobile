import { Image, Pressable, StyleSheet, View } from 'react-native';

import { useOneAtATime } from '@/shared/api';
import { iconSize, radius, spacing, touchTarget, useColors } from '@/shared/theme';
import { Button, ButtonRow, Card, ErrorText, Icon, Text } from '@/shared/ui';

import { choosePhotos, PhotoProblem, takePhoto } from './choosePhotos';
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

type Props = {
  photos: Photo[];
  disabled: boolean;
  onAdd: (photos: Photo[]) => void;
  onRemove: (photo: Photo) => void;
};

const problemOf = (error: Error | null) => {
  if (!error) return undefined;
  return error instanceof PhotoProblem
    ? error.message
    : 'This photo could not be used. Try another one.';
};

export function PhotosCard({ photos, disabled, onAdd, onRemove }: Props) {
  const adding = useOneAtATime(async (pick: () => Promise<Photo[]>) => pick());
  const left = MOST_PHOTOS - photos.length;
  const isOff = disabled || left <= 0 || adding.isPending;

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
          loading={adding.isPending}
          disabled={isOff}
          onPress={() => adding.run(() => choosePhotos(left), onAdd)}
        />
        <Button
          label="Take a photo"
          variant="secondary"
          disabled={isOff}
          onPress={() => adding.run(takePhoto, onAdd)}
        />
      </ButtonRow>
      <ErrorText message={problemOf(adding.error)} />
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
