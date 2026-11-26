/* Rapport d'équilibrage : npx tsx tools/balance-report.ts */
import { SONGS } from '../src/music/songs';
import { arrange } from '../src/music/arrange';
import { generateChart } from '../src/chart/generator';
import { validateChart } from '../src/chart/validate';
import { simulate } from '../src/fight/simulate';
import { BOTS } from '../src/fight/bot';
import { DIFFICULTIES } from '../src/chart/types';

for (const def of SONGS) {
  const song = arrange(def);
  for (const d of DIFFICULTIES) {
    const c = generateChart(song, d);
    const kinds: Record<string, number> = {};
    for (const n of c.notes) kinds[n.kind] = (kinds[n.kind] ?? 0) + 1;
    const row = [def.id, d, c.notes.length, JSON.stringify(kinds), `problèmes=${validateChart(c).length}`];
    for (const [k, p] of Object.entries(BOTS)) {
      const r = simulate(c, song.tempo, p, 3);
      row.push(`${k}:${r.status}${r.lossReason ? '/' + r.lossReason : ''}@${r.endTime.toFixed(0)}s ${r.rank}`);
    }
    console.info(row.join(' | '));
  }
}
