// Turns the notebook's CSV into the compact file the API reads.
// Usage: npm run data [path/to/matchups_aggregated.csv]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const csv = process.argv[2] ?? at('../../data/matchups_aggregated_1000.csv');
const ROLES = { TOP: 'TOP', JUNGLE: 'JGL', MIDDLE: 'MID', BOTTOM: 'BOT', SUPPORT: 'SUPP' };

const champions = JSON.parse(readFileSync(at('../src/champions.json'), 'utf8'));
const idByKey = new Map(champions.map((c) => [c.id.toLowerCase(), c.id]));

const [header, ...lines] = readFileSync(csv, 'utf8').trim().split(/\r?\n/);
if (header !== 'champion,opponent,role,winrate,games') throw new Error(`Unexpected columns: ${header}`);

const unknown = new Set();
const rows = [];
for (const line of lines) {
  const [champ, opp, role, winrate, games] = line.split(',');
  const c = idByKey.get(champ.toLowerCase());
  const o = idByKey.get(opp.toLowerCase());
  if (!c) unknown.add(champ);
  if (!o) unknown.add(opp);
  if (c && o && ROLES[role]) rows.push([c, o, ROLES[role], Math.round(winrate * games), Number(games)]);
}
mkdirSync(at('../server-data'), { recursive: true });
writeFileSync(at('../server-data/matchups.json'), JSON.stringify(rows));
console.log(`${rows.length} matchups written`, unknown.size ? `| unknown names: ${[...unknown]}` : '');
