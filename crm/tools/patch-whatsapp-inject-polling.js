'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const DEBUG_WAIT = ".waitForFunction('window.Debug?.VERSION != undefined',";
const SOCKET_WAIT = 'const needAuthHandle = await this.pupPage.waitForFunction(';

function patchDebugWait(source) {
  const matches = [...source.matchAll(/\.waitForFunction\('window\.Debug\?\.VERSION != undefined', \{[\s\S]*?\}\)/g)];
  if (matches.length !== 1) throw new Error('A espera de versão do WhatsApp Web mudou; o patch seguro não foi aplicado.');
  const block = matches[0][0];
  if (block.includes('polling: 200')) return { source, changed: false };
  if (!block.includes('timeout: authTimeout') || !block.includes('signal: abort.signal')) {
    throw new Error('As opções da espera de versão do WhatsApp Web mudaram; o patch seguro não foi aplicado.');
  }
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const updated = block.replace(
    /(^[ \t]*signal: abort\.signal,?)(\r?\n)([ \t]*)\}\)$/m,
    (_match, signalLine, _lineBreak, closeIndent) => `${signalLine}${newline}${signalLine.match(/^[ \t]*/)[0]}polling: 200,${newline}${closeIndent}})`,
  );
  if (updated === block) throw new Error('Não foi possível ajustar o monitoramento da versão do WhatsApp Web.');
  return { source: source.replace(block, updated), changed: true };
}

function patchSocketWait(source) {
  const start = source.indexOf(SOCKET_WAIT);
  if (start < 0) throw new Error('A espera de autenticação do WhatsApp Web mudou; o patch seguro não foi aplicado.');
  const tail = source.slice(start);
  const oldPattern = /(\r?\n)([ \t]*)\{ timeout: authTimeout \},(\r?\n)([ \t]*)\);/g;
  const fixedPattern = /(\r?\n)([ \t]*)\{ timeout: authTimeout, polling: 200 \},(\r?\n)([ \t]*)\);/g;
  const oldMatches = [...tail.matchAll(oldPattern)];
  const fixedMatches = [...tail.matchAll(fixedPattern)];
  if (fixedMatches.length === 1 && oldMatches.length === 0) return { source, changed: false };
  if (oldMatches.length !== 1 || fixedMatches.length !== 0) {
    throw new Error('As opções da espera de autenticação do WhatsApp Web mudaram; o patch seguro não foi aplicado.');
  }
  const match = oldMatches[0];
  const replacement = `${match[1]}${match[2]}{ timeout: authTimeout, polling: 200 },${match[3]}${match[4]});`;
  const absoluteStart = start + match.index;
  return {
    source: source.slice(0, absoluteStart) + replacement + source.slice(absoluteStart + match[0].length),
    changed: true,
  };
}

function patchSource(source) {
  if (typeof source !== 'string') throw new TypeError('O código da biblioteca precisa ser texto.');
  if (!source.includes(DEBUG_WAIT) || !source.includes(SOCKET_WAIT)) {
    throw new Error('A versão instalada da whatsapp-web.js tem uma estrutura diferente; o patch seguro não foi aplicado.');
  }
  const debug = patchDebugWait(source);
  const socket = patchSocketWait(debug.source);
  return { source: socket.source, changed: debug.changed || socket.changed };
}

async function applyPatch(root = ROOT) {
  const packageRoot = path.join(root, 'node_modules', 'whatsapp-web.js');
  const manifest = JSON.parse(await fs.readFile(path.join(packageRoot, 'package.json'), 'utf8'));
  const target = path.join(packageRoot, 'src', 'Client.js');
  const source = await fs.readFile(target, 'utf8');
  const result = patchSource(source);
  if (manifest.version !== '1.34.8' && result.changed) {
    throw new Error(`Patch previsto para whatsapp-web.js 1.34.8; versão encontrada: ${manifest.version}.`);
  }
  if (result.changed) await fs.writeFile(target, result.source, 'utf8');
  return { version: manifest.version, changed: result.changed, target };
}

if (require.main === module) {
  applyPatch().then(result => {
    console.log(result.changed
      ? `Correção das esperas de inicialização aplicada à whatsapp-web.js ${result.version}.`
      : `Correção das esperas de inicialização já presente na whatsapp-web.js ${result.version}.`);
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { applyPatch, patchSource };
