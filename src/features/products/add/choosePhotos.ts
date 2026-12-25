import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { Photo } from './fields';

/** As large as the web dashboard sends them. Shopify makes the smaller ones itself. */
const LONGEST_SIDE = 2000;

/** Makes a photo small enough to send, and a JPEG: iPhones take theirs in a form the server refuses. */
async function prepare({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const isWide = width >= height;
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > LONGEST_SIDE)
    context.resize({
      width: isWide ? LONGEST_SIDE : null,
      height: isWide ? null : LONGEST_SIDE,
    });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('The photo is empty');
  return { uri: saved.uri, base64: saved.base64 };
}

/** One after the other: several full photos at once can be more than a phone's memory holds. */
async function prepareAll(assets: ImagePicker.ImagePickerAsset[]): Promise<Photo[]> {
  const photos: Photo[] = [];
  for (const asset of assets) photos.push(await prepare(asset));
  return photos;
}

/** Said to the person as it is. */
export class PhotoProblem extends Error {}

/** From the phone's own pictures, which it shows itself: that needs no permission. */
export async function choosePhotos(most: number): Promise<Photo[]> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: most,
    orderedSelection: true,
  });
  // Older phones let people pick more than was asked.
  return picked.canceled ? [] : prepareAll(picked.assets.slice(0, most));
}

export async function takePhoto(): Promise<Photo[]> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) {
    throw new PhotoProblem(
      'MarginKite may not use the camera. Allow it in the phone’s settings, or choose a photo.',
    );
  }
  const taken = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] });
  return taken.canceled ? [] : prepareAll(taken.assets);
}
