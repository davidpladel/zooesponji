// Genera public/audio/pavo.wav: el pavo real abre la cola (2.13.0, bloque 3). Obra propia, sintetizada: un
// «frrrr» de plumas (ruido que tiembla y se abre) y un brillo de tres notas al quedar abierta.
// Uso: npm run make:pavo
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const LENGTH = 0.9;
const samples = new Float32Array(Math.round(RATE * LENGTH));

// Plumas: ruido filtrado (paso bajo sencillo) con un temblor de 28 Hz, que sube y se apaga en 0,5 s.
let seed = 12345;
const noise = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff - 0.5;
};
let low = 0;
for (let i = 0; i < Math.round(0.5 * RATE); i++) {
  const t = i / RATE;
  low += (noise() - low) * (0.25 + t * 0.6);
  const flutter = 0.55 + 0.45 * Math.sin(2 * Math.PI * 28 * t);
  const env = Math.min(1, t * 30) * Math.exp(-t * 5);
  samples[i] += 0.9 * low * flutter * env;
}

// Brillo: tres notas cortas que suben (mi, sol#, si).
function ping(start, freq, gain) {
  for (let i = Math.round(start * RATE); i < samples.length; i++) {
    const t = i / RATE - start;
    samples[i] += gain * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 9) * Math.min(1, t * 400);
  }
}
ping(0.32, 1319, 0.18);
ping(0.4, 1661, 0.16);
ping(0.48, 1976, 0.15);

const data = Buffer.alloc(samples.length * 2);
samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(data.length, 40);
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/audio/pavo.wav');
writeFileSync(out, Buffer.concat([header, data]));
console.log('public/audio/pavo.wav');
