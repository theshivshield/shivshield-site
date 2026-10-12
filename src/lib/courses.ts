// Products, prices and course access. Prices always come from the course files in
// src/content/platforms, never from the browser.
import { getCollection } from 'astro:content';
import { platforms, platformById, type Platform } from '../data/content';

export type ProductKind = 'selfpaced' | 'live';

export interface Product {
  id: string; // e.g. selfpaced-idira
  kind: ProductKind;
  platform: Platform;
  title: string;
  priceInr: number; // rupees
  priceUsd: number; // dollars
  available: boolean;
}

export function productFor(platform: Platform, kind: ProductKind): Product {
  const offer = kind === 'live' ? platform.live : platform.selfPaced;
  return {
    id: `${kind}-${platform.id}`,
    kind,
    platform,
    title: offer.title,
    priceInr: offer.priceInr,
    priceUsd: offer.priceUsd,
    // Live seats for partner-taught courses open only once a trainer and date are confirmed.
    available: kind === 'selfpaced' || platform.trainer === 'alok',
  };
}

export function findProduct(id: string): Product | null {
  const m = /^(selfpaced|live)-([a-z0-9-]+)$/.exec(id);
  if (!m) return null;
  const platform = platforms.find((p) => p.id === m[2]);
  return platform ? productFor(platform, m[1] as ProductKind) : null;
}

export const allProducts = () => platforms.flatMap((p) => [productFor(p, 'selfpaced'), productFor(p, 'live')]);

/** Amount in minor units (paise or cents) for the payment provider. */
export function minorAmount(product: Product, currency: 'INR' | 'USD'): number {
  return Math.round((currency === 'INR' ? product.priceInr : product.priceUsd) * 100);
}

export function formatMinor(amount: number, currency: string): string {
  const major = amount / 100;
  return currency === 'INR' ? '₹' + major.toLocaleString('en-IN') : '$' + major.toLocaleString('en-US');
}

// Access ------------------------------------------------------------------------------

export async function enrolledPlatforms(db: D1Database, userId: string): Promise<Map<string, ProductKind[]>> {
  const { results } = await db
    .prepare('SELECT platform, kind FROM enrollments WHERE user_id = ?1 AND revoked_at IS NULL')
    .bind(userId)
    .all<{ platform: string; kind: ProductKind }>();
  const map = new Map<string, ProductKind[]>();
  for (const r of results) map.set(r.platform, [...(map.get(r.platform) ?? []), r.kind]);
  return map;
}

export async function hasAccess(db: D1Database, userId: string, platformId: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM enrollments WHERE user_id = ?1 AND platform = ?2 AND revoked_at IS NULL LIMIT 1')
    .bind(userId, platformId)
    .first();
  return !!row;
}

/** Module 1 of every course is a free preview for any signed-in student. */
export async function canOpenModule(db: D1Database, userId: string, platformId: string, module: number, isAdmin: boolean): Promise<boolean> {
  if (isAdmin) return true;
  const lesson = await getLesson(platformId, module);
  if (lesson?.data.free) return true;
  return hasAccess(db, userId, platformId);
}

// Content -----------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');

export async function getLesson(platformId: string, module: number) {
  const all = await getCollection('lessons');
  return all.find((e) => e.data.platform === platformId && e.data.module === module) ?? null;
}

export async function getLab(platformId: string, module: number) {
  const all = await getCollection('labs');
  return all.find((e) => e.data.platform === platformId && e.data.module === module) ?? null;
}

export async function courseOutline(platformId: string) {
  const platform = platformById(platformId);
  const [lessons, labs] = await Promise.all([getCollection('lessons'), getCollection('labs')]);
  return platform.curriculum.map((m, i) => {
    const n = i + 1;
    const lesson = lessons.find((e) => e.data.platform === platformId && e.data.module === n);
    const lab = labs.find((e) => e.data.platform === platformId && e.data.module === n);
    return {
      n,
      key: pad(n),
      title: m.title,
      hours: m.hours,
      build: m.build,
      free: !!lesson?.data.free,
      hasLesson: !!lesson,
      hasLab: !!lab,
      labMinutes: lab?.data.labMinutes ?? null,
      summary: lesson?.data.summary ?? '',
    };
  });
}

export function readingMinutes(body: string | undefined): number {
  const words = (body || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

// Progress ----------------------------------------------------------------------------

export async function progressFor(db: D1Database, userId: string, platformId?: string) {
  const stmt = platformId
    ? db.prepare('SELECT platform, module, lesson_done_at, lab_done_at FROM progress WHERE user_id = ?1 AND platform = ?2').bind(userId, platformId)
    : db.prepare('SELECT platform, module, lesson_done_at, lab_done_at FROM progress WHERE user_id = ?1').bind(userId);
  const { results } = await stmt.all<{ platform: string; module: number; lesson_done_at: string | null; lab_done_at: string | null }>();
  return results;
}

export function percentComplete(platform: Platform, rows: { platform: string; lesson_done_at: string | null; lab_done_at: string | null }[]): number {
  const total = platform.curriculum.length * 2;
  const done = rows
    .filter((r) => r.platform === platform.id)
    .reduce((s, r) => s + (r.lesson_done_at ? 1 : 0) + (r.lab_done_at ? 1 : 0), 0);
  return total ? Math.round((done / total) * 100) : 0;
}
