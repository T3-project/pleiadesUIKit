import { fileURLToPath } from 'node:url';

const packages = ['design', 'theme', 'ui', 'desktop', 'editor'];
const source = (name, file) => fileURLToPath(new URL(`../packages/${name}/src/${file}`, import.meta.url));

export const sdkAlias = {
  '@pleiades/theme/tauri': source('theme', 'tauri.ts'),
  ...Object.fromEntries(
    packages.slice(1).map(name => [`@pleiades/${name}/styles.css`, source(name, 'styles.css')]),
  ),
  ...Object.fromEntries(packages.map(name => [`@pleiades/${name}`, source(name, 'index.ts')])),
};
