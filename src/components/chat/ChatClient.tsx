'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, RefreshCw, Zap, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CoachOnboarding, type CoachProfile } from './CoachOnboarding';

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
};

const SUGGESTIONS = [
  'Analyse mes données de cette semaine',
  'Devrais-je faire une séance intense aujourd\'hui ?',
  'Mon HRV est-il bon ?',
  'Comment optimiser ma récupération ?',
  'Conseils pour améliorer mon sommeil',
  'Quel est mon état de forme actuel ?',
];

function CoachAvatar({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const s = size === 'md' ? 'w-10 h-10 text-sm' : 'w-7 h-7 text-xs';
  return (
    <div className={cn(
      'rounded-full flex items-center justify-center shrink-0 font-bold text-white',
      'bg-gradient-to-br from-violet-500 to-violet-700',
      s
    )}>
      C
    </div>
  );
}

function renderMarkdown(text: string): React.ReactNode {
  // Split on bold (**) and italic (*) markers, preserve them as tokens
  return text.split('\n').map((line, li, arr) => {
    const parts = line.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
    return (
      <span key={li}>
        {parts.map((part, pi) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
            return <strong key={pi}>{part.slice(2, -2)}</strong>;
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
            return <em key={pi}>{part.slice(1, -1)}</em>;
          return <span key={pi}>{part}</span>;
        })}
        {li < arr.length - 1 && <br />}
      </span>
    );
  });
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';
  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] bg-violet-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm leading-relaxed">
          <div className="whitespace-pre-wrap">{msg.content}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-2.5 items-end">
      <CoachAvatar size="sm" />
      <div className="max-w-[80%] bg-bg-card border border-border text-text-primary rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm leading-relaxed">
        {!msg.content && msg.streaming && (
          <span className="flex items-center gap-1 h-5">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '300ms' }} />
          </span>
        )}
        {msg.content && (
          <div>
            {renderMarkdown(msg.content)}
            {msg.streaming && (
              <span className="inline-block w-0.5 h-4 bg-violet-400 animate-pulse ml-0.5 align-middle" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DateSeparator({ date }: { date: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="flex-1 h-px bg-border" />
      <span className="text-[10px] text-text-muted px-2">{date}</span>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

export function ChatClient() {
  const [profile, setProfile] = useState<CoachProfile | null | 'loading'>('loading');
  const [messages, setMessages] = useState<Message[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load profile + history simultaneously
  useEffect(() => {
    Promise.all([
      fetch('/api/profile').then(r => r.json()),
      fetch('/api/chat/history').then(r => r.json()),
    ]).then(([profileData, historyData]) => {
      setProfile(profileData.profile ?? null);
      const historical: Message[] = (historyData.messages ?? []).map((m: any) => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));
      setMessages(historical);
      setHistoryCount(historical.length);
      setHistoryLoaded(true);
    }).catch(() => {
      setProfile(null);
      setHistoryLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (historyLoaded) {
      bottomRef.current?.scrollIntoView({ behavior: 'instant' });
    }
  }, [historyLoaded]);

  useEffect(() => {
    if (loading) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleOnboardingComplete = (p: CoachProfile) => {
    setProfile(p);
    setMessages([]);
    setHistoryLoaded(true);
  };

  const saveMessages = async (msgs: { role: string; content: string }[]) => {
    await fetch('/api/chat/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: msgs }),
    });
  };

  const send = async (text: string) => {
    if (!text.trim() || loading) return;
    setInput('');
    setLoading(true);

    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: text };
    const assistantMsg: Message = { id: crypto.randomUUID(), role: 'assistant', content: '', streaming: true };

    setMessages(prev => [...prev, userMsg, assistantMsg]);

    // Build history for API — exclude streaming/empty messages
    const history = [...messages, userMsg]
      .filter(m => m.content.trim() !== '')
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        content: m.content,
      }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Erreur ${res.status}`);
      }
      if (!res.body) throw new Error('Pas de réponse du serveur');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setMessages(prev =>
          prev.map(m => m.id === assistantMsg.id ? { ...m, content: full } : m)
        );
      }

      setMessages(prev =>
        prev.map(m => m.id === assistantMsg.id ? { ...m, content: full, streaming: false } : m)
      );

      // Persist both messages to DB
      await saveMessages([
        { role: 'user', content: text },
        { role: 'assistant', content: full },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur inconnue';
      setMessages(prev =>
        prev.map(m => m.id === assistantMsg.id
          ? { ...m, content: `Erreur : ${msg}`, streaming: false }
          : m
        )
      );
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const clearHistory = async () => {
    if (!confirmClear) { setConfirmClear(true); setTimeout(() => setConfirmClear(false), 3000); return; }
    await fetch('/api/chat/history', { method: 'DELETE' });
    setMessages([]);
    setHistoryCount(0);
    setConfirmClear(false);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  // Insert separators: "Session précédente" before history, "Maintenant" at the boundary
  type Separator = { type: 'separator'; date: string; id: string };
  const messagesWithDates = messages.reduce<(Message | Separator)[]>((acc, msg, i) => {
    if (i === 0 && historyCount > 0) {
      acc.push({ type: 'separator', date: 'Session précédente', id: 'sep-history' });
    }
    if (i === historyCount && historyCount > 0 && i < messages.length) {
      acc.push({ type: 'separator', date: 'Maintenant', id: 'sep-now' });
    }
    acc.push(msg);
    return acc;
  }, []);

  if (profile === 'loading' || !historyLoaded) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex gap-1">
          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    );
  }

  if (profile === null) return <CoachOnboarding onComplete={handleOnboardingComplete} />;

  const hasMessages = messages.length > 0;
  const prenom = (profile as CoachProfile).prenom;

  return (
    <div className="flex flex-col h-full max-w-2xl mx-auto w-full px-4 lg:px-6">

      {/* Header coach */}
      <div className="flex items-center justify-between py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <CoachAvatar size="md" />
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 border-2 border-bg-base rounded-full" />
          </div>
          <div>
            <h1 className="text-base font-bold text-text-primary leading-tight">Coach IA</h1>
            <p className="text-xs text-green-400 font-medium">En ligne · Performance &amp; Endurance</p>
          </div>
        </div>
        {hasMessages && (
          <button
            onClick={clearHistory}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors',
              confirmClear
                ? 'text-red-400 bg-red-500/10 hover:bg-red-500/20'
                : 'text-text-muted hover:text-text-secondary hover:bg-bg-hover'
            )}
            title="Effacer tout l'historique"
          >
            {confirmClear ? (
              <><Trash2 className="w-3.5 h-3.5" /> Confirmer ?</>
            ) : (
              <><RefreshCw className="w-3.5 h-3.5" /> Nouvelle conv.</>
            )}
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto pr-1">
        <div className="flex flex-col justify-end min-h-full py-4 space-y-3">

          {/* Empty state */}
          {!hasMessages && (
            <div className="space-y-3">
              <MessageBubble msg={{
                id: 'welcome',
                role: 'assistant',
                content: `Salut ${prenom} ! Content de te retrouver. Je lis tes données Garmin en temps réel — dis-moi comment tu te sens, ou pose-moi n'importe quelle question.`,
              }} />
              <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUGGESTIONS.map(s => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-bg-card border border-border text-xs text-text-secondary hover:border-violet-500/50 hover:text-text-primary hover:bg-violet-500/5 transition-all"
                  >
                    <Zap className="w-3 h-3 inline mr-1.5 text-violet-400" />
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messagesWithDates.map(item => (
            'type' in item
              ? <DateSeparator key={item.id} date={item.date} />
              : <MessageBubble key={item.id} msg={item as Message} />
          ))}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Suggestions contextuelles */}
      {hasMessages && !loading && (
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar shrink-0">
          {SUGGESTIONS.slice(0, 3).map(s => (
            <button
              key={s}
              onClick={() => send(s)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-bg-surface border border-border text-xs text-text-secondary hover:border-violet-500/50 hover:text-text-primary transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Zone de saisie */}
      <div className="flex items-end gap-2 pb-4 shrink-0">
        <div className="flex-1 bg-bg-card border border-border rounded-2xl flex items-end gap-2 px-4 py-2.5 focus-within:border-violet-500/70 transition-colors">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Dis-moi comment tu te sens..."
            rows={1}
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted resize-none focus:outline-none max-h-32"
            style={{ fieldSizing: 'content' } as React.CSSProperties}
            disabled={loading}
          />
        </div>
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          className="w-10 h-10 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 shadow-lg shadow-violet-600/20"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
