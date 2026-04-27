'use client';

import { useState } from 'react';
import { RefreshCw, CheckCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Status = 'idle' | 'syncing' | 'success' | 'error';

type SyncResponse = {
  ok: boolean;
  message?: string;
  added?: { daily_stats: number; sleep: number; activities: number };
  errors?: string[];
  error?: string;
};

export function GarminSyncButton() {
  const [status, setStatus] = useState<Status>('idle');
  const [info, setInfo] = useState<SyncResponse | null>(null);

  const handleSync = async () => {
    setStatus('syncing');
    setInfo(null);

    try {
      const res = await fetch('/api/sync/garmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: 7 }),
      });

      const data: SyncResponse = await res.json();
      setInfo(data);
      setStatus(data.ok ? 'success' : 'error');
    } catch (err) {
      setInfo({ ok: false, error: (err as Error).message });
      setStatus('error');
    }

    // Reset vers idle après 8s
    setTimeout(() => setStatus('idle'), 8000);
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        onClick={handleSync}
        disabled={status === 'syncing'}
        className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
          status === 'idle'    && 'bg-bg-card border border-border text-text-secondary hover:text-text-primary hover:border-border-light',
          status === 'syncing' && 'bg-bg-card border border-border text-text-muted cursor-wait',
          status === 'success' && 'bg-success/10 border border-success/30 text-success',
          status === 'error'   && 'bg-danger/10 border border-danger/30 text-danger'
        )}
      >
        {status === 'syncing' ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        ) : status === 'success' ? (
          <CheckCircle className="w-3.5 h-3.5" />
        ) : status === 'error' ? (
          <AlertTriangle className="w-3.5 h-3.5" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5" />
        )}
        {status === 'syncing' ? 'Sync...' : status === 'success' ? 'Synced' : status === 'error' ? 'Erreur' : 'Sync Garmin'}
      </button>

      {/* Détail du résultat */}
      {info && status !== 'idle' && (
        <div className={cn(
          'text-xs px-3 py-2 rounded-lg max-w-xs text-right',
          info.ok ? 'bg-success/5 text-text-secondary' : 'bg-danger/5 text-danger'
        )}>
          {info.ok ? info.message : info.error}
          {info.ok && info.added && (
            <div className="mt-1 space-x-2 text-text-muted">
              {info.added.daily_stats > 0 && <span>{info.added.daily_stats} stats</span>}
              {info.added.sleep > 0 && <span>{info.added.sleep} nuits</span>}
              {info.added.activities > 0 && <span>{info.added.activities} séances</span>}
            </div>
          )}
          {info.errors && info.errors.length > 0 && (
            <div className="mt-1 text-danger/80 text-xs space-y-0.5">
              {info.errors.slice(0, 3).map((e, i) => <div key={i}>{e}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
