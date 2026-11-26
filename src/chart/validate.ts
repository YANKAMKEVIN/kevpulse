import type { Chart } from './types';

/** Vérifie qu'une partition est jouable par un humain ; renvoie la liste des problèmes. */
export function validateChart(chart: Chart): string[] {
  const issues: string[] = [];
  const lastByLane = new Map<number, number>();
  let prev = -Infinity;
  for (const n of chart.notes) {
    if (n.time < prev) issues.push(`note ${n.id} hors ordre`);
    if (n.time < 0 || n.time > chart.duration) issues.push(`note ${n.id} hors de la musique (${n.time.toFixed(2)} s)`);
    if (n.lane < 0 || n.lane > 3) issues.push(`note ${n.id} couloir invalide`);
    const busyUntil = lastByLane.get(n.lane);
    if (busyUntil !== undefined && n.time < busyUntil + 0.08) issues.push(`note ${n.id} trop proche dans le couloir ${n.lane}`);
    if (n.kind === 'hold' && (n.end === undefined || n.end - n.time < 0.3)) issues.push(`tenue ${n.id} trop courte`);
    lastByLane.set(n.lane, n.end ?? n.time);
    prev = n.time;
  }
  return issues;
}
