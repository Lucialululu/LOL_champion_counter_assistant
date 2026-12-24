// Port of logic/scoring.py. Rows are [champion, opponent, role, wins, games].
export const ROLES = ['TOP', 'JGL', 'MID', 'BOT', 'SUPP'];

const MIN_GAMES = 5;
const MIN_ROLE_GAMES = 10;
const LANE_WEIGHT = 3; // the Python adds the lane matchup once, then twice more

const score = (wins, games) => (wins / games - 0.5) * Math.sqrt(games);

export function createScorer(rows) {
  const byOpponent = new Map();
  const roleGames = new Map(); // champion -> { role: games }
  for (const row of rows) {
    const [champ, opp, role, , games] = row;
    if (!byOpponent.has(opp)) byOpponent.set(opp, []);
    byOpponent.get(opp).push(row);
    const r = roleGames.get(champ) ?? {};
    r[role] = (r[role] ?? 0) + games;
    roleGames.set(champ, r);
  }
  const mainRole = (champ) =>
    Object.entries(roleGames.get(champ) ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];

  // roleFilter: only suggest champions actually played in the role. The Python has no
  // such check, so its any-lane fallback can suggest, for example, a mid laner as support.
  return function recommend({ enemies, allies = [], role, limit = 8, roleFilter = true }) {
    const laneOpponent = enemies.find((e) => mainRole(e) === role) ?? null;
    const taken = new Set([...enemies, ...allies]);
    const picks = new Map();
    const noData = [];

    for (const enemy of enemies) {
      const all = byOpponent.get(enemy) ?? [];
      if (!all.length) { noData.push(enemy); continue; }
      const inRole = all.filter((r) => r[2] === role && r[4] >= MIN_GAMES);
      const used = inRole.length ? inRole : all;
      const weight = enemy === laneOpponent ? LANE_WEIGHT : 1;
      for (const [champ, , , wins, games] of used) {
        const pick = picks.get(champ) ?? { id: champ, score: 0, matchups: {} };
        pick.score += score(wins, games) * weight;
        const m = (pick.matchups[enemy] ??= { enemy, wins: 0, games: 0, otherLanes: !inRole.length });
        m.wins += wins;
        m.games += games;
        picks.set(champ, pick);
      }
    }

    const ranked = [...picks.values()]
      .filter((p) => !roleFilter || (!taken.has(p.id) && p.score > 0 && (roleGames.get(p.id)?.[role] ?? 0) >= MIN_ROLE_GAMES))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((p) => ({ id: p.id, score: +p.score.toFixed(4), matchups: Object.values(p.matchups) }));

    return { role, laneOpponent, picks: ranked, noData };
  };
}
