import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const platformEnum = z.enum(['idira', 'beyondtrust', 'sailpoint', 'okta', 'entra']);
const topicEnum = z.enum(['idira', 'beyondtrust', 'sailpoint', 'okta', 'entra', 'general']);

/** Public articles at /articles. */
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().min(5).max(110),
    description: z.string().min(20).max(220),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    platform: topicEnum.default('general'),
    author: z.string().default('ShivShield'),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

/** Free resource library at /resources: interview questions, cheat sheets, guides, glossary. */
const resources = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/resources' }),
  schema: z.object({
    title: z.string().min(5).max(110),
    description: z.string().min(20).max(220),
    kind: z.enum(['interview-questions', 'cheat-sheet', 'guide', 'glossary']),
    platform: topicEnum.default('general'),
    updated: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

/** Learning notes for each course module (students only, except module 1 previews). */
const lessons = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/lessons' }),
  schema: z.object({
    platform: platformEnum,
    module: z.number().int().positive(),
    title: z.string(),
    summary: z.string().min(20).max(260),
    objectives: z.array(z.string()).min(1),
    free: z.boolean().default(false),
  }),
});

/** Practice lab documentation for each course module. */
const labs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/labs' }),
  schema: z.object({
    platform: platformEnum,
    module: z.number().int().positive(),
    title: z.string(),
    summary: z.string().min(20).max(260),
    labMinutes: z.number().int().positive(),
    environment: z.array(z.string()).default([]),
  }),
});

export const collections = { articles, resources, lessons, labs };
