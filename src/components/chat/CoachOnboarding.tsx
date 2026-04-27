'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CoachProfile = {
  prenom: string;
  age: string;
  poids: string;
  sport_principal: string;
  objectif: string;
  echeance: string;
  frequence: string;
  blessures: string;
};

const STEPS: {
  key: keyof CoachProfile;
  question: string;
  placeholder: string;
  hint?: string;
}[] = [
  {
    key: 'prenom',
    question: "Bonjour ! Je suis ton coach personnel. Avant de commencer, j'ai besoin d'apprendre à te connaître. Comment tu t'appelles ?",
    placeholder: 'Ton prénom...',
  },
  {
    key: 'age',
    question: "Quel âge as-tu ?",
    placeholder: 'Ex : 28',
    hint: 'En années',
  },
  {
    key: 'poids',
    question: "Quel est ton poids actuel ?",
    placeholder: 'Ex : 72',
    hint: 'En kg',
  },
  {
    key: 'sport_principal',
    question: "Quel est ton sport principal ?",
    placeholder: 'Ex : Course à pied, Cyclisme, Triathlon...',
  },
  {
    key: 'objectif',
    question: "Quel est ton objectif principal en ce moment ?",
    placeholder: 'Ex : Préparer un semi-marathon, perdre du poids, améliorer mon endurance...',
  },
  {
    key: 'echeance',
    question: "As-tu une prochaine compétition ou échéance sportive ? Si oui, laquelle et quand ?",
    placeholder: 'Ex : 20km Paris-SaintGermain le 10 mai 2026, ou "Pas d\'échéance prévue"',
  },
  {
    key: 'frequence',
    question: "Combien de séances d'entraînement tu fais par semaine en moyenne ?",
    placeholder: 'Ex : 4 séances par semaine',
  },
  {
    key: 'blessures',
    question: "As-tu des blessures, douleurs récurrentes ou limitations physiques dont je dois tenir compte ?",
    placeholder: 'Ex : Tendinite rotule genou droit, ou "Aucune"',
  },
];

function CoachBubble({ text }: { text: string }) {
  return (
    <div className="flex gap-2.5 items-end">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-violet-700 flex items-center justify-center shrink-0 font-bold text-white text-xs">
        C
      </div>
      <div className="max-w-[80%] bg-bg-card border border-border text-text-primary rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm leading-relaxed">
        {text}
      </div>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] bg-violet-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm">
        {text}
      </div>
    </div>
  );
}

type Props = { onComplete: (profile: CoachProfile) => void };

export function CoachOnboarding({ onComplete }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<CoachProfile>>({});
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ type: 'coach' | 'user'; text: string }[]>([
    { type: 'coach', text: STEPS[0].question },
  ]);
  const [saving, setSaving] = useState(false);

  const currentStep = STEPS[step];

  const handleSend = async () => {
    const value = input.trim();
    if (!value) return;

    const newAnswers = { ...answers, [currentStep.key]: value };
    const newHistory = [
      ...history,
      { type: 'user' as const, text: value },
    ];
    setAnswers(newAnswers);
    setInput('');

    const nextStep = step + 1;

    if (nextStep < STEPS.length) {
      setHistory([...newHistory, { type: 'coach', text: STEPS[nextStep].question }]);
      setStep(nextStep);
    } else {
      // Onboarding complete
      const confirmText = `Parfait ${newAnswers.prenom} ! J'ai tout ce qu'il me faut pour t'accompagner au mieux. On commence !`;
      setHistory([...newHistory, { type: 'coach', text: confirmText }]);
      setSaving(true);

      const profile = newAnswers as CoachProfile;
      try {
        await fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile }),
        });
      } catch {
        // Profile save failed — continue anyway, user can update in settings
      }

      // Short delay so user sees confirmation message before transition
      await new Promise(r => setTimeout(r, 1200));
      onComplete(profile);
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSend();
  };

  const progress = Math.round((step / STEPS.length) * 100);

  return (
    <div className="flex flex-col h-full max-w-2xl mx-auto w-full px-4 lg:px-6">
      {/* Header */}
      <div className="flex items-center justify-between py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-violet-700 flex items-center justify-center font-bold text-white">
              C
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 border-2 border-bg-base rounded-full" />
          </div>
          <div>
            <h1 className="text-base font-bold text-text-primary leading-tight">Coach IA</h1>
            <p className="text-xs text-violet-400 font-medium">Première séance · {step}/{STEPS.length} questions</p>
          </div>
        </div>
        {/* Progress bar */}
        <div className="w-24 h-1.5 bg-bg-hover rounded-full overflow-hidden">
          <div
            className="h-full bg-violet-500 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Conversation */}
      <div className="flex-1 overflow-y-auto pr-1">
        <div className="flex flex-col justify-end min-h-full py-4 space-y-3">
          {history.map((msg, i) =>
            msg.type === 'coach'
              ? <CoachBubble key={i} text={msg.text} />
              : <UserBubble key={i} text={msg.text} />
          )}
        </div>
      </div>

      {/* Input */}
      {!saving && (
        <div className="flex items-center gap-2 pb-4 shrink-0">
          <div className="flex-1 bg-bg-card border border-border rounded-2xl flex items-center gap-2 px-4 py-2.5 focus-within:border-violet-500/70 transition-colors">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder={currentStep.placeholder}
              autoFocus
              className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            {currentStep.hint && (
              <span className="text-xs text-text-muted shrink-0">{currentStep.hint}</span>
            )}
          </div>
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="w-10 h-10 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
