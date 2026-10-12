import type { APIContext } from 'astro';
import { InputError } from './http';
import { platforms } from '../data/content';

/** Only admins (listed in the ADMIN_EMAILS secret) may use studio routes. */
export function requireAdmin(context: APIContext) {
  const user = context.locals.user;
  if (!user) throw new InputError('signin');
  if (user.role !== 'admin') throw new InputError('forbidden');
  return user;
}

export function parseModule(platformId: string, moduleRaw: string): { platformId: string; module: number } {
  const platform = platforms.find((p) => p.id === platformId);
  const module = Number(moduleRaw);
  if (!platform || !Number.isInteger(module) || module < 1 || module > platform.curriculum.length) throw new InputError('invalid_option');
  return { platformId, module };
}
