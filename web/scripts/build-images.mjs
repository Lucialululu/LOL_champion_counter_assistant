// Makes web-sized art from the full-size renders in data/champs, plus square icons
// from Riot's Data Dragon, and writes src/champions.json (id, name, hue).
import sharp from 'sharp';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const src = at('../../data/champs/');
const DD = 'https://ddragon.leagueoflegends.com';
// Wiki file names that differ from Riot's display name.
const FILE = { Nunu: 'Nunu', Kayle: 'Kayle Transcendent', Kled: 'Kled & Skaarl' };

for (const d of ['../public/champs', '../public/icons']) mkdirSync(at(d), { recursive: true });
const get = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r;
};

// Most common vivid hue in OKLCH, weighted by chroma.
async function hueOf(input) {
  const { data } = await sharp(input).resize(90, 90, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = new Array(36).fill(0);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const [r, g, b] = [lin(data[i]), lin(data[i + 1]), lin(data[i + 2])];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const c = Math.hypot(A, B);
    if (c < 0.06) continue;
    const h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
    // Skin and leather sit around 40-75 on nearly everyone, so they count for less.
    bins[Math.floor(h / 10)] += c * c * (h > 35 && h < 78 ? 0.3 : 1);
  }
  const smooth = bins.map((v, i) => v + 0.5 * (bins[(i + 1) % 36] + bins[(i + 35) % 36]));
  return smooth.indexOf(Math.max(...smooth)) * 10 + 5;
}

const [version] = await (await get(`${DD}/api/versions.json`)).json();
const roster = Object.values((await (await get(`${DD}/cdn/${version}/data/en_US/champion.json`)).json()).data);
const out = [];
const missing = [];
for (const { id, name } of roster) {
  const file = `${src}${FILE[id] ?? name} Render.png`;
  if (!existsSync(file)) { missing.push(name); continue; }
  const trimmed = await sharp(file).trim({ threshold: 5 }).toBuffer();
  const info = await sharp(trimmed)
    .resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 85 })
    .toFile(at(`../public/champs/${id}.webp`));
  const icon = Buffer.from(await (await get(`${DD}/cdn/${version}/img/champion/${id}.png`)).arrayBuffer());
  await sharp(icon).resize(96, 96).webp({ quality: 82 }).toFile(at(`../public/icons/${id}.webp`));
  out.push({ id, name, hue: await hueOf(trimmed), w: info.width, h: info.height });
}
out.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(at('../src/champions.json'), '[\n' + out.map((c) => '  ' + JSON.stringify(c)).join(',\n') + '\n]\n');
console.log(`${out.length} champions (patch ${version})`, missing.length ? `| no render for: ${missing}` : '');
