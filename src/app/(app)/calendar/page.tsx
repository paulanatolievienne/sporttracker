import { createAdminClient } from '@/lib/supabase/server';
import { isConnected } from '@/lib/google/calendar';
import { CalendarClient } from '@/components/calendar/CalendarClient';
import { subDays, addDays, format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function CalendarPage() {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const thirtyAgo = format(subDays(new Date(), 30), 'yyyy-MM-dd');
  const fourteenAhead = format(addDays(new Date(), 14), 'yyyy-MM-dd');

  const [actsRes, connected] = await Promise.all([
    (supabase as any)
      .from('activities')
      .select('activity_type, start_time, duration_s, distance_m, avg_hr')
      .gte('start_time', thirtyAgo)
      .lte('start_time', fourteenAhead)
      .order('start_time', { ascending: true }),
    isConnected(),
  ]);

  const activities = (actsRes.data ?? []).map((a: any) => ({
    date: a.start_time.substring(0, 10),
    activity_type: a.activity_type,
    duration_s: a.duration_s,
    distance_m: a.distance_m,
    avg_hr: a.avg_hr,
  }));

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Calendrier</h1>
        <p className="text-sm text-text-secondary mt-1">
          Activités passées et planification de la semaine
        </p>
      </div>
      <CalendarClient
        activities={activities}
        initialConnected={connected}
        today={today}
      />
    </div>
  );
}
