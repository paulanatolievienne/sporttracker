'use client';

import { useState } from 'react';
import { CheckCircle, AlertTriangle, Loader2, HardDrive } from 'lucide-react';

type ImportResult = {
  uds: number;
  sleep: number;
  activities: number;
  vo2max: number;
};

type Stage = 'idle' | 'loading' | 'done' | 'error';

export function GarminExportButton() {
  const [stage, setStage] = useState<Stage>('idle');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const run = async () => {
    setStage('loading');
    try {
      const res = await fetch('/api/import/garmin-export', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? 'Erreur inconnue');
      setResult({ uds: data.uds, sleep: data.sleep, activities: data.activities, vo2max: data.vo2max });
      setStage('done');
    } catch (err) {
      setErrorMsg((err as Error).message);
      setStage('error');
    }
  };

  if (stage === 'idle') {
    return (
      <button
        onClick={run}
        className="w-full bg-accent hover:bg-accent-light text-white font-medium py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
      >
        <HardDrive className="w-4 h-4" />
        Lancer l'import GDPR Garmin
      </button>
    );
  }

  if (stage === 'loading') {
    return (
      <div className="flex items-center justify-center gap-3 py-4 text-text-secondary text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-accent" />
        Import en cours… (peut prendre 10–30 secondes)
      </div>
    );
  }

  if (stage === 'done' && result) {
    return (
      <div className="bg-success/5 border border-success/20 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-success" />
          <p className="font-semibold text-text-primary text-sm">Import terminé !</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Journées stats', value: result.uds },
            { label: 'Nuits sommeil', value: result.sleep },
            { label: 'Séances', value: result.activities },
            { label: 'VO2max mis à jour', value: result.vo2max },
          ].map(({ label, value }) => (
            <div key={label} className="bg-bg-card rounded-lg p-2 text-center">
              <p className="text-lg font-bold text-success">{value.toLocaleString()}</p>
              <p className="text-xs text-text-muted">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-text-muted text-center">
          Recharge la page pour voir les stats mises à jour
        </p>
      </div>
    );
  }

  return (
    <div className="bg-danger/5 border border-danger/20 rounded-xl p-4 flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
      <div>
        <p className="text-danger font-medium text-sm">Erreur lors de l'import</p>
        <p className="text-xs text-text-muted mt-1">{errorMsg}</p>
        <button
          onClick={() => setStage('idle')}
          className="text-xs text-accent mt-2 hover:underline"
        >
          Réessayer
        </button>
      </div>
    </div>
  );
}
