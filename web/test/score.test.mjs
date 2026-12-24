// The JS port must give the same numbers as logic/scoring.py when its extra filter is off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createScorer, ROLES } from '../lib/score.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const rows = JSON.parse(readFileSync(new URL('../server-data/matchups.json', import.meta.url)));
const recommend = createScorer(rows);

const ids = [...new Set(rows.map((r) => r[0]))].sort();
const cases = [];
for (let i = 0; i < 60; i++) {
  const enemies = [...new Set([0, 1, 2, 3, 4].map((k) => ids[(i * 37 + k * 53 + i * k * 7) % ids.length]))].slice(0, 1 + (i % 5));
  cases.push({ role: ROLES[i % 5], enemies });
}

test('matches logic/scoring.py on 60 drafts', () => {
  const py = `
import sys, json
from logic.scoring import df, score_team, score_lane, find_lane_opponent
out = []
for c in json.load(sys.stdin):
    e = [x.lower() for x in c["enemies"]]
    lane = find_lane_opponent(e, c["role"])
    s = score_team(df, e, c["role"])
    if lane:
        for _, r in score_lane(df, lane, c["role"]).iterrows():
            s[r["champion"]] = s.get(r["champion"], 0) + r["score"] * 2
    out.append({"lane": lane, "scores": s})
print(json.dumps(out))`;
  const res = JSON.parse(execFileSync(`${root}/.venv/bin/python`, ['-c', py], { cwd: root, input: JSON.stringify(cases) }));
  cases.forEach((c, i) => {
    const mine = recommend({ ...c, limit: Infinity, roleFilter: false });
    assert.equal(mine.laneOpponent?.toLowerCase() ?? null, res[i].lane, JSON.stringify(c));
    assert.equal(mine.picks.length, Object.keys(res[i].scores).length);
    for (const p of mine.picks) assert.ok(Math.abs(p.score - res[i].scores[p.id.toLowerCase()]) < 1e-3, `${p.id} ${JSON.stringify(c)}`);
  });
});

test('never suggests a champion that is already picked', () => {
  const base = { role: 'SUPP', enemies: ['Nami', 'Ahri'] };
  const top = recommend(base).picks[0].id;
  assert.ok(!recommend({ ...base, allies: [top] }).picks.some((p) => p.id === top));
});
