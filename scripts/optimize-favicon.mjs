/* eslint-disable no-console */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC = path.resolve('img/logo_favicon.webp');
const OUT_DIR = path.resolve('img');
const targets = [
  { size: 32, name: 'favicon-32' },
  { size: 64, name: 'favicon-64' },
  { size: 192, name: 'favicon-192' }
];

async function run() {
  if (!fs.existsSync(SRC)) {
    console.error('Source favicon not found at', SRC);
    process.exit(1);
  }
  for (const t of targets) {
    const base = sharp(SRC).resize(t.size, t.size, { fit: 'cover' });
    const webpPath = path.join(OUT_DIR, `${t.name}.webp`);
    const pngPath = path.join(OUT_DIR, `${t.name}.png`);
    await base.webp({ quality: 80, effort: 5 }).toFile(webpPath);
    if (t.size <= 64) {
      // Provide PNG fallback only for small sizes
      await base.png({ compressionLevel: 9 }).toFile(pngPath);
    }
    console.log('Generated', webpPath);
  }
  console.log('Favicon optimization complete');
}
run().catch(e => { console.error(e); process.exit(1); });
