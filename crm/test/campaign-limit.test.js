'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { reachedDailyLimit, createProgressWriter } = require('../lib/campaign-progress');

test('limite desativado e limite atingido são distintos', () => {
  for (const limit of [null, 0, undefined]) assert.equal(reachedDailyLimit(limit, 40), false);
  assert.equal(reachedDailyLimit(40, 39), false);
  assert.equal(reachedDailyLimit(40, 40), true);
  assert.equal(reachedDailyLimit(40, 41), true);
});

test('andamento visual recupera EPERM transitório e não prende a fila se persistir', () => {
  let calls = 0, warnings = 0, clock = 1000;
  const waits = [];
  const writer = createProgressWriter({
    save() { if (++calls <= 2) throw new Error('EPERM'); },
    wait: ms => waits.push(ms), now: () => clock,
  });
  assert.equal(writer({ status: 'em_execucao' }), true);
  assert.equal(calls, 3);
  assert.deepEqual(waits, [40, 80]);
  calls = 0;
  const locked = createProgressWriter({
    save() { calls++; throw new Error('EPERM'); }, wait() {},
    now: () => clock, warn() { warnings++; },
  });
  assert.equal(locked({ status: 'em_execucao' }), false);
  assert.equal(locked({ status: 'em_execucao' }), false);
  assert.equal(calls, 3);
  assert.equal(locked({ status: 'limite_diario' }), false);
  assert.equal(calls, 6);
  assert.equal(warnings, 2);
  clock += 1000;
  locked({ status: 'em_execucao' });
  assert.equal(calls, 9);
});

