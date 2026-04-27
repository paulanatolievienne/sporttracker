'use client';

import { subDays, format, getDay } from 'date-fns';
import { fr } from 'date-fns/locale';

const DAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const WEEKS = 13;

function cellColor(count: number, total: number): string {
  if (total === 0 || count === 0) return 'var(--bg-surface)';
  const ratio = count / total;
  if (ratio >= 1)   return '#22c55e';  // parfait
  if (ratio >= 0.7) return '#7c3aed';  // bien
  if (ratio >= 0.4) return '#a78bfa';  // moyen
  return '#ddd6fe';                    // peu
}

export function HabitHeatmap({
  completionsByDay,
  totalHabits,
}: {
  completionsByDay: Record<string, number>;
  totalHabits: number;
}) {
  const today = new Date();
  // On construit le tableau semaine par semaine (colonnes = semaines, lignes = jours)
  // On commence au lundi de la semaine la plus ancienne
  const todayDow = (getDay(today) + 6) % 7; // lundi = 0
  const firstDay = subDays(today, WEEKS * 7 - 1 + todayDow);

  const weeks: { date: string; label: string }[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const week: { date: string; label: string }[] = [];
    for (let d = 0; d < 7; d++) {
      const day = subDays(today, (WEEKS - 1 - w) * 7 + (6 - todayDow) - d + todayDow);
      // Recalcul plus simple: itérer linéairement
      const dayIndex = w * 7 + d;
      const date = format(subDays(today, (WEEKS * 7 - 1) - dayIndex), 'yyyy-MM-dd');
      week.push({
        date,
        label: format(subDays(today, (WEEKS * 7 - 1) - dayIndex), 'd MMM', { locale: fr }),
      });
    }
    weeks.push(week);
  }
  // Évite les calculs complexes : on reconstruit proprement
  const days: { date: string; dow: number }[] = [];
  for (let i = WEEKS * 7 - 1; i >= 0; i--) {
    const d = subDays(today, i);
    days.push({ date: format(d, 'yyyy-MM-dd'), dow: (getDay(d) + 6) % 7 });
  }

  // Grouper par semaine (colonne = semaine, ligne = jour de semaine 0=Lun)
  const grid: (typeof days[0] | null)[][] = Array.from({ length: 7 }, () => []);
  let week: (typeof days[0] | null)[] = Array(days[0].dow).fill(null);
  for (const day of days) {
    week.push(day);
    if (day.dow === 6) {
      grid.forEach((row, i) => row.push(week[i] ?? null));
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    grid.forEach((row, i) => row.push(week[i] ?? null));
  }

  const numCols = grid[0]?.length ?? 0;

  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-text-muted uppercase tracking-wider">Habitudes — 12 semaines</p>
        <div className="flex items-center gap-1.5 text-xs text-text-muted">
          <span>moins</span>
          {[0, 0.4, 0.7, 1].map((r, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: r === 0 ? 'var(--bg-surface)' : cellColor(r, 1) }}
            />
          ))}
          <span>plus</span>
        </div>
      </div>
      <div className="flex gap-0.5">
        {/* Étiquettes jours */}
        <div className="flex flex-col gap-0.5 mr-1">
          {DAY_LABELS.map((l, i) => (
            <div key={i} className="h-3 text-[9px] text-text-muted flex items-center w-3 justify-center">
              {i % 2 === 0 ? l : ''}
            </div>
          ))}
        </div>
        {/* Grille */}
        <div className="flex gap-0.5 overflow-hidden">
          {Array.from({ length: numCols }, (_, col) => (
            <div key={col} className="flex flex-col gap-0.5">
              {grid.map((row, dow) => {
                const cell = row[col];
                if (!cell) return <div key={dow} className="w-3 h-3" />;
                const count = completionsByDay[cell.date] ?? 0;
                const isFuture = cell.date > format(today, 'yyyy-MM-dd');
                return (
                  <div
                    key={dow}
                    title={`${cell.date} · ${count}/${totalHabits}`}
                    className="w-3 h-3 rounded-sm transition-colors"
                    style={{
                      backgroundColor: isFuture
                        ? 'transparent'
                        : cellColor(count, totalHabits),
                      border: isFuture ? 'none' : undefined,
                      opacity: isFuture ? 0 : 1,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
