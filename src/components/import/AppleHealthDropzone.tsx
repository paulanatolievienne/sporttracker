'use client';

import { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Mapping des types Apple Health vers nos metric_type
const METRIC_MAP: Record<string, string> = {
  HKQuantityTypeIdentifierStepCount:                    'steps',
  HKQuantityTypeIdentifierDistanceWalkingRunning:        'distance_walking',
  HKQuantityTypeIdentifierDistanceCycling:               'distance_cycling',
  HKQuantityTypeIdentifierHeartRate:                     'heart_rate',
  HKQuantityTypeIdentifierRestingHeartRate:              'resting_hr',
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN:      'hrv',
  HKQuantityTypeIdentifierActiveEnergyBurned:            'active_calories',
  HKQuantityTypeIdentifierBasalEnergyBurned:             'basal_calories',
  HKQuantityTypeIdentifierBodyMass:                      'weight',
  HKQuantityTypeIdentifierBodyFatPercentage:             'body_fat',
  HKQuantityTypeIdentifierLeanBodyMass:                  'lean_mass',
  HKQuantityTypeIdentifierVO2Max:                        'vo2max',
  HKQuantityTypeIdentifierOxygenSaturation:              'spo2',
  HKQuantityTypeIdentifierRespiratoryRate:               'respiratory_rate',
  HKQuantityTypeIdentifierFlightsClimbed:                'flights_climbed',
};

const WORKOUT_TYPE_MAP: Record<string, string> = {
  HKWorkoutActivityTypeRunning:          'running',
  HKWorkoutActivityTypeCycling:          'cycling',
  HKWorkoutActivityTypeSwimming:         'swimming',
  HKWorkoutActivityTypeWalking:          'walking',
  HKWorkoutActivityTypeTraditionalStrengthTraining: 'strength_training',
  HKWorkoutActivityTypeHiit:             'hiit',
  HKWorkoutActivityTypeYoga:             'yoga',
};

type ParseStats = {
  parsed: number;
  batches: number;
  added: number;
  skipped: number;
  activitiesAdded: number;
  byType: Record<string, number>;
};

type Stage = 'idle' | 'selected' | 'parsing' | 'done' | 'error';

const BATCH_SIZE = 300;
const CHUNK_SIZE = 1024 * 512; // 512KB par chunk

export function AppleHealthDropzone() {
  const [stage, setStage] = useState<Stage>('idle');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [stats, setStats] = useState<ParseStats>({
    parsed: 0, batches: 0, added: 0, skipped: 0, activitiesAdded: 0, byType: {},
  });
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef(false);

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) {
      setFile(accepted[0]);
      setStage('selected');
      setStats({ parsed: 0, batches: 0, added: 0, skipped: 0, activitiesAdded: 0, byType: {} });
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/xml': ['.xml'], 'application/xml': ['.xml'] },
    maxFiles: 1,
    disabled: stage === 'parsing',
  });

  const startImport = async () => {
    if (!file) return;
    setStage('parsing');
    abortRef.current = false;

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sax = require('sax');
    const parser = sax.parser(true, {});

    // Buffer de métriques et activités
    const metricsBuffer: object[] = [];
    const activitiesBuffer: object[] = [];
    const localStats: ParseStats = { parsed: 0, batches: 0, added: 0, skipped: 0, activitiesAdded: 0, byType: {} };

    const sendBatch = async () => {
      if (metricsBuffer.length === 0 && activitiesBuffer.length === 0) return;
      const payload = {
        metrics: [...metricsBuffer],
        activities: [...activitiesBuffer],
      };
      metricsBuffer.length = 0;
      activitiesBuffer.length = 0;

      try {
        const res = await fetch('/api/import/apple-health', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        localStats.batches++;
        localStats.added += data.added ?? 0;
        localStats.skipped += data.skipped ?? 0;
        localStats.activitiesAdded += data.activitiesAdded ?? 0;
        setStats({ ...localStats });
      } catch { /* batch failed, continue */ }
    };

    parser.onopentag = (node: { name: string; attributes: Record<string, string> }) => {
      const { name, attributes: a } = node;

      if (name === 'Record') {
        const metricType = METRIC_MAP[a.type];
        if (!metricType) return;

        const value = parseFloat(a.value);
        if (isNaN(value)) return;

        metricsBuffer.push({
          metric_type: metricType,
          value,
          unit: a.unit ?? null,
          recorded_at: a.startDate ?? a.creationDate,
          source_name: a.sourceName ?? null,
        });

        localStats.parsed++;
        localStats.byType[metricType] = (localStats.byType[metricType] ?? 0) + 1;
      }

      if (name === 'Workout') {
        const activityType = WORKOUT_TYPE_MAP[a.workoutActivityType] ?? 'unknown';
        const durationMin = parseFloat(a.duration ?? '0');
        const distanceKm = parseFloat(a.totalDistance ?? '0');
        const calories = parseFloat(a.totalEnergyBurned ?? '0');

        if (!a.startDate) return;

        activitiesBuffer.push({
          activity_type: activityType,
          start_time: a.startDate,
          duration_s: durationMin > 0 ? Math.round(durationMin * 60) : null,
          distance_m: distanceKm > 0 ? Math.round(distanceKm * 1000) : null,
          calories: calories > 0 ? Math.round(calories) : null,
          source: 'apple_health',
        });

        localStats.parsed++;
      }
    };

    parser.onerror = () => { parser.resume(); };

    // Lecture par chunks de 512KB
    let offset = 0;

    const readChunk = (): Promise<void> => new Promise((resolve, reject) => {
      if (abortRef.current) { resolve(); return; }

      const slice = file.slice(offset, offset + CHUNK_SIZE);
      const reader = new FileReader();

      reader.onload = async (e) => {
        const text = e.target?.result as string;
        parser.write(text);
        offset += CHUNK_SIZE;
        setProgress(Math.min(Math.round((offset / file.size) * 100), 99));

        // Envoie un batch si le buffer est plein
        if (metricsBuffer.length >= BATCH_SIZE || activitiesBuffer.length >= 20) {
          await sendBatch();
        }

        if (offset < file.size) {
          resolve(readChunk());
        } else {
          resolve();
        }
      };
      reader.onerror = reject;
      reader.readAsText(slice, 'utf-8');
    });

    try {
      await readChunk();
      parser.close();
      // Envoie le dernier batch
      await sendBatch();
      setProgress(100);
      setStats({ ...localStats });
      setStage('done');
    } catch (err) {
      setErrorMsg((err as Error).message);
      setStage('error');
    }
  };

  const reset = () => {
    setFile(null);
    setStage('idle');
    setProgress(0);
    setStats({ parsed: 0, batches: 0, added: 0, skipped: 0, activitiesAdded: 0, byType: {} });
  };

  const fileSizeMB = file ? (file.size / 1024 / 1024).toFixed(0) : 0;

  return (
    <div className="space-y-4">
      {/* Zone de drop */}
      {stage !== 'done' && (
        <div
          {...getRootProps()}
          className={cn(
            'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
            isDragActive
              ? 'border-accent bg-accent/5'
              : stage === 'selected'
              ? 'border-success/50 bg-success/5'
              : 'border-border hover:border-border-light',
            stage === 'parsing' && 'cursor-not-allowed opacity-60'
          )}
        >
          <input {...getInputProps()} />
          {stage === 'idle' || stage === 'selected' ? (
            <>
              <Upload className="w-8 h-8 text-text-muted mx-auto mb-3" />
              {stage === 'idle' ? (
                <>
                  <p className="text-text-primary font-medium mb-1">
                    Dépose ton fichier <code className="text-accent">export.xml</code> ici
                  </p>
                  <p className="text-xs text-text-muted">
                    iPhone → Santé → Profil → Exporter toutes les données santé → dézipper → export.xml
                  </p>
                </>
              ) : (
                <>
                  <FileText className="w-6 h-6 text-success mx-auto mb-2" />
                  <p className="text-text-primary font-medium">{file?.name}</p>
                  <p className="text-xs text-text-muted mt-1">{fileSizeMB} MB — prêt à importer</p>
                </>
              )}
            </>
          ) : stage === 'parsing' ? (
            <div className="space-y-3">
              <Loader2 className="w-8 h-8 text-accent mx-auto animate-spin" />
              <p className="text-text-primary font-medium">Parsing en cours… {progress}%</p>
              <div className="w-full bg-bg-surface rounded-full h-2">
                <div
                  className="bg-accent h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-text-muted">
                {stats.parsed.toLocaleString()} enregistrements · {stats.batches} batchs envoyés
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* Bouton import */}
      {stage === 'selected' && (
        <button
          onClick={startImport}
          className="w-full bg-accent hover:bg-accent-light text-white font-medium py-3 rounded-xl text-sm transition-colors"
        >
          Lancer l'import ({fileSizeMB} MB)
        </button>
      )}

      {/* Résultat */}
      {stage === 'done' && (
        <div className="bg-success/5 border border-success/20 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-success" />
            <p className="font-semibold text-text-primary">Import terminé !</p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-bg-card rounded-lg p-3">
              <p className="text-xl font-bold text-success">{stats.added.toLocaleString()}</p>
              <p className="text-xs text-text-muted">ajoutés</p>
            </div>
            <div className="bg-bg-card rounded-lg p-3">
              <p className="text-xl font-bold text-text-secondary">{stats.skipped.toLocaleString()}</p>
              <p className="text-xs text-text-muted">doublons ignorés</p>
            </div>
            <div className="bg-bg-card rounded-lg p-3">
              <p className="text-xl font-bold text-accent">{stats.activitiesAdded}</p>
              <p className="text-xs text-text-muted">séances</p>
            </div>
          </div>
          {/* Détail par type */}
          {Object.keys(stats.byType).length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-text-muted uppercase tracking-wider">Détail par type</p>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(stats.byType)
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 10)
                  .map(([type, count]) => (
                    <div key={type} className="flex justify-between text-xs bg-bg-card rounded px-2 py-1">
                      <span className="text-text-secondary">{type}</span>
                      <span className="text-text-primary font-medium">{count.toLocaleString()}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
          <button onClick={reset} className="text-xs text-text-muted hover:text-text-secondary transition-colors">
            Importer un autre fichier
          </button>
        </div>
      )}

      {stage === 'error' && (
        <div className="bg-danger/5 border border-danger/20 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
          <div>
            <p className="text-danger font-medium text-sm">Erreur lors du parsing</p>
            <p className="text-xs text-text-muted mt-1">{errorMsg}</p>
            <button onClick={reset} className="text-xs text-accent mt-2 hover:underline">Réessayer</button>
          </div>
        </div>
      )}
    </div>
  );
}
