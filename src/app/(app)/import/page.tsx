import { AppleHealthDropzone } from '@/components/import/AppleHealthDropzone';
import { GarminExportButton } from '@/components/import/GarminExportButton';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

async function getImportStats() {
  const supabase = createAdminClient();
  const [metrics, activities, syncLogs] = await Promise.all([
    supabase.from('health_metrics').select('metric_type', { count: 'exact', head: true }),
    supabase.from('activities').select('id', { count: 'exact', head: true }),
    supabase.from('sync_logs').select('*').order('started_at', { ascending: false }).limit(5),
  ]);

  return {
    metricsCount: metrics.count ?? 0,
    activitiesCount: activities.count ?? 0,
    recentLogs: syncLogs.data ?? [],
  };
}

export default async function ImportPage() {
  const { metricsCount, activitiesCount, recentLogs } = await getImportStats();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Import de données</h1>
        <p className="text-sm text-text-secondary mt-1">
          Centralise tes données depuis Apple Santé et l'export Garmin
        </p>
      </div>

      {/* Stats actuelles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Métriques Apple Health</p>
          <p className="text-2xl font-bold text-text-primary">{metricsCount.toLocaleString()}</p>
        </div>
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Séances total</p>
          <p className="text-2xl font-bold text-text-primary">{activitiesCount.toLocaleString()}</p>
        </div>
      </div>

      {/* Import Apple Health */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">🍎</span>
          <div>
            <h2 className="font-semibold text-text-primary">Apple Santé</h2>
            <p className="text-xs text-text-muted">
              Fichier export.xml — iPhone → Santé → profil → Exporter toutes les données
            </p>
          </div>
        </div>
        <AppleHealthDropzone />
      </div>

      {/* Import Garmin Export GDPR */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">⌚</span>
          <div>
            <h2 className="font-semibold text-text-primary">Export Garmin (GDPR)</h2>
            <p className="text-xs text-text-muted">
              Historique complet depuis 2022 — stats journalières, sommeil, séances, VO2max
            </p>
          </div>
        </div>
        <GarminExportButton />
      </div>

      {/* Logs récents */}
      {recentLogs.length > 0 && (
        <div className="bg-bg-card border border-border rounded-xl p-5">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Historique des syncs</p>
          <div className="space-y-2">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={
                    log.status === 'success' ? 'text-success' :
                    log.status === 'partial' ? 'text-warning' : 'text-danger'
                  }>●</span>
                  <span className="text-text-secondary capitalize">{log.sync_type}</span>
                </div>
                <div className="text-right">
                  <p className="text-text-primary text-xs">
                    {log.records_added
                      ? Object.entries(log.records_added as Record<string, number>)
                          .filter(([, v]) => v > 0)
                          .map(([k, v]) => `${v} ${k}`)
                          .join(', ') || 'aucune nouvelle donnée'
                      : '—'}
                  </p>
                  <p className="text-text-muted text-xs">
                    {new Date(log.started_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
