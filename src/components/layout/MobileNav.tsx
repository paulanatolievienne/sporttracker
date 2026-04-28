'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LayoutDashboard, Utensils, Dumbbell, CalendarDays, Bot } from 'lucide-react';

const items = [
  { href: '/dashboard', label: 'Accueil',  icon: LayoutDashboard },
  { href: '/nutrition', label: 'Nutri',    icon: Utensils },
  { href: '/chat',      label: 'Coach',    icon: Bot,             primary: true },
  { href: '/training',  label: 'Sport',    icon: Dumbbell },
  { href: '/calendar',  label: 'Agenda',   icon: CalendarDays },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-bg-surface border-t border-border z-50">
      <div className="flex items-center justify-around px-2 py-2 safe-area-bottom">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));

          if (primary) {
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1 -mt-4"
              >
                <div className={cn(
                  'w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-all',
                  active
                    ? 'bg-violet-500 shadow-violet-500/40'
                    : 'bg-violet-600 shadow-violet-600/30 hover:bg-violet-500'
                )}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <span className={cn(
                  'text-[10px] font-semibold',
                  active ? 'text-violet-400' : 'text-violet-500'
                )}>
                  {label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                active ? 'text-accent-light' : 'text-text-muted'
              )}
            >
              <Icon className="w-5 h-5" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
