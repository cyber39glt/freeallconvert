// "npm run test:e2e": builds the site with the address the tests expect, then runs them.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, SITE_URL: 'https://example.com' };
const step = (command) => spawnSync(command, { cwd: root, env, stdio: 'inherit', shell: true }).status ?? 1;

process.exitCode = step('npm run build') || step('node tests/e2e/run-all.mjs');
