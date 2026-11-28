'use strict';
// Gera crm/demos-worker/worker.bundle.js (Worker + modelos num arquivo só).
// É esse arquivo que o Ploa sobe na conta Cloudflare de cada empresa. Rode depois de mudar os modelos.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'demos-worker'), out = path.join(dir, '.bundle');
const wrangler = require.resolve('wrangler/bin/wrangler.js', { paths: [path.join(__dirname, '..', '..')] });
const run = spawnSync(process.execPath, [wrangler, 'deploy', '--dry-run', '--outdir', out], { cwd: dir, stdio: 'inherit' });
if (run.status !== 0) process.exit(run.status || 1);
fs.copyFileSync(path.join(out, 'worker.js'), path.join(dir, 'worker.bundle.js'));
fs.rmSync(out, { recursive: true, force: true });
console.log('worker.bundle.js atualizado');
