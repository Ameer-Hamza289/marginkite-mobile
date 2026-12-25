import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { Photo } from './fields';

/** As large as the web dashboard sends them. Shopify makes the smaller ones itself. */
const LONGEST_SIDE = 2000;

/**
 * Makes a photo small enough to send, and a JPEG: iPhones take theirs in a form the server refuses. A PNG
 * stays one, as it can be see-through.
 */
async function prepare({ uri, mimeType }: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const type = mimeType === 'image/png' ? 'png' : 'jpeg';
  const limits = { maxWidth: LONGEST_SIDE, maxHeight: LONGEST_SIDE };
  const context = ImageManipulator.manipulate(uri, limits);
  const image = await context.renderAsync();
  const format = type === 'png' ? SaveFormat.PNG : SaveFormat.JPEG;
  const saved = await image.saveAsync({ format, compress: 0.85, base64: true });
  // Otherwise the pictures stay in memory until the phone happens to clean up.
  image.release();
  context.release();
  if (!saved.base64) throw new Error('The photo is empty');
  return { uri: saved.uri, base64: saved.base64, type };
}

/** `unusable`: how many could not be read. */
export type Chosen = { photos: Photo[]; unusable: number };

/** One after the other: several full photos at once can be more than a phone's memory holds. */
async function prepareAll(assets: ImagePicker.ImagePickerAsset[]): Promise<Chosen> {
  const photos: Photo[] = [];
  for (const asset of assets) {
    const photo = await prepare(asset).catch(() => undefined);
    if (photo) photos.push(photo);
  }
  return { photos, unusable: assets.length - photos.length };
}

/** The person refused the camera. `isForGood`: only the phone's settings can still change that. */
export class CameraRefused extends Error {
  constructor(readonly isForGood: boolean) {
    super('MarginKite may not use the camera. Allow it, or choose a photo.');
  }
}

/** From the phone's own pictures, which it shows itself: that needs no permission. */
export async function choosePhotos(most: number): Promise<Chosen> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: most,
    orderedSelection: true,
  });
  // Older phones let people pick more than was asked.
  return prepareAll((picked.assets ?? []).slice(0, most));
}

export async function takePhoto(): Promise<Chosen> {
  const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new CameraRefused(!canAskAgain);
  const taken = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] });
  return prepareAll(taken.assets ?? []);
}
