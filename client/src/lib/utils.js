import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function firstName(name = '') {
  return name.trim().split(/\s+/)[0] ?? '';
}
