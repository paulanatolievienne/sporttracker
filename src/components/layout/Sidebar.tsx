'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Utensils,
  Dumbbell,
  Moon,
  CheckSquare,
  BarChart2,
  Settings,
  Activity,
  Upload,
  FileText,
  Bot,
  Scale,
  CalendarDays,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

const secondaryItems = [
  { href: '/dashboard',  label: 'Dashboard',      icon: LayoutDashboard },
  { href: '/report',     label: 'Rapport',         icon: FileText },
  { href: '/nutrition',  label: 'Nutrition',       icon: Utensils },
  { href: '/weight',     label: 'Poids',           icon: Scale },
  { href: '/training',   label: 'Entraînements',   icon: Dumbbell },
  { href: '/calendar',   label: 'Calendrier',      icon: CalendarDays },
  { href: '/sleep',      label: 'Sommeil',         icon: Moon },
  { href: '/habits',     label: 'Habitudes',       icon: CheckSquare },
  { href: '/stats',      label: 'Stats',           icon: BarChart2 },
  { href: '/import',     label: 'Import',          icon: Upload },
  { href: '/settings',   label: 'Réglages',        icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const coachActive = pathname === '/chat';

  return (
    <aside className="hidden lg:flex flex-col w-56 shrink-0 bg-bg-surface border-r border-border h-screen sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b border-border">
        <div className="w-7 h-7 bg-accent rounded-lg flex items-center justify-center">
          <Activity className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-text-primary text-sm">Sport Tracker</span>
      </div>

      {/* Coach IA — item principal */}
      <div className="px-2 pt-3 pb-2">
        <Link
          href="/chat"
          className={cn(
            'flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all',
            coachActive
              ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/30'
              : 'bg-violet-600/10 text-violet-400 hover:bg-violet-600/20 hover:text-violet-300 border border-violet-500/20'
          )}
        >
          <div className={cn(
            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
            coachActive ? 'bg-white/20' : 'bg-violet-600/20'
          )}>
            <Bot className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div>Coach IA</div>
            <div className={cn(
              'text-[10px] font-normal flex items-center gap-1',
              coachActive ? 'text-violet-200' : 'text-violet-500'
            )}>
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
              En ligne
            </div>
          </div>
        </Link>
      </div>

      <div className="mx-4 border-t border-border mb-1" />

      {/* Nav secondaire */}
      <nav className="flex-1 px-2 py-1 space-y-0.5 overflow-y-auto">
        {secondaryItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-accent/10 text-accent-light'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Theme toggle */}
      <div className="px-2 pb-3 border-t border-border pt-3">
        <ThemeToggle />
      </div>
    </aside>
  );
}
