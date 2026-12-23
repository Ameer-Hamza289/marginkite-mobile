// Draws the app's icon and opening screen into assets: npm run draw-artwork
import path from 'node:path';

import { draw, pictures } from './pictures.ts';

const assets = path.join(import.meta.dirname, '../../assets');

for (const [file, picture] of Object.entries(pictures)) {
  await draw(picture).toFile(path.join(assets, file));
  console.log(`Drew ${file}`);
}
