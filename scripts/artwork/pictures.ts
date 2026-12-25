import sharp from 'sharp';

/** The MarginKite logo, an M carrying a kite. It fills x and y from 8 to 56, on a canvas of 64. */
const logo = ({ letter, kite }: { letter: string; kite: string }) => `
  <path fill="${letter}" d="M8 12L32 40L56 12V56H45V37.5L32 52.7L19 37.5V56H8Z"/>
  <path fill="${kite}" d="M32 8L45 17.5L32 32.6L19 17.5Z"/>`;

const onLight = logo({ letter: '#0f2e24', kite: '#1c8556' });
const onDark = logo({ letter: '#ffffff', kite: '#9eeec5' });
const oneColour = logo({ letter: '#ffffff', kite: '#ffffff' });
// A phone that tints its icons colours the light parts, so the kite is told apart by its shade.
const greys = logo({ letter: '#ffffff', kite: '#b0b0b0' });

const green = '<rect width="64" height="64" fill="#13392c"/>';
const black = '<rect width="64" height="64" fill="#000000"/>';

const svg = (viewBox: string, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${content}</svg>`;

/** The logo as large as on the web app's icon. The phone rounds the corners itself. */
const icon = (content: string, background = '') =>
  svg('0 0 64 64', `${background}<g transform="translate(10.24 10.24) scale(.68)">${content}</g>`);

/** Android shows only the middle 72 of 108 parts, so the same icon needs a wider edge around it. */
const androidLayer = (content: string) =>
  svg('0 0 108 108', `<g transform="translate(29.52 29.52) scale(.765)">${content}</g>`);

/** The logo without any edge: the opening screen sets its size in app.json. */
const splash = (content: string) => svg('8 8 48 48', content);

/** Every picture app.json names, by its file in `assets`. */
export const pictures: Record<string, string> = {
  'icon.png': icon(onDark, green),
  'ios-icon-dark.png': icon(onDark),
  'ios-icon-tinted.png': icon(greys, black),
  'android-icon-foreground.png': androidLayer(onDark),
  'android-icon-monochrome.png': androidLayer(oneColour),
  // Android draws this in one colour beside each notification, and makes it small itself.
  'notification-icon.png': svg('4 4 56 56', oneColour),
  'splash.png': splash(onLight),
  'splash-dark.png': splash(onDark),
};

const size = 1024;

/** Draws one as a PNG. Sixteen times the usual density keeps the edges sharp at this size. */
export const draw = (picture: string) =>
  sharp(Buffer.from(picture), { density: 72 * 16 })
    .resize(size, size)
    .png();
