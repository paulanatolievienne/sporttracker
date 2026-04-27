'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Sparkles, Loader2, X, ChevronLeft, ChevronRight, Camera } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';

type Log = {
  id: string;
  meal_name: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  logged_at: string;
};

type Settings = {
  daily_calorie_goal: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
};

function MacroBar({ label, current, goal, color }: {
  label: string; current: number; goal: number; color: string;
}) {
  const pct = goal > 0 ? Math.min(100, (current / goal) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-text-secondary mb-1">
        <span>{label}</span>
        <span><span className="font-medium text-text-primary">{Math.round(current)}</span> / {goal}</span>
      </div>
      <div className="bg-bg-surface rounded-full h-1.5">
        <div className="h-1.5 rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

const emptyForm = { meal_name: '', calories: '', protein_g: '', carbs_g: '', fat_g: '' };

export function NutritionClient({
  initialLogs,
  settings,
  initialDate,
}: {
  initialLogs: Log[];
  settings: Settings;
  initialDate: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState(initialDate);
  const [logs, setLogs] = useState<Log[]>(initialLogs);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [aiLoading, setAiLoading] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isToday = date === initialDate;

  const changeDate = async (newDate: string) => {
    setDate(newDate);
    setShowForm(false);
    // Fetch logs for the new date
    const res = await fetch(`/api/nutrition/logs?date=${newDate}`);
    const data = await res.json();
    if (data.ok) setLogs(data.logs);
  };

  const totals = logs.reduce(
    (acc, l) => ({
      calories: acc.calories + (l.calories ?? 0),
      protein_g: acc.protein_g + (l.protein_g ?? 0),
      carbs_g: acc.carbs_g + (l.carbs_g ?? 0),
      fat_g: acc.fat_g + (l.fat_g ?? 0),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );

  const compressImage = (file: File): Promise<string> =>
    new Promise(resolve => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const MAX = 800;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = url;
    });

  const estimateFromPhoto = async (file: File) => {
    setPhotoLoading(true);
    try {
      const dataUrl = await compressImage(file);
      setPhotoPreview(dataUrl);
      const base64 = dataUrl.split(',')[1];
      const res = await fetch('/api/nutrition/photo-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64 }),
      });
      const data = await res.json();
      if (data.ok) {
        setForm(f => ({
          ...f,
          meal_name: data.meal_name || f.meal_name,
          calories: data.calories != null ? String(data.calories) : f.calories,
          protein_g: data.protein_g != null ? String(data.protein_g) : f.protein_g,
          carbs_g: data.carbs_g != null ? String(data.carbs_g) : f.carbs_g,
          fat_g: data.fat_g != null ? String(data.fat_g) : f.fat_g,
        }));
      }
    } finally {
      setPhotoLoading(false);
    }
  };

  const estimateWithAI = async () => {
    if (!form.meal_name.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/nutrition/ai-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: form.meal_name }),
      });
      const data = await res.json();
      if (data.ok) {
        setForm(f => ({
          ...f,
          calories: String(data.calories),
          protein_g: String(data.protein_g),
          carbs_g: String(data.carbs_g),
          fat_g: String(data.fat_g),
        }));
      }
    } finally {
      setAiLoading(false);
    }
  };

  const submit = async () => {
    if (!form.meal_name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/nutrition/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meal_name: form.meal_name,
          calories: form.calories ? Number(form.calories) : null,
          protein_g: form.protein_g ? Number(form.protein_g) : null,
          carbs_g: form.carbs_g ? Number(form.carbs_g) : null,
          fat_g: form.fat_g ? Number(form.fat_g) : null,
          logged_at: date === initialDate ? new Date().toISOString() : `${date}T12:00:00.000Z`,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setLogs(prev => [data.log, ...prev]);
        setForm(emptyForm);
        setShowForm(false);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const deleteLog = async (id: string) => {
    setLogs(prev => prev.filter(l => l.id !== id));
    await fetch(`/api/nutrition/log?id=${id}`, { method: 'DELETE' });
    router.refresh();
  };

  const field = (key: keyof typeof emptyForm, label: string, placeholder: string) => (
    <div>
      <label className="text-xs text-text-muted block mb-1">{label}</label>
      <input
        type={key === 'meal_name' ? 'text' : 'number'}
        value={form[key]}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full bg-bg-surface border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-accent transition-colors"
      />
    </div>
  );

  const dateLabel = format(new Date(date + 'T12:00:00'), 'EEEE d MMMM', { locale: fr });

  return (
    <div className="space-y-5">
      {/* Navigation de date */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => changeDate(format(subDays(new Date(date + 'T12:00:00'), 1), 'yyyy-MM-dd'))}
          className="p-1.5 rounded-lg hover:bg-bg-hover text-text-secondary transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-medium text-text-primary capitalize">
          {isToday ? "Aujourd'hui" : dateLabel}
        </span>
        <button
          onClick={() => changeDate(format(addDays(new Date(date + 'T12:00:00'), 1), 'yyyy-MM-dd'))}
          disabled={isToday}
          className="p-1.5 rounded-lg hover:bg-bg-hover text-text-secondary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bilan macro */}
      <div className="bg-bg-card border border-border rounded-xl p-4 space-y-3">
        {/* Calories */}
        <div className="flex items-end justify-between mb-1">
          <p className="text-xs text-text-muted uppercase tracking-wider">Bilan du jour</p>
          <p className="text-xs text-text-secondary">
            <span className={cn(
              'text-2xl font-bold mr-1',
              totals.calories >= settings.daily_calorie_goal ? 'text-warning' : 'text-text-primary'
            )}>
              {Math.round(totals.calories)}
            </span>
            / {settings.daily_calorie_goal} kcal
          </p>
        </div>
        <div className="bg-bg-surface rounded-full h-2">
          <div
            className="h-2 rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, (totals.calories / settings.daily_calorie_goal) * 100)}%`,
              backgroundColor: totals.calories >= settings.daily_calorie_goal ? '#f59e0b' : '#7c3aed',
            }}
          />
        </div>
        {/* Macros */}
        <div className="grid grid-cols-3 gap-3 pt-1">
          <MacroBar label="Protéines (g)" current={totals.protein_g} goal={settings.daily_protein_g} color="#22c55e" />
          <MacroBar label="Glucides (g)" current={totals.carbs_g} goal={settings.daily_carbs_g} color="#3b82f6" />
          <MacroBar label="Lipides (g)" current={totals.fat_g} goal={settings.daily_fat_g} color="#f59e0b" />
        </div>
      </div>

      {/* Formulaire d'ajout */}
      {showForm ? (
        <div className="bg-bg-card border border-accent/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-sm font-medium text-text-primary">Ajouter un repas</p>
            <button onClick={() => { setShowForm(false); setForm(emptyForm); setPhotoPreview(null); }} className="text-text-muted hover:text-text-secondary">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Photo preview */}
          {photoPreview && (
            <div className="relative w-16 h-16">
              <img src={photoPreview} alt="Repas" className="w-16 h-16 rounded-lg object-cover border border-border" />
              <button
                onClick={() => setPhotoPreview(null)}
                className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-bg-card border border-border rounded-full flex items-center justify-center text-text-muted hover:text-danger"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          )}

          {/* Nom + boutons IA */}
          <div className="flex gap-2">
            <div className="flex-1">
              {field('meal_name', 'Repas', '2 œufs, 100g de riz, salade…')}
            </div>
            <div className="flex items-end gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) estimateFromPhoto(f); e.target.value = ''; }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={photoLoading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-bg-surface hover:bg-bg-hover border border-border text-text-secondary text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {photoLoading
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Camera className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={estimateWithAI}
                disabled={aiLoading || !form.meal_name.trim()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent hover:bg-accent-light text-white text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {aiLoading
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Sparkles className="w-3.5 h-3.5" />}
                IA
              </button>
            </div>
          </div>

          {/* Macros */}
          <div className="grid grid-cols-4 gap-2">
            {field('calories', 'Kcal', '450')}
            {field('protein_g', 'Prot. (g)', '35')}
            {field('carbs_g', 'Gluc. (g)', '60')}
            {field('fat_g', 'Lip. (g)', '12')}
          </div>

          <button
            onClick={submit}
            disabled={submitting || !form.meal_name.trim()}
            className="w-full bg-accent hover:bg-accent-light text-white font-medium py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Ajouter'}
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-border hover:border-accent/50 rounded-xl text-sm text-text-muted hover:text-accent transition-colors"
        >
          <Plus className="w-4 h-4" />
          Ajouter un repas
        </button>
      )}

      {/* Liste des repas */}
      {logs.length > 0 ? (
        <div className="bg-bg-card border border-border rounded-xl divide-y divide-border">
          {logs
            .sort((a, b) => new Date(a.logged_at).getTime() - new Date(b.logged_at).getTime())
            .map(log => (
              <div key={log.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary truncate">{log.meal_name}</p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {new Date(log.logged_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    {log.calories != null && (
                      <span className="ml-2 text-text-secondary">
                        {log.calories} kcal
                        {log.protein_g != null && ` · P${log.protein_g}g`}
                        {log.carbs_g != null && ` · G${log.carbs_g}g`}
                        {log.fat_g != null && ` · L${log.fat_g}g`}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  onClick={() => deleteLog(log.id)}
                  className="ml-3 p-1.5 text-text-muted hover:text-danger transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
        </div>
      ) : (
        <p className="text-center text-sm text-text-muted py-4">Aucun repas enregistré ce jour</p>
      )}
    </div>
  );
}
