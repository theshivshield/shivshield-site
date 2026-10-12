import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(5).max(110),
    description: z.string().min(20).max(200),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    platform: z.enum(['idira', 'beyondtrust', 'sailpoint', 'okta', 'entra', 'general']).default('general'),
    author: z.string().default('ShivShield'),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
