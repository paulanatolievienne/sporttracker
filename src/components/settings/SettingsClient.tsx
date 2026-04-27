'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Pencil, Check, X, Plus, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

type Habit = { id: string; name: string; icon: string; color: string; active: boolean };

type Settings = {
  weekly_km_goal: number;
  weekly_sleep_goal_h: number;
  daily_calorie_goal: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
};

type CoachProfile = {
  prenom?: string;
  age?: string;
  poids?: string;
  sport_principal?: string;
  objectif?: string;
  echeance?: string;
  frequence?: string;
  blessures?: string;
  fiche_etendue?: string;
};

const PRESET_COLORS = [
  '#7c3aed', '#2563eb', '#059669', '#dc2626',
  '#d97706', '#db2777', '#0891b2', '#65a30d',
];

function ColorDot({ color, selected, onClick }: { color: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-6 h-6 rounded-full transition-all hover:scale-110 flex items-center justify-center"
      style={{ backgroundColor: color, outline: selected ? `2px solid ${color}` : 'none', outlineOffset: 2 }}
    >
      {selected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
    </button>
  );
}

export function SettingsClient({
  habits: initialHabits,
  settings: initialSettings,
  coachProfile: initialCoachProfile,
}: {
  habits: Habit[];
  settings: Settings;
  coachProfile: CoachProfile | null;
}) {
  const router = useRouter();
  const [habits, setHabits] = useState<Habit[]>(initialHabits);
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [coachProfile, setCoachProfile] = useState<CoachProfile>(initialCoachProfile ?? {});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // New habit form
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('✅');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [adding, setAdding] = useState(false);

  // Edit state: habitId → draft values
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ name: string; icon: string; color: string }>({
    name: '', icon: '', color: '',
  });

  const saveSettings = async () => {
    setSettingsSaving(true);
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    setSettingsSaving(false);
    if (res.ok) {
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2000);
      router.refresh();
    }
  };

  const saveProfile = async () => {
    setProfileSaving(true);
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: coachProfile }),
    });
    setProfileSaving(false);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  };

  const profileField = (key: keyof CoachProfile, label: string, placeholder: string) => (
    <div key={key}>
      <label className="block text-xs text-text-muted mb-1">{label}</label>
      <input
        type="text"
        value={coachProfile[key] ?? ''}
        onChange={e => setCoachProfile(p => ({ ...p, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full bg-bg-surface border border-border rounded-lg px-3 py-1.5 text-sm text-text-primary focus:outline-none focus:border-violet-500 transition-colors placeholder:text-text-muted"
      />
    </div>
  );

  const addHabit = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    const res = await fetch('/api/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim(), icon: newIcon, color: newColor }),
    });
    const data = await res.json();
    if (data.ok) {
      setHabits(prev => [...prev, data.habit]);
      setNewName('');
      setNewIcon('✅');
      setNewColor(PRESET_COLORS[0]);
      router.refresh();
    }
    setAdding(false);
  };

  const startEdit = (h: Habit) => {
    setEditing(h.id);
    setEditDraft({ name: h.name, icon: h.icon, color: h.color });
  };

  const saveEdit = async (id: string) => {
    const res = await fetch(`/api/habits/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editDraft),
    });
    if (res.ok) {
      setHabits(prev => prev.map(h => h.id === id ? { ...h, ...editDraft } : h));
      setEditing(null);
      router.refresh();
    }
  };

  const toggleActive = async (h: Habit) => {
    const next = !h.active;
    setHabits(prev => prev.map(x => x.id === h.id ? { ...x, active: next } : x));
    await fetch(`/api/habits/${h.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: next }),
    });
    router.refresh();
  };

  const deleteHabit = async (id: string) => {
    setHabits(prev => prev.filter(h => h.id !== id));
    await fetch(`/api/habits/${id}`, { method: 'DELETE' });
    router.refresh();
  };

  const numField = (key: keyof Settings, label: string, unit: string, min = 0, max = 9999) => (
    <div>
      <label className="block text-xs text-text-muted mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          value={settings[key]}
          onChange={e => setSettings(prev => ({ ...prev, [key]: Number(e.target.value) }))}
          className="w-24 bg-bg-surface border border-border rounded-lg px-3 py-1.5 text-sm text-text-primary focus:outline-none focus:border-violet-500 transition-colors"
        />
        <span className="text-xs text-text-muted">{unit}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Réglages</h1>
        <p className="text-sm text-text-secondary mt-1">Personnalise tes objectifs et tes habitudes</p>
      </div>

      {/* ── Goals ─────────────────────────────────────────────────────── */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-4">Objectifs</p>

        <div className="space-y-5">
          <div>
            <p className="text-sm font-medium text-text-secondary mb-3">Entraînement</p>
            <div className="grid grid-cols-2 gap-4">
              {numField('weekly_km_goal', 'Km / semaine', 'km', 0, 500)}
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-sm font-medium text-text-secondary mb-3">Sommeil</p>
            <div className="grid grid-cols-2 gap-4">
              {numField('weekly_sleep_goal_h', 'Sommeil / semaine', 'heures', 0, 100)}
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-sm font-medium text-text-secondary mb-3">Nutrition</p>
            <div className="grid grid-cols-2 gap-4">
              {numField('daily_calorie_goal', 'Calories / jour', 'kcal', 500, 9000)}
              {numField('daily_protein_g', 'Protéines', 'g/j', 0, 500)}
              {numField('daily_carbs_g', 'Glucides', 'g/j', 0, 1000)}
              {numField('daily_fat_g', 'Lipides', 'g/j', 0, 500)}
            </div>
          </div>
        </div>

        <button
          onClick={saveSettings}
          disabled={settingsSaving}
          className={cn(
            'mt-5 px-4 py-2 rounded-lg text-sm font-medium transition-all',
            settingsSaved
              ? 'bg-green-600 text-white'
              : 'bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-50'
          )}
        >
          {settingsSaved ? '✓ Enregistré' : settingsSaving ? 'Sauvegarde…' : 'Enregistrer'}
        </button>
      </div>

      {/* ── Coach Profile ─────────────────────────────────────────────── */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="w-4 h-4 text-violet-400" />
          <p className="text-xs text-text-muted uppercase tracking-wider">Profil Coach IA</p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {profileField('prenom', 'Prénom', 'Ton prénom')}
            {profileField('age', 'Âge', 'Ex : 19')}
            {profileField('poids', 'Poids (kg)', 'Ex : 57')}
            {profileField('sport_principal', 'Sport principal', 'Ex : Running, Cyclisme…')}
          </div>

          <div className="grid grid-cols-1 gap-3">
            {profileField('objectif', 'Objectif actuel', 'Ex : Préparer marathon, prendre de la masse…')}
            {profileField('echeance', 'Prochaine échéance', 'Ex : 20km Paris le 10 mai 2026')}
            {profileField('frequence', 'Fréquence entraînement', 'Ex : 4 séances par semaine')}
            {profileField('blessures', 'Blessures / limitations', 'Ex : Tendinite rotule, ou Aucune')}
          </div>

          <div className="border-t border-border pt-4">
            <label className="block text-xs text-text-muted mb-1">
              Fiche athlète détaillée
              <span className="ml-2 text-violet-400">— contexte approfondi pour le coach</span>
            </label>
            <textarea
              value={coachProfile.fiche_etendue ?? ''}
              onChange={e => setCoachProfile(p => ({ ...p, fiche_etendue: e.target.value }))}
              placeholder="Colle ici ta fiche athlète complète : morphologie, protocole nutritionnel, programmation sportive, paramètres de discipline, points de vigilance…"
              rows={12}
              className="w-full bg-bg-surface border border-border rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-violet-500 transition-colors placeholder:text-text-muted resize-y font-mono leading-relaxed"
            />
            <p className="text-xs text-text-muted mt-1.5">
              Ce texte est injecté dans chaque conversation avec le coach. Plus c'est détaillé, plus les conseils sont pertinents.
            </p>
          </div>
        </div>

        <button
          onClick={saveProfile}
          disabled={profileSaving}
          className={cn(
            'mt-5 px-4 py-2 rounded-lg text-sm font-medium transition-all',
            profileSaved
              ? 'bg-green-600 text-white'
              : 'bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-50'
          )}
        >
          {profileSaved ? '✓ Enregistré' : profileSaving ? 'Sauvegarde…' : 'Enregistrer le profil'}
        </button>
      </div>

      {/* ── Habits ────────────────────────────────────────────────────── */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-4">Habitudes</p>

        <div className="space-y-1 mb-4">
          {habits.map(h => (
            <div key={h.id} className="flex items-center gap-3 py-2">
              {editing === h.id ? (
                /* Edit row */
                <div className="flex items-center gap-2 flex-1 flex-wrap">
                  <input
                    value={editDraft.icon}
                    onChange={e => setEditDraft(d => ({ ...d, icon: e.target.value }))}
                    className="w-12 bg-bg-surface border border-border rounded-lg px-2 py-1 text-sm text-center focus:outline-none focus:border-violet-500"
                    placeholder="🏃"
                    maxLength={4}
                  />
                  <input
                    value={editDraft.name}
                    onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                    className="flex-1 min-w-[120px] bg-bg-surface border border-border rounded-lg px-3 py-1 text-sm text-text-primary focus:outline-none focus:border-violet-500"
                  />
                  <div className="flex gap-1">
                    {PRESET_COLORS.map(c => (
                      <ColorDot key={c} color={c} selected={editDraft.color === c}
                        onClick={() => setEditDraft(d => ({ ...d, color: c }))} />
                    ))}
                  </div>
                  <button onClick={() => saveEdit(h.id)}
                    className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </button>
                  <button onClick={() => setEditing(null)}
                    className="p-1.5 rounded-lg hover:bg-bg-hover text-text-muted transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                /* Display row */
                <>
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                  <span className="text-sm text-text-primary flex-1">
                    {h.icon} {h.name}
                  </span>
                  <button
                    onClick={() => toggleActive(h)}
                    className={cn(
                      'text-xs px-2 py-0.5 rounded-full border transition-colors',
                      h.active
                        ? 'border-green-600 text-green-500 hover:bg-green-600/10'
                        : 'border-border text-text-muted hover:border-text-muted'
                    )}
                  >
                    {h.active ? 'Actif' : 'Inactif'}
                  </button>
                  <button onClick={() => startEdit(h)}
                    className="p-1.5 rounded-lg hover:bg-bg-hover text-text-muted transition-colors">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteHabit(h.id)}
                    className="p-1.5 rounded-lg hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
          {habits.length === 0 && (
            <p className="text-sm text-text-muted py-4 text-center">Aucune habitude — ajoute-en une ci-dessous</p>
          )}
        </div>

        {/* Add new habit form */}
        <div className="border-t border-border pt-4">
          <p className="text-xs text-text-muted mb-3">Nouvelle habitude</p>
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                value={newIcon}
                onChange={e => setNewIcon(e.target.value)}
                className="w-14 bg-bg-surface border border-border rounded-lg px-2 py-2 text-sm text-center focus:outline-none focus:border-violet-500"
                placeholder="🏃"
                maxLength={4}
              />
              <input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addHabit()}
                className="flex-1 bg-bg-surface border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-violet-500 placeholder:text-text-muted"
                placeholder="Nom de l'habitude…"
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1.5">
                {PRESET_COLORS.map(c => (
                  <ColorDot key={c} color={c} selected={newColor === c}
                    onClick={() => setNewColor(c)} />
                ))}
              </div>
              <button
                onClick={addHabit}
                disabled={adding || !newName.trim()}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium disabled:opacity-50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
