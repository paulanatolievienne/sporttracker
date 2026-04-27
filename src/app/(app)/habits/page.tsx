import { createAdminClient } from '@/lib/supabase/server';
import { HabitsPageClient } from '@/components/habits/HabitsPageClient';
import { subDays, format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function HabitsPage() {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const thirtyAgo = format(subDays(new Date(), 29), 'yyyy-MM-dd');

  const [habitsRes, completionsRes] = await Promise.all([
    (supabase as any)
      .from('habits')
      .select('id, name, icon, color')
      .eq('active', true)
      .order('sort_order'),
    (supabase as any)
      .from('habit_completions')
      .select('habit_id, date, completed')
      .gte('date', thirtyAgo)
      .eq('completed', true),
  ]);

  const completionsByDateAndHabit: Record<string, Record<string, boolean>> = {};
  for (const c of completionsRes.data ?? []) {
    if (!completionsByDateAndHabit[c.date]) completionsByDateAndHabit[c.date] = {};
    completionsByDateAndHabit[c.date][c.habit_id] = true;
  }

  return (
    <HabitsPageClient
      habits={habitsRes.data ?? []}
      completionsByDateAndHabit={completionsByDateAndHabit}
      today={today}
    />
  );
}
