'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { subDays, addDays, format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { cn } from '@/lib/utils';

type Habit = { id: string; name: string; icon: string; color: string };

export function HabitsPageClient({
  habits,
  completionsByDateAndHabit: initialCompletions,
  today,
}: {
  habits: Habit[];
  completionsByDateAndHabit: Record<string, Record<string, boolean>>;
  today: string;
}) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(today);
  const [completions, setCompletions] = useState(initialCompletions);

  const minDate = format(subDays(parseISO(today), 29), 'yyyy-MM-dd');

  const navigate = (dir: -1 | 1) => {
    const next = format(dir === 1 ? addDays(parseISO(selectedDate), 1) : subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd');
    if (next <= today && next >= minDate) setSelectedDate(next);
  };

  const toggleHabit = async (habitId: string, date: string) => {
    const current = completions[date]?.[habitId] ?? false;
    const next = !current;
    setCompletions(prev => ({ ...prev, [date]: { ...prev[date], [habitId]: next } }));
    const res = await fetch('/api/habits/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ habit_id: habitId, date, completed: next }),
    });
    if (res.ok) {
      router.refresh();
    } else {
      setCompletions(prev => ({ ...prev, [date]: { ...prev[date], [habitId]: current } }));
    }
  };

  const last7 = Array.from({ length: 7 }, (_, i) =>
    format(subDays(parseISO(today), 6 - i), 'yyyy-MM-dd')
  );

  const chartData = Array.from({ length: 30 }, (_, i) => {
    const d = format(subDays(parseISO(today), 29 - i), 'yyyy-MM-dd');
    const count = Object.values(completions[d] ?? {}).filter(Boolean).length;
    return { date: format(parseISO(d), 'dd/MM'), count };
  });

  const dayCompletions = completions[selectedDate] ?? {};
  const doneCount = Object.values(dayCompletions).filter(Boolean).length;
  const isToday = selectedDate === today;

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Habitudes</h1>
        <p className="text-sm text-text-secondary mt-1">
          Suivi quotidien · modifiable sur les 30 derniers jours
        </p>
      </div>

      {/* Date picker + checkboxes */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate(-1)}
            disabled={selectedDate <= minDate}
            className="p-1.5 rounded-lg hover:bg-bg-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-text-secondary" />
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold text-text-primary capitalize">
              {isToday
                ? "Aujourd'hui"
                : format(parseISO(selectedDate), 'EEEE d MMMM', { locale: fr })}
            </p>
            {!isToday && (
              <button
                onClick={() => setSelectedDate(today)}
                className="text-xs text-violet-400 hover:text-violet-300 mt-0.5 transition-colors"
              >
                Revenir à aujourd'hui
              </button>
            )}
          </div>
          <button
            onClick={() => navigate(1)}
            disabled={isToday}
            className="p-1.5 rounded-lg hover:bg-bg-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4 text-text-secondary" />
          </button>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 bg-bg-surface rounded-full h-1.5">
            <div
              className="h-1.5 rounded-full transition-all duration-500"
              style={{
                width: habits.length ? `${(doneCount / habits.length) * 100}%` : '0%',
                backgroundColor: '#7c3aed',
              }}
            />
          </div>
          <span className="text-xs font-medium text-text-secondary shrink-0">
            {doneCount}/{habits.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-0.5">
          {habits.map(h => (
            <button
              key={h.id}
              onClick={() => toggleHabit(h.id, selectedDate)}
              className="flex items-center gap-3 w-full px-2 py-2 rounded-lg transition-colors text-left hover:bg-bg-hover"
            >
              <div
                className="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all"
                style={{
                  borderColor: dayCompletions[h.id] ? h.color : 'var(--border)',
                  backgroundColor: dayCompletions[h.id] ? h.color : 'transparent',
                }}
              >
                {dayCompletions[h.id] && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
              </div>
              <span className={cn(
                'text-sm transition-colors',
                dayCompletions[h.id] ? 'text-text-muted line-through' : 'text-text-primary'
              )}>
                {h.icon} {h.name}
              </span>
            </button>
          ))}
          {habits.length === 0 && (
            <p className="text-sm text-text-muted text-center py-4">Aucune habitude active</p>
          )}
        </div>
      </div>

      {/* 7-day summary table */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-3">7 derniers jours</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left text-text-muted font-normal pb-2 pr-3 w-36">Habitude</th>
                {last7.map(d => (
                  <th key={d} className="text-center font-normal pb-2 px-1 min-w-[38px]">
                    <div className={cn('text-[10px]', d === today ? 'text-text-primary font-semibold' : 'text-text-muted')}>
                      {format(parseISO(d), 'EEE', { locale: fr })}
                    </div>
                    <div className="text-[9px] text-text-muted">{format(parseISO(d), 'd')}</div>
                  </th>
                ))}
                <th className="text-center text-text-muted font-normal pb-2 px-1">7j</th>
              </tr>
            </thead>
            <tbody>
              {habits.map(h => {
                const weekCount = last7.filter(d => completions[d]?.[h.id]).length;
                return (
                  <tr key={h.id} className="border-t border-border">
                    <td className="py-2 pr-3 text-text-secondary truncate max-w-[144px]">
                      {h.icon} {h.name}
                    </td>
                    {last7.map(d => {
                      const done = completions[d]?.[h.id] ?? false;
                      return (
                        <td key={d} className="py-2 px-1 text-center">
                          <button
                            onClick={() => toggleHabit(h.id, d)}
                            className="w-5 h-5 rounded mx-auto flex items-center justify-center transition-all hover:scale-110"
                            style={{
                              backgroundColor: done ? h.color : 'var(--bg-surface)',
                              border: done ? 'none' : '1.5px solid var(--border)',
                            }}
                          >
                            {done && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-2 px-1 text-center">
                      <span className={cn(
                        'text-xs font-semibold',
                        weekCount === 7 ? 'text-green-500' :
                        weekCount >= 5 ? 'text-violet-400' :
                        weekCount >= 3 ? 'text-text-secondary' : 'text-text-muted'
                      )}>
                        {weekCount}/7
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {habits.length > 0 && (
              <tfoot>
                <tr className="border-t border-border">
                  <td className="py-2 pr-3 text-[10px] text-text-muted">Total</td>
                  {last7.map(d => {
                    const count = Object.values(completions[d] ?? {}).filter(Boolean).length;
                    return (
                      <td key={d} className="py-2 px-1 text-center">
                        <span className={cn(
                          'text-xs font-semibold',
                          count === habits.length ? 'text-green-500' :
                          count > 0 ? 'text-violet-400' : 'text-text-muted'
                        )}>
                          {count}
                        </span>
                      </td>
                    );
                  })}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Trend chart — 30 days */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-4">Progression — 30 jours</p>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart data={chartData} barSize={8} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
              axisLine={false}
              tickLine={false}
              interval={4}
            />
            <YAxis
              domain={[0, habits.length || 1]}
              tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
                color: 'var(--text-pri)',
              }}
              formatter={(v: number) => [`${v}/${habits.length}`, 'Complétées']}
            />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} fill="#7c3aed" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
