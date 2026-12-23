/** @jest-environment node */
import { readdirSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import { darkColors, lightColors } from '@/shared/theme/colors';

import { expo } from '../../app.json';
import { draw, pictures } from '../artwork/pictures';

const assets = path.join(__dirname, '../../assets');
const file = (name: string) => path.join(assets, name);
const { ios, android, plugins } = expo;
const splash = plugins.flatMap((plugin) =>
  Array.isArray(plugin) && plugin[0] === 'expo-splash-screen' ? [plugin[1]] : [],
)[0] as {
  image: string;
  imageWidth: number;
  backgroundColor: string;
  dark: { image: string; backgroundColor: string };
};

/** The furthest a visible dot is from the middle, as a part of the picture's width. */
async function reach(name: string) {
  const { data, info } = await sharp(file(name))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const middle = info.width / 2;
  let furthest = 0;
  for (let dot = 0; dot < info.width * info.height; dot++) {
    if (data[dot * 4 + 3] === 0) continue;
    const x = (dot % info.width) - middle;
    const y = Math.floor(dot / info.width) - middle;
    furthest = Math.max(furthest, Math.hypot(x, y));
  }
  return furthest / info.width;
}

test('app.json uses each picture where it belongs', () => {
  expect(expo.icon).toBe('./assets/icon.png');
  expect(ios.icon).toEqual({
    light: './assets/icon.png',
    dark: './assets/ios-icon-dark.png',
    tinted: './assets/ios-icon-tinted.png',
  });
  expect(android.adaptiveIcon).toEqual({
    backgroundColor: '#13392c',
    foregroundImage: './assets/android-icon-foreground.png',
    monochromeImage: './assets/android-icon-monochrome.png',
  });
  expect(splash.image).toBe('./assets/splash.png');
  expect(splash.dark.image).toBe('./assets/splash-dark.png');
});

test('no picture is left over', () => {
  expect(readdirSync(assets).sort()).toEqual(Object.keys(pictures).sort());
});

test.each(Object.entries(pictures))('%s is what the script draws', async (name, picture) => {
  const saved = await sharp(file(name)).ensureAlpha().raw().toBuffer();
  const drawn = await draw(picture).ensureAlpha().raw().toBuffer();

  expect(saved).toHaveLength(drawn.length);
  // Another computer may round a colour differently, by a step or two.
  const furthestOff = saved.reduce(
    (most, value, at) => Math.max(most, Math.abs(value - drawn[at]!)),
    0,
  );
  expect(furthestOff).toBeLessThanOrEqual(3);
});

test('the store icon has no see-through part, which Apple refuses', async () => {
  const { isOpaque } = await sharp(file('icon.png')).stats();
  expect(isOpaque).toBe(true);
});

test.each(['android-icon-foreground.png', 'android-icon-monochrome.png'])(
  '%s stays inside the circle that no Android phone cuts off',
  async (name) => {
    expect(await reach(name)).toBeLessThan(33 / 108);
  },
);

test('Android does not cut the logo on the opening screen', async () => {
  // Android shows a circle of 192 points there.
  expect((await reach('splash.png')) * splash.imageWidth).toBeLessThan(192 / 2);
});

test('the opening screen has the background colour of the app', () => {
  expect(splash.backgroundColor).toBe(lightColors.background);
  expect(splash.dark.backgroundColor).toBe(darkColors.background);
});
