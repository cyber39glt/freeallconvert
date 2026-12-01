// Starts a preview server for the built site, runs each browser test, then stops it.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASE } from './helpers.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { port } = new URL(BASE);
const run = (args, options = {}) => spawn(process.execPath, args, { cwd: root, stdio: 'inherit', ...options });
const finished = (child) => new Promise((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
const isUp = () => fetch(BASE).then((response) => response.ok, () => false);

if (await isUp()) {
  console.error(`Something is already running at ${BASE}. Stop it, or set E2E_BASE_URL to a free port.`);
  process.exit(1);
}

const server = run(['node_modules/astro/bin/astro.mjs', 'preview', '--port', port], { stdio: 'ignore' });
let failed = [];
try {
  for (let attempt = 0; !(await isUp()); attempt += 1) {
    if (attempt > 60 || server.exitCode !== null) throw new Error('The preview server did not start. Run "npm run build" first.');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  for (const suite of ['converters', 'new-tools', 'calculator', 'pdf-tools', 'interface', 'pages']) {
    console.log(`\n=== ${suite}`);
    if ((await finished(run([`tests/e2e/${suite}.mjs`]))) !== 0) failed.push(suite);
  }
} finally {
  server.kill();
}
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nAll browser test suites passed.');
process.exitCode = failed.length ? 1 : 0;
