// Run once: node scripts/generate-icons.mjs
// Requires: npm install canvas (temporary)
import { createCanvas } from 'canvas';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '../public/icons');
mkdirSync(outDir, { recursive: true });

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const r = size * 0.18;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#5b21b6');
  grad.addColorStop(1, '#7c3aed');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, r);
  ctx.fill();

  // Letter C
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${size * 0.52}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C', size / 2, size * 0.52);

  // Green dot (online indicator)
  const dotR = size * 0.09;
  const dotX = size * 0.72;
  const dotY = size * 0.28;
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toBuffer('image/png');
}

[192, 512].forEach(size => {
  const buf = drawIcon(size);
  const path = join(outDir, `icon-${size}.png`);
  writeFileSync(path, buf);
  console.log(`Generated ${path}`);
});

console.log('Done! Icons generated in public/icons/');
