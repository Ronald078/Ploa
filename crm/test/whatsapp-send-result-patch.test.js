'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { patchSource } = require('../tools/patch-whatsapp-send-result');

const original = `const [msgPromise, sendMsgResultPromise] = window
            .require('WAWebSendMsgChatAction')
            .addAndSendMsgToChat(chat, message);
        await msgPromise;

        if (options.waitUntilMsgSent) await sendMsgResultPromise;

        return window
            .require('WAWebCollections')
            .Msg.get(newMsgKey._serialized || newMsgKey.$1);`;

test('patch retorna o modelo e transforma status diferente de OK em rejeição', () => {
  const result = patchSource(original);
  assert.equal(result.changed, true);
  assert.match(result.source, /const msg = await msgPromise/);
  assert.match(result.source, /result\?\.messageSendResult !== SendMsgResult\.OK/);
  assert.match(result.source, /Message was not sent:/);
  assert.match(result.source, /msg \|\|/);
});

test('patch pode ser aplicado novamente sem alterar a versão já corrigida', () => {
  const once = patchSource(original).source;
  const twice = patchSource(once);
  assert.equal(twice.changed, false);
  assert.equal(twice.source, once);
});

test('patch falha fechado se a versão da biblioteca tiver estrutura desconhecida', () => {
  assert.throws(() => patchSource('código desconhecido'), /estrutura diferente/);
});