async function runSender(t, { limit = 2, initial = 0, continuous = true,
  lockedFile = '', pause = false, pauseAfterLast = false, counterFailure = false,
  unconfirmedAt = 0, sdkFailureAt = 0, sdkFailureAll = false, noLidAt = 0, lidAvailable = false,
  legacyNoLidPending = false, extraMessages = {} } = {}) {
  const parent = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(parent, 'ploa-limit-test-'));
  t.after(() => {
    const target = fs.realpathSync(root);
    assert.equal(path.dirname(target), parent);
    assert.ok(path.basename(target).startsWith('ploa-limit-test-'));
    fs.rmSync(target, { recursive: true, force: true });
  });
  const source = path.resolve(__dirname, '../../enviar_mensagens_whatsapp.js');
  const result = { sends: [], ipc: [], timers: [], logs: [], destroyed: 0, exits: [], typing: [] };
  const fakeProcess = new EventEmitter();
  Object.assign(fakeProcess, {
    pid: 987654, env: continuous ? { PLOA_CONTINUOUS_AGENT: '1' } : {},
    connected: continuous, stdout: { write() {} },
    send: message => result.ipc.push(message),
    exit: code => { result.exits.push(code); fakeProcess.emit('exit'); },
    kill() { throw Object.assign(new Error('missing'), { code: 'ESRCH' }); },
  });
  fakeProcess.setMaxListeners(100);
  t.after(() => fakeProcess.emit('exit'));
  class Client extends EventEmitter {
    constructor() { super(); this.authStrategy = { destroy: async () => {} }; }
    async initialize() { this.emit('qr', 'fixture-qr'); }
    async inject() {}
    _registerFramenavigatedHandler() {}
    async destroy() { result.destroyed++; }
    async isRegisteredUser() { return true; }
    async getState() { return 'CONNECTED'; }
    async getChatById(id) { return { sendStateTyping: async () => { result.typing.push(id); }, clearState: async () => {} }; }
    async getContactLidAndPhone(userIds) {
      return lidAvailable ? [{ lid: 'resolved-contact@lid', pn: userIds[0] }] : [{}];
    }
    async sendMessage(to, text) {
      result.sends.push({ to, text });
      if (pauseAfterLast && result.sends.length >= limit - initial) pause = true;
      if (result.sends.length === noLidAt) throw Error('No LID for user');
      if (sdkFailureAll || result.sends.length === sdkFailureAt) {
        throw Error('Evaluation failed: Error: Message was not sent: ERROR_UNKNOWN');
      }
      if (result.sends.length === unconfirmedAt) {
        return { ack: 0, id: { _serialized: `fake-${result.sends.length}` } };
      }
      // A fulfilled SDK call alone is not confirmation. Model server ACK 1.
      return { ack: 1, id: { _serialized: `fake-${result.sends.length}` } };
    }
  }
  const bridge = { enabled: true, control: () => pause ? 'pause' : '',
    event: async () => {}, trackSend: (to, text, send) => send(),
    start() {}, close() {}, isBusy: () => false };
  const settings = { messages: { dailyLimit: limit, delayMinSeconds: 0, delayMaxSeconds: 0, ...extraMessages } };
  const fixtureDescriptors = new Set();
  const insideFixture = file => {
    if (typeof file === 'number') { assert.ok(fixtureDescriptors.has(file), 'Descritor fora da fixture'); return; }
    const relative = path.relative(root, path.resolve(file));
    assert.ok(!relative.startsWith('..') && !path.isAbsolute(relative), 'Teste tentou acessar dados fora da pasta temporária');
  };
  const fakeFs = { ...fs,
    existsSync(file) { insideFixture(file); return fs.existsSync(file); },
    readFileSync(file, ...args) { insideFixture(file); return fs.readFileSync(file, ...args); },
    writeFileSync(file, ...args) { insideFixture(file); return fs.writeFileSync(file, ...args); },
    openSync(file, ...args) { insideFixture(file); const fd = fs.openSync(file, ...args); fixtureDescriptors.add(fd); return fd; },
    closeSync(fd) { insideFixture(fd); try { return fs.closeSync(fd); } finally { fixtureDescriptors.delete(fd); } },
    unlinkSync(file) { insideFixture(file); return fs.unlinkSync(file); },
    renameSync(from, to) {
    insideFixture(from); insideFixture(to);
    if (counterFailure && result.sends.length && path.basename(to) === 'contador_diario.json') throw Object.assign(new Error('EPERM: counter blocked'), { code: 'EPERM' });
    if (path.basename(to) === lockedFile) throw Object.assign(new Error('EPERM: locked test file'), { code: 'EPERM' });
    return fs.renameSync(from, to);
  } };
  const rows = Array.from({ length: 5 }, (_, i) => ({ numero: `551198765430${i}`, nome: `Empresa fictícia ${i}`, pais: 'Brasil' }));
  const context = vm.createContext({
    __dirname: root, process: fakeProcess,
    console: Object.fromEntries(['log', 'warn', 'error'].map(key => [key, (...args) => result.logs.push(args.join(' '))])),
    setInterval() { return { unref() {} }; }, clearInterval() {}, clearTimeout(timer) { if (timer) timer.cleared = true; },
    setTimeout(fn, ms) {
      if (!ms) { queueMicrotask(fn); return { unref() {} }; }
      const timer = { fn, ms, cleared: false, unref() {} }; result.timers.push(timer); return timer;
    },
    require(name) {
      if (name === 'fs') return fakeFs;
      if (name.endsWith('/runtime-paths')) return { dataRoot: () => root };
      if (name === 'whatsapp-web.js') return { Client, LocalAuth: class {}, MessageMedia: {} };
      if (name === 'qrcode-terminal') return { generate() {} };
      if (name === 'csv-parse/sync') return { parse: () => rows };
      if (name === 'xlsx') return { readFile: () => ({ SheetNames: ['Leads'], Sheets: { Leads: {} } }), utils: { sheet_to_json: () => rows } };
      if (name.endsWith('/whatsapp-bridge')) return { createWhatsAppBridge: () => bridge };
      if (name.endsWith('/whatsapp-send-confirmation')) {
        const confirmation = require(path.resolve(path.dirname(source), name));
        return { ...confirmation, createSendConfirmation: (client, options) => confirmation.createSendConfirmation(client, { ...options, timeoutMs: 5 }) };
      }
      if (name.endsWith('/operation-settings')) return { DEFAULT_OPERATION_SETTINGS: settings, normalizeOperationSettings: value => value };
      if (name.startsWith('./')) return require(path.resolve(path.dirname(source), name));
      return require(name);
    },
  });
  if (legacyNoLidPending) {
    const numero = rows[0].numero;
    fs.writeFileSync(path.join(root, 'envios_pendentes.json'), JSON.stringify({ [numero]: {
      numero, erro: 'No LID for user', naoRepetirAutomaticamente: true,
      confirmationTracked: true, attemptDay: new Date().toISOString().slice(0, 10),
    } }));
  }
  vm.runInContext(fs.readFileSync(source, 'utf8'), context, { filename: source });
  vm.runInContext(`salvarContadorDiario({data:dataDeHoje(),enviados:${initial}});whatsappPronto=true;campanhaPloa='fake-run';`, context);
  await vm.runInContext('executarFilaAoFicarPronto()', context);
  result.progress = vm.runInContext('({...andamentoExecucaoEnvios})', context);
  result.counter = JSON.parse(fs.readFileSync(path.join(root, 'contador_diario.json'), 'utf8'));
  result.sent = fs.existsSync(path.join(root, 'numeros_enviados.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'numeros_enviados.json'), 'utf8')) : [];
  result.pending = fs.existsSync(path.join(root, 'envios_pendentes.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'envios_pendentes.json'), 'utf8')) : {};
  result.resume=async()=>{
    counterFailure=false;lockedFile='';
    await vm.runInContext('executarFilaAoFicarPronto()',context);
    result.progress=vm.runInContext('({...andamentoExecucaoEnvios})',context);
    result.counter=JSON.parse(fs.readFileSync(path.join(root,'contador_diario.json'),'utf8'));
    result.sent=JSON.parse(fs.readFileSync(path.join(root,'numeros_enviados.json'),'utf8'));
    result.pending=JSON.parse(fs.readFileSync(path.join(root,'envios_pendentes.json'),'utf8'));
    result.alert=JSON.parse(fs.readFileSync(path.join(root,'ALERTA_PERSISTENCIA.json'),'utf8'));
  };
  return result;
}

test('limite conclui campanha com andamento bloqueado, preservando atendimento', async t => {
  const result = await runSender(t, { lockedFile: 'andamento_envios.json', pauseAfterLast: true });
  assert.equal(result.sends.length, 2);
  assert.equal(result.counter.enviados, 2);
  assert.equal(result.progress.status, 'limite_diario');
  assert.equal(result.progress.faltantes, 0);
  assert.equal(result.ipc.filter(item => item.type === 'ploa-campaign-finished' && item.status === 'completed').length, 1);
  assert.equal(result.destroyed, 0);
  assert.equal(result.timers.length, 0);
});

test('limite já atingido conclui mesmo com controle pausado', async t => {
  const result = await runSender(t, { initial: 2, pause: true });
  assert.equal(result.sends.length, 0);
  assert.equal(result.progress.status, 'limite_diario');
  assert.equal(result.ipc.at(-1).status, 'completed');
  assert.equal(result.timers.length, 0);
});

test('execução direta encerra seu navegador ao atingir limite', async t => {
  const result = await runSender(t, { continuous: false });
  assert.equal(result.sends.length, 2);
  assert.equal(result.destroyed, 1);
  assert.deepEqual(result.exits, [0]);
});

test('sem limite percorre todos os contatos fictícios', async t => {
  const result = await runSender(t, { limit: 0 });
  assert.equal(result.sends.length, 5);
  assert.equal(result.progress.status, 'concluida');
  assert.equal(result.ipc.at(-1).status, 'completed');
});

test('envio sem confirmação mantém pendência e a fila avança para o próximo contato', async t => {
  const result = await runSender(t, { limit: 0, unconfirmedAt: 1 });
  assert.equal(result.sends.length, 5);
  assert.equal(result.progress.status, 'concluida');
  assert.equal(result.counter.enviados, 4);
  const pendingNumber = result.sends[0].to.replace(/@c\.us$/, '');
  assert.ok(result.pending[pendingNumber]);
  assert.equal(result.sent.includes(pendingNumber), false);
  assert.equal(result.logs.filter(line => line.includes('avançando para o próximo contato')).length, 1);
});

test('falha explícita do SDK não conta, não repete e a fila avança', async t => {
  const result = await runSender(t, { limit: 0, sdkFailureAt: 1 });
  const failedNumber = result.sends[0].to.replace(/@c\.us$/, '');
  assert.equal(result.sends.length, 5);
  assert.equal(result.counter.enviados, 4);
  assert.equal(result.sent.includes(failedNumber), false);
  assert.equal(result.pending[failedNumber].stage, 'failed');
  assert.equal(result.pending[failedNumber].sdkSendResultCode, 'ERROR_UNKNOWN');
  assert.equal(result.logs.filter(line => line.includes('avançando para o próximo contato')).length, 1);
  assert.ok(result.logs.some(line => line.includes('messageSendResult=ERROR_UNKNOWN')));
});

test('recusas seguidas do servidor pausam a fila em vez de queimar a lista', async t => {
  const result = await runSender(t, { limit: 0, sdkFailureAll: true });
  assert.equal(result.sends.length, 3);
  assert.equal(result.counter.enviados, 0);
  assert.equal(result.progress.status, 'pausada_recusas_servidor');
  assert.match(result.progress.erro, /fila foi pausada/);
  assert.equal(result.ipc.filter(item => item.type === 'ploa-campaign-finished' && item.status === 'error').length, 1);
});

test('recusa isolada do servidor não pausa quando o envio seguinte confirma', async t => {
  const result = await runSender(t, { limit: 0, sdkFailureAt: 2 });
  assert.equal(result.sends.length, 5);
  assert.equal(result.progress.status, 'concluida');
});

test('pausa longa a cada bloco de envios e segue a fila depois', async t => {
  const result = await runSender(t, { limit: 0, extraMessages: { batchSize: 2, batchPauseMinMinutes: 0, batchPauseMaxMinutes: 0 } });
  assert.equal(result.sends.length, 5);
  assert.equal(result.progress.status, 'concluida');
  assert.equal(result.logs.filter(line => line.includes('mensagens enviadas neste bloco')).length, 2);
});

test('mostra digitando antes de cada envio sem alterar o resultado', async t => {
  const result = await runSender(t, { limit: 0, extraMessages: { typingSeconds: 0.0001 } });
  assert.equal(result.sends.length, 5);
  assert.equal(result.typing.length, 5);
  assert.equal(result.counter.enviados, 5);
});

test('sem vínculo LID retornado, não repete o PN e a falha não reserva cota', async t => {
  const result = await runSender(t, { limit: 0, noLidAt: 1 });
  const failedNumber = result.sends[0].to.replace(/@c\.us$/, '');
  assert.equal(result.sends.length, 5);
  assert.equal(result.counter.enviados, 4);
  assert.equal(result.pending[failedNumber].confirmationTracked, false);
  assert.equal(result.pending[failedNumber].stage, 'failed');
  assert.equal(result.logs.some(line => line.includes('vínculo PN/LID validado; tentando pelo LID')), false);
  assert.ok(result.logs.some(line => line.includes('não retornou um vínculo LID válido')));
});

test('com LID e telefone correspondentes, tenta uma vez pelo LID e confirma o ACK', async t => {
  const result = await runSender(t, { limit: 0, noLidAt: 1, lidAvailable: true });
  assert.equal(result.sends[1].to, 'resolved-contact@lid');
  assert.equal(result.counter.enviados, 5);
  assert.equal(result.pending['5511987654300'], undefined);
});

test('falhas LID antigas deixam de reservar cota sem apagar o bloqueio contra repetição', async t => {
  const result = await runSender(t, { limit: 1, legacyNoLidPending: true });
  const failedNumber = '5511987654300';
  assert.equal(result.sends.length, 1);
  assert.equal(result.sends[0].to, '5511987654301@c.us');
  assert.equal(result.counter.enviados, 1);
  assert.equal(result.pending[failedNumber].confirmationTracked, false);
  assert.equal(result.pending[failedNumber].stage, 'failed');
  assert.equal(result.pending[failedNumber].naoRepetirAutomaticamente, true);
});

test('falha no registro protegido de enviados mantém bloqueio, sem concluir ou repetir', async t => {
  const result = await runSender(t, { lockedFile: 'numeros_enviados.json' });
  assert.equal(result.sends.length, 1);
  assert.equal(result.counter.enviados, 0);
  assert.equal(result.progress.status, 'aguardando_persistencia');
  assert.equal(result.ipc.some(item => item.type === 'ploa-campaign-finished'), false);
  assert.ok(result.timers.some(item => item.ms === 60000));
});

test('log auxiliar bloqueado não impede conclusão após limite registrado', async t => {
  const result = await runSender(t, { lockedFile: 'log_envios.json' });
  assert.equal(result.sends.length, 2);
  assert.equal(result.counter.enviados, 2);
  assert.equal(result.ipc.at(-1).status, 'completed');
  assert.equal(result.timers.length, 0);
});

test('fila retoma após contador bloqueado, recupera envio confirmado e conclui no limite sem duplicar',async t=>{
 const result=await runSender(t,{counterFailure:true});
 assert.equal(result.sends.length,1);assert.equal(result.counter.enviados,0);assert.equal(result.progress.status,'aguardando_persistencia');
 await result.resume();assert.equal(result.sends.length,2);assert.equal(new Set(result.sends.map(row=>row.to)).size,2);assert.equal(result.counter.enviados,2);assert.equal(result.progress.enviadas,2);assert.equal(result.progress.status,'limite_diario');assert.equal(result.alert.status,'resolvido');assert.deepEqual(result.pending,{});
 assert.equal(result.ipc.filter(row=>row.type==='ploa-campaign-finished'&&row.status==='completed').length,1);
});

test('registro de enviados bloqueado recupera a confirmação antes de prosseguir sem reenviar',async t=>{
 const result=await runSender(t,{lockedFile:'numeros_enviados.json'});assert.equal(result.sends.length,1);
 await result.resume();assert.equal(result.sends.length,2);assert.equal(new Set(result.sends.map(row=>row.to)).size,2);assert.equal(result.counter.enviados,2);assert.equal(result.sent.length,2);assert.equal(result.progress.status,'limite_diario');assert.equal(result.alert.status,'resolvido');
});
