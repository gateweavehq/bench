import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  output: 'static',
  site: 'https://race.example.com',
  integrations: [
    starlight({
      title: 'Race Docs',
      sidebar: [
        { label: 'Start', items: [
          { label: 'Welcome', slug: 'index' },
          { label: 'Community rules', slug: 'community-rules' },
        ]},
        { label: 'Guard', items: [{ autogenerate: { directory: 'guard' } }] },
        { label: 'Track', items: [{ autogenerate: { directory: 'track' } }] },
        { label: 'Agents', items: [{ autogenerate: { directory: 'agents' } }] },
      ],
    }),
  ],
});
