import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, startOfDay, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date, fmt = 'dd MMM yyyy') {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, fmt, { locale: fr });
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatPace(secondsPerKm: number): string {
  const m = Math.floor(secondsPerKm / 60);
  const s = secondsPerKm % 60;
  return `${m}:${String(s).padStart(2, '0')}/km`;
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${meters} m`;
}

export function dateRange(days: number): string[] {
  return Array.from({ length: days }, (_, i) =>
    format(subDays(startOfDay(new Date()), days - 1 - i), 'yyyy-MM-dd')
  );
}

export function toLocalDateString(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function statusColor(value: number, goodThreshold: number, badThreshold: number, higherIsBetter = true) {
  if (higherIsBetter) {
    if (value >= goodThreshold) return 'text-success';
    if (value >= badThreshold) return 'text-warning';
    return 'text-danger';
  } else {
    if (value <= goodThreshold) return 'text-success';
    if (value <= badThreshold) return 'text-warning';
    return 'text-danger';
  }
}
