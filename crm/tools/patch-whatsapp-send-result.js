'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const OLD_SEND_BLOCK = /const \[msgPromise, sendMsgResultPromise\] = window\s+\.require\('WAWebSendMsgChatAction'\)\s+\.addAndSendMsgToChat\(chat, message\);\s+await msgPromise;\s+if \(options\.waitUntilMsgSent\) await sendMsgResultPromise;\s+return window\s+\.require\('WAWebCollections'\)\s+\.Msg\.get\(newMsgKey\._serialized \|\| newMsgKey\.\$1\);/;

const FIXED_SEND_BLOCK = `const [msgPromise, sendMsgResultPromise] = window
            .require('WAWebSendMsgChatAction')
            .addAndSendMsgToChat(chat, message);
        const msg = await msgPromise;

        if (options.waitUntilMsgSent) {
            const { SendMsgResult } = window.require('WAWebSendMsgResultAction');
            const result = await sendMsgResultPromise;
            if (result?.messageSendResult !== SendMsgResult.OK) {
                throw new Error('Message was not sent: ' + result?.messageSendResult);
            }
        }

        return (
            msg ||
            window
                .require('WAWebCollections')
                .Msg.get(newMsgKey._serialized || newMsgKey.$1)
        );`;

function patchSource(source) {
  if (typeof source !== 'string') throw new TypeError('O código da biblioteca precisa ser texto.');
  if (source.includes("window.require('WAWebSendMsgResultAction')") && source.includes('Message was not sent:')) {
    return { source, changed: false };
  }
  const matches = source.match(OLD_SEND_BLOCK);
  if (!matches || matches.length !== 1) {
    throw new Error('A versão instalada da whatsapp-web.js tem uma estrutura diferente; o patch seguro não foi aplicado.');
  }
  return { source: source.replace(OLD_SEND_BLOCK, FIXED_SEND_BLOCK), changed: true };
}

async function applyPatch(root = ROOT) {
  const packageRoot = path.join(root, 'node_modules', 'whatsapp-web.js');
  const manifest = JSON.parse(await fs.readFile(path.join(packageRoot, 'package.json'), 'utf8'));
  const target = path.join(packageRoot, 'src', 'util', 'Injected', 'Utils.js');
  const source = await fs.readFile(target, 'utf8');
  if (manifest.version !== '1.34.8'
    && !(source.includes("window.require('WAWebSendMsgResultAction')") && source.includes('Message was not sent:'))) {
    throw new Error(`Patch previsto para whatsapp-web.js 1.34.8; versão encontrada: ${manifest.version}.`);
  }
  const result = patchSource(source);
  if (result.changed) await fs.writeFile(target, result.source, 'utf8');
  return { version: manifest.version, changed: result.changed, target };
}

if (require.main === module) {
  applyPatch().then(result => {
    console.log(result.changed
      ? `Correção de resultado de envio aplicada à whatsapp-web.js ${result.version}.`
      : `Correção de resultado de envio já presente na whatsapp-web.js ${result.version}.`);
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { applyPatch, patchSource };
