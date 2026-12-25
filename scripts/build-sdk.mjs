import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

execFileSync(process.execPath, ['scripts/generate-tokens.mjs', '--check'], { stdio: 'inherit' });
const tsc = join('node_modules', 'typescript', 'bin', 'tsc');
for (const name of ['design', 'theme', 'ui', 'desktop', 'editor']) {
  const directory = join('packages', name);
  execFileSync(process.execPath, [tsc, '-p', join(directory, 'tsconfig.json')], { stdio: 'inherit' });
  copyFileSync('LICENSE', join(directory, 'dist', 'LICENSE'));
  const source = join(directory, 'src');
  for (const file of readdirSync(source, { recursive: true })) {
    if (!file.endsWith('.css')) continue;
    const target = join(directory, 'dist', file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(source, file), target);
  }
}
