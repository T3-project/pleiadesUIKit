import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [destination, mode, ...extra] = process.argv.slice(2);
const sdk = fileURLToPath(new URL('../', import.meta.url));
const version = JSON.parse(readFileSync(join(sdk, 'package.json'), 'utf8')).version;
if (!destination || (mode && mode !== '--local') || extra.length) {
  throw new Error('Usage: npm run create-app -- /path/to/new-app [--local]');
}
const output = resolve(destination);
const slug = basename(output);
if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)) {
  throw new Error('Use a lower-case app directory name such as my-editor.');
}
const title = slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const tarball = name => join(sdk, 'artifacts', `pleiades-${name}-${version}.tgz`);
const dependencies = ['design', 'theme', 'ui', 'desktop'];
if (mode === '--local' && dependencies.some(name => !existsSync(tarball(name)))) {
  throw new Error('Run npm run pack:sdk before creating a local app.');
}

// Refuse an existing destination before copying the starter.
mkdirSync(output);
cpSync(join(sdk, 'templates', 'tauri-react'), output, {
  recursive: true,
  filter: path => !['node_modules', 'target', 'dist', 'gen'].includes(basename(path)),
});
const manifestPath = join(output, 'package.json');
const manifest = readJson(manifestPath);
manifest.name = slug;
if (mode === '--local') {
  for (const name of dependencies) manifest.dependencies[`@pleiades/${name}`] = `file:${tarball(name)}`;
  mkdirSync(join(output, 'src-tauri', '.cargo'));
  const lock = readJson(join(sdk, 'package-lock.json'));
  const packages = Object.fromEntries(Object.entries(lock.packages).filter(([path, data]) =>
    path.startsWith('node_modules/') && !data.link,
  ));
  for (const name of dependencies) {
    const sdkPackage = readJson(join(sdk, 'packages', name, 'package.json'));
    const integrity = createHash('sha512').update(readFileSync(tarball(name))).digest('base64');
    packages[`node_modules/@pleiades/${name}`] = {
      version: sdkPackage.version,
      resolved: manifest.dependencies[`@pleiades/${name}`],
      integrity: `sha512-${integrity}`,
      dependencies: sdkPackage.dependencies,
      peerDependencies: sdkPackage.peerDependencies,
    };
  }
  const { name, version, dependencies: direct, devDependencies, engines } = manifest;
  writeJson(join(output, 'package-lock.json'), {
    name, version, lockfileVersion: lock.lockfileVersion, requires: true,
    packages: { '': { name, version, dependencies: direct, devDependencies, engines }, ...packages },
  });
  const crate = join(sdk, 'crates', 'pleiades-desktop');
  writeFileSync(join(output, 'src-tauri', '.cargo', 'config.toml'),
    `[patch.crates-io]\npleiades-desktop = { path = ${JSON.stringify(crate)} }\n`);
}
writeJson(manifestPath, manifest);
const configPath = join(output, 'src-tauri', 'tauri.conf.json');
const config = readJson(configPath);
config.productName = title;
config.app.windows[0].title = title;
config.identifier = `dev.pleiades.${slug}`;
writeJson(configPath, config);
for (const [file, from, to] of [
  ['index.html', 'Pleiades Starter', title],
  ['src-tauri/Cargo.toml', 'name = "pleiades-starter"', `name = "${slug}"`],
  ['src/main.tsx', 'pleiades.starter.', `${config.identifier}.`],
]) {
  const path = join(output, file);
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll(from, to));
}
console.log(output);
