import { readFileSync } from 'node:fs';
import { createScorer, ROLES } from '../lib/score.js';

let recommend;
function load() {
  recommend ??= createScorer(JSON.parse(readFileSync(new URL('../server-data/matchups.json', import.meta.url), 'utf8')));
  return recommend;
}

const list = (v, max) => [...new Set((v ?? '').split(',').filter((x) => /^[A-Za-z]{2,20}$/.test(x)))].slice(0, max);

export default function handler(req, res) {
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (status === 200) res.setHeader('Cache-Control', 'public, s-maxage=86400');
    res.end(JSON.stringify(body));
  };
  const q = new URL(req.url, 'http://localhost').searchParams;
  const role = q.get('role');
  const enemies = list(q.get('enemies'), 5);
  if (!ROLES.includes(role)) return send(400, { error: 'Pick a role first.' });
  if (!enemies.length) return send(400, { error: 'Add at least one enemy champion.' });
  let run;
  try {
    run = load();
  } catch {
    return send(503, { error: 'The match data is missing on the server. Run "npm run data", then deploy again.' });
  }
  send(200, run({ role, enemies, allies: list(q.get('allies'), 4) }));
}
