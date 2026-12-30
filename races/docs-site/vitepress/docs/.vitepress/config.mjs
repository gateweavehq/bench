import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitepress';

const tree = JSON.parse(readFileSync(new URL('../sidebar.json', import.meta.url), 'utf8'));
const items = (list) => list.map(({ slug, title }) => ({ text: title, link: `/${slug}` }));

export default defineConfig({
  title: 'Race Docs',
  description: 'Race input.',
  appearance: true,
  ignoreDeadLinks: true,
  themeConfig: {
    search: { provider: 'local' },
    sidebar: [
      { text: 'Start', collapsed: false, items: items(tree._root) },
      { text: 'Agents', collapsed: false, items: items(tree.agents) },
      { text: 'Guard', collapsed: false, items: items(tree.guard) },
      { text: 'Track', collapsed: false, items: items(tree.track) },
    ],
  },
});
