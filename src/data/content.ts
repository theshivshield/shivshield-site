// Loads the editable content in src/content (changed through /admin or by hand) and validates it.
// A bad edit fails the build, so a broken page never goes live.
import { z } from 'astro/zod';
import siteJson from '../content/settings/site.json';
import trainerJson from '../content/settings/trainer.json';
import batchesJson from '../content/settings/batches.json';
import tracksJson from '../content/settings/tracks.json';

const text = z.string().trim();
const optionalUrl = z.union([z.literal(''), z.string().url()]);

const offer = z.object({
  title: text.min(3),
  hours: z.number().int().positive(),
  priceInr: z.number().int().nonnegative(),
  priceUsd: z.number().int().nonnegative(),
  includes: z.array(text).min(1),
});

const platformSchema = z
  .object({
    order: z.number(),
    id: z.string().regex(/^[a-z0-9-]+$/),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: text,
    short: text,
    category: z.enum(['PAM', 'IGA', 'Access management']),
    vendorNote: text,
    tagline: text,
    audience: text,
    intro: text,
    products: z.array(text),
    roles: z.array(text),
    certification: text,
    trainer: z.enum(['alok', 'partner']),
    live: offer.extend({ labHours: z.number().int().nonnegative() }),
    selfPaced: offer,
    entry: z.object({ title: text, priceInr: z.number().int(), priceUsd: z.number().int() }),
    prerequisites: z.array(text),
    labSetup: text,
    curriculum: z
      .array(z.object({ title: text, hours: z.number().positive(), topics: z.array(text), build: text }))
      .min(1),
    faqs: z.array(z.object({ q: text, a: text })),
    related: z.array(z.string()),
  })
  .refine((p) => p.curriculum.reduce((s, m) => s + m.hours, 0) === p.live.hours, {
    message: 'Curriculum module hours must add up to the live course hours',
  });

export type Platform = z.infer<typeof platformSchema>;

const platformFiles = import.meta.glob('../content/platforms/*.json', { eager: true, import: 'default' });
export const platforms: Platform[] = Object.entries(platformFiles)
  .map(([file, data]) => {
    const parsed = platformSchema.safeParse(data);
    if (!parsed.success) throw new Error(`Invalid course file ${file}: ${parsed.error.message}`);
    return parsed.data;
  })
  .sort((a, b) => a.order - b.order);

export const platformById = (id: string) => {
  const p = platforms.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown platform id "${id}"`);
  return p;
};

export const site = z
  .object({
    name: text,
    tagline: text,
    description: text,
    email: z.string().email(),
    whatsapp: z.string().regex(/^(\d{10,15})?$/, 'WhatsApp number: digits only, with country code, e.g. 919812345678'),
    location: text,
    linkedin: optionalUrl,
    youtube: optionalUrl,
    courseStoreUrl: optionalUrl,
    legalName: text,
    grievanceOfficer: text,
    lastPolicyUpdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .parse(siteJson);

export const trainer = z
  .object({
    name: text,
    role: text,
    photo: z.string(),
    years: text,
    linkedin: optionalUrl,
    summary: text,
    certifications: z.array(z.object({ name: text, url: optionalUrl })),
    placeholder: z.boolean(),
  })
  .parse(trainerJson);

const batchSchema = z.object({
  platform: z.string(),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: text,
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  weeks: z.number().int().positive(),
  provisional: z.boolean(),
  seats: z.number().int().positive().optional(),
});
export type Batch = z.infer<typeof batchSchema>;

const batchData = z.object({ batches: z.array(batchSchema), waitlist: z.array(z.string()) }).parse(batchesJson);
batchData.batches.forEach((b) => platformById(b.platform));
// Batches whose start date has passed are left out at build time (site.js also hides them in the browser between builds).
const buildDay = new Date().toISOString().slice(0, 10);
export const batches = [...batchData.batches]
  .filter((b) => b.start >= buildDay)
  .sort((a, b) => a.start.localeCompare(b.start));
export const waitlist = batchData.waitlist;

export const tracks = z
  .object({ tracks: z.array(z.object({ title: text, platforms: z.array(z.string()), summary: text })) })
  .parse(tracksJson).tracks;

export const whatsappLink = (message: string) =>
  site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}` : '/book-demo';

export const nav = [
  { label: 'Courses', href: '/courses' },
  { label: 'Live Batches', href: '/live-batches' },
  { label: 'Corporate', href: '/corporate' },
  { label: 'Resources', href: '/resources' },
  { label: 'About', href: '/about' },
];
