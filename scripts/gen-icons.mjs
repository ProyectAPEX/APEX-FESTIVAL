// Genera icon-192.png e icon-512.png usando Canvas API nativo de Node 18+
// Ejecutar: node scripts/gen-icons.mjs
import { createCanvas } from 'canvas';
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, '..', 'public');

function makeIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Fondo negro
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, size, size);

  // Círculo blanco centrado
  const r = size * 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  ctx.fill();

  // Rombo negro pequeño en el centro
  const d = size * 0.1;
  ctx.fillStyle = '#050505';
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-d / 2, -d / 2, d, d);
  ctx.restore();

  return canvas.toBuffer('image/png');
}

try {
  writeFileSync(join(PUBLIC, 'icon-192.png'), makeIcon(192));
  writeFileSync(join(PUBLIC, 'icon-512.png'), makeIcon(512));
  console.log('✓ Íconos generados en public/');
} catch (e) {
  console.log('canvas no disponible, creando íconos SVG como fallback...');
  // Fallback: SVG simple (los navegadores modernos lo aceptan)
  const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#050505"/>
  <circle cx="${size/2}" cy="${size/2}" r="${size*0.3}" fill="white"/>
  <rect x="${size/2-size*0.05}" y="${size/2-size*0.05}" width="${size*0.1}" height="${size*0.1}" fill="#050505" transform="rotate(45 ${size/2} ${size/2})"/>
</svg>`;
  writeFileSync(join(PUBLIC, 'icon-192.svg'), svg(192));
  writeFileSync(join(PUBLIC, 'icon-512.svg'), svg(512));
  console.log('✓ Íconos SVG generados como fallback');
}
