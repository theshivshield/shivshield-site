// Articles and free resources, shared by the listing pages, the home page and related links.
import { getCollection, type CollectionEntry } from 'astro:content';
import { platforms } from '../data/content';

export type Article = CollectionEntry<'articles'>;
export type Resource = CollectionEntry<'resources'>;

export const RESOURCE_KINDS = {
  'interview-questions': { label: 'Interview questions', anchor: 'interview-questions', blurb: 'Questions hiring managers ask, with model answers and scenario questions.' },
  'cheat-sheet': { label: 'Cheat sheets', anchor: 'cheat-sheets', blurb: 'One-page references for the components, commands and checks you use every day.' },
  guide: { label: 'Career and lab guides', anchor: 'guides', blurb: 'Roadmaps, certifications and how to build a home lab.' },
  glossary: { label: 'Glossary', anchor: 'glossary', blurb: 'Identity security terms explained in plain English.' },
} as const;

export const topicLabel = (id: string) => platforms.find((p) => p.id === id)?.short ?? 'Identity security';

export async function allArticles(): Promise<Article[]> {
  return (await getCollection('articles', ({ data }) => !data.draft)).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function allResources(): Promise<Resource[]> {
  const order = (r: Resource) => {
    const i = platforms.findIndex((p) => p.id === r.data.platform);
    return i === -1 ? 99 : i;
  };
  return (await getCollection('resources', ({ data }) => !data.draft)).sort((a, b) => order(a) - order(b) || a.data.title.localeCompare(b.data.title));
}

export const iso = (d: Date) => d.toISOString().slice(0, 10);

export function readingMinutes(body: string | undefined): number {
  const words = (body || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/** Same-platform items first, then general ones, excluding the current page. */
export function pickRelated<T extends { id: string; data: { platform: string } }>(items: T[], current: { id: string; platform: string }, n = 3): T[] {
  const others = items.filter((i) => i.id !== current.id);
  const same = others.filter((i) => i.data.platform === current.platform);
  const general = others.filter((i) => i.data.platform === 'general' && current.platform !== 'general');
  const rest = others.filter((i) => !same.includes(i) && !general.includes(i));
  return [...same, ...general, ...rest].slice(0, n);
}
