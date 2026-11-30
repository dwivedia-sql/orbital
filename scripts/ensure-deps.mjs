// Runs before `npm run demo` and `npm run dev`.
//
// After a `git pull` that adds a package, the app fails to build until
// `npm install` runs. This script compares what package-lock.json expects with
// what is actually in node_modules, and installs only when something is
// missing or out of date. When everything matches it does nothing, so it never
// touches the network at a venue with no internet.

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const wanted = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });

const outOfDate = wanted.filter((name) => {
  const file = `node_modules/${name}/package.json`;
  if (!existsSync(file)) return true;
  const expected = lock.packages?.[`node_modules/${name}`]?.version;
  return expected !== undefined && JSON.parse(readFileSync(file, 'utf8')).version !== expected;
});

if (outOfDate.length > 0) {
  console.log(`Installing packages that are missing or out of date: ${outOfDate.join(', ')}`);
  try {
    execSync('npm install --no-audit --no-fund', { stdio: 'inherit' });
  } catch {
    console.error('\nCould not install packages. Connect to the internet and run: npm install');
    process.exit(1);
  }
}
