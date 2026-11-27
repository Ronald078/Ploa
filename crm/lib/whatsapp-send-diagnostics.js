'use strict';
const fs = require('node:fs'), path = require('node:path');
const { randomUUID } = require('node:crypto');
const { idOf } = require('./whatsapp-send-confirmation');
const { currentSendAttemptId } = require('./whatsapp-send-attempt-context');

const RECEIPT_TOKEN = '__ploaReceiptToken';
const attemptIdIsValid = value => typeof value === 'string' && /^[a-f0-9]{12}$/.test(value);

// Fixed vocabulary: never persist arbitrary error text, message IDs or payloads.
const CODES = ['OK', 'SUCCESS', 'SENT', 'ERROR_UNKNOWN', 'ERROR_EXPIRED', 'ERROR_CANCELLED', 'ERROR_UPLOAD', 'ERROR', 'FAILURE', 'FAILED',
  'ERROR_NETWORK', 'ERROR_TIMEOUT', 'ERROR_RATE_LIMIT', 'ERROR_RATE_LIMITED',
  'ERROR_NOT_CONNECTED', 'ERROR_NOT_FOUND', 'ERROR_UNAUTHORIZED', 'ERROR_FORBIDDEN',
  'ERROR_INVALID_JID', 'ERROR_INVALID_RECIPIENT', 'ERROR_NO_SESSION',
  'Error', 'TypeError', 'ReferenceError', 'TimeoutError', 'AbortError'];
const FIELDS = ['status', 'code', 'errorCode', 'messageSendResult', 'result', 'name'];
const TYPES = ['undefined', 'null', 'string', 'number', 'boolean', 'object', 'other'];
const PHASES = ['resolved', 'rejected', 'sync_error', 'installed', 'unavailable',
  'send_started', 'sdk_resolved', 'sdk_ack_state', 'ack_received', 'late_ack_received', 'send_confirmed',
  'confirmation_failed', 'connection_state'];
const ACK_STAGES = ['pending', 'server', 'delivered', 'read', 'failed'];
const CONNECTION_STATES = ['unknown', 'connecting', 'ready', 'disconnected', 'auth_failure'];
const FAILURE_CAUSES = ['timeout', 'connection_lost', 'negative_ack', 'missing_message_id',
  'sdk_rejected', 'receipt_callback_error', 'send_result_rejected'];

function safeRecord(input) {
  if (!input || !PHASES.includes(input.phase)) return null;
  const record = { version: 1, at: new Date().toISOString(), phase: input.phase };
  if (typeof input.attemptId === 'string' && /^[a-f0-9]{12}$/.test(input.attemptId)) record.attemptId = input.attemptId;
  if (Number.isFinite(input.durationMs)) record.durationMs = Math.max(0, Math.min(86400000, Math.round(input.durationMs)));
  if (Number.isInteger(input.ack) && input.ack >= -1 && input.ack <= 4) record.ack = input.ack;
  if (ACK_STAGES.includes(input.ackStage)) record.ackStage = input.ackStage;
  if (CONNECTION_STATES.includes(input.connectionState)) record.connectionState = input.connectionState;
  if (FAILURE_CAUSES.includes(input.cause)) record.cause = input.cause;
  if (typeof input.messageIdPresent === 'boolean') record.messageIdPresent = input.messageIdPresent;
  if (TYPES.includes(input.valueType)) record.valueType = input.valueType;
  if (CODES.includes(input.valueCode)) record.valueCode = input.valueCode;
  if (Array.isArray(input.fields)) record.fields = input.fields.slice(0, 18).flatMap(item => {
    if (!item || !FIELDS.includes(item.field) || !TYPES.includes(item.type) || ![0, 1].includes(item.depth)) return [];
    const field = { field: item.field, depth: item.depth, type: item.type };
    if (CODES.includes(item.code)) field.code = item.code;
    // HTTP-like technical codes only; no recipient, timestamps or message IDs.
    if (Number.isInteger(item.numericCode) && item.numericCode >= 0 && item.numericCode <= 599) field.numericCode = item.numericCode;
    return [field];
  });
  return record;
}

function createSendDiagnostics(root, { maxBytes = 65536 } = {}) {
  const file = path.join(root, 'diagnostico_envios_whatsapp.jsonl');
  return input => {
    try {
      const record = safeRecord(input);
      if (!record) return;
      const line = JSON.stringify(record) + '\n';
      let size = 0; try { size = fs.statSync(file).size; } catch {}
      if (size + Buffer.byteLength(line) > maxBytes) {
        let tail = size <= maxBytes ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-100).join('\n') + '\n' : '';
        while (tail && Buffer.byteLength(tail + line) > maxBytes) tail = tail.slice(tail.indexOf('\n') + 1);
        if (Buffer.byteLength(line) <= maxBytes) fs.writeFileSync(file, tail + line, { mode: 0o600 });
      } else fs.appendFileSync(file, line, { mode: 0o600 });
    } catch { /* Diagnostics must not change sending, confirmation or recovery. */ }
  };
}

// Self-contained browser function, also exercised in an isolated VM in tests.
function installInPage(binding, codes, fields, receiptToken) {
  const action = window.require('WAWebSendMsgChatAction');
  const original = action.addAndSendMsgToChat;
  if (typeof original !== 'function') return false;
  if (original.__ploaSendDiagnostics === binding) return true;
  const typeOf = value => value === null ? 'null' : ['undefined', 'string', 'number', 'boolean', 'object'].includes(typeof value) ? typeof value : 'other';
  function collect(value) {
    const result = { valueType: typeOf(value), fields: [] };
    if (codes.includes(value)) result.valueCode = value;
    function visit(object, depth) {
      if (!object || typeof object !== 'object') return;
      for (const field of fields) {
        // Avoid invoking arbitrary getters on result/error objects.
        const descriptor = Object.getOwnPropertyDescriptor(object, field);
        if (!descriptor || !('value' in descriptor)) continue;
        const v = descriptor.value, item = { field, depth, type: typeOf(v) };
        if (codes.includes(v)) item.code = v;
        if (Number.isInteger(v) && v >= 0 && v <= 599) item.numericCode = v;
        result.fields.push(item);
        if (!depth) visit(v, 1);
      }
    }
    visit(value, 0);
    return result;
  }
  function report(phase, value, started, token) {
    try {
      const callback = window[binding];
      if (typeof callback !== 'function') return;
      const data = { phase, durationMs: Date.now() - started, ...collect(value) };
      if (typeof token === 'string') data.attemptToken = token;
      Promise.resolve(callback(data)).catch(() => {});
    } catch { /* No raw result or error crosses the browser boundary. */ }
  }
  function observed(...args) {
    const started = Date.now();
    const message = args[1];
    const token = receiptToken && message?.[receiptToken];
    if (typeof token === 'string') delete message[receiptToken];
    let pair;
    try { pair = original.apply(this, args); }
    catch (error) { report('sync_error', error, started, token); throw error; }
    try {
      if (Array.isArray(pair) && pair.length > 1) {
        // Observe a separate branch. Return the exact tuple and promises to SDK.
        Promise.resolve(pair[1]).then(value => report('resolved', value, started, token),
          error => report('rejected', error, started, token)).catch(() => {});
        if (typeof token === 'string') {
          // The SDK can lose its final collection lookup after this model was
          // sent. Keep its exact ID without relying on the destination or text.
          Promise.resolve(pair[0]).then(model => {
            const messageId = model?.id?._serialized || model?.id?.$1
              || message.id?._serialized || message.id?.$1;
            if (typeof messageId === 'string') return window[binding](null, { token, messageId });
          }).catch(() => {});
        }
      }
    } catch { /* Original return is preserved even if instrumentation fails. */ }
    return pair;
  }
  Object.defineProperty(observed, '__ploaSendDiagnostics', { value: binding });
  action.addAndSendMsgToChat = observed;
  return true;
}

function attachSendDiagnostics(client, { record = () => {}, installTimeoutMs = 1000, receiptTimeoutMs = 1000 } = {}) {
  const original = client.sendMessage, bindings = new WeakMap(), attempts = new Map();
  const attemptRetentionMs = 120000, maxTrackedAttempts = 512;
  const binding = '__ploaSendResultDiagnostic';
  const report = data => { try { record(safeRecord(data)); } catch {} };
  function pruneAttempts() {
    const now = Date.now();
    for (const [token, attempt] of attempts) if (attempt.expiresAt <= now) attempts.delete(token);
    while (attempts.size > maxTrackedAttempts) attempts.delete(attempts.keys().next().value);
  }
  async function install(page) {
    let exposed = bindings.get(page);
    if (!exposed) {
      exposed = page.exposeFunction(binding, (data, receipt) => {
        // Ignore callbacks from replaced/closed pages.
        if (client.pupPage !== page) return;
        if (!receipt) {
          pruneAttempts();
          const token = data?.attemptToken;
          const attempt = typeof token === 'string' ? attempts.get(token) : null;
          if (attempt?.page === page && attemptIdIsValid(attempt.attemptId)) {
            report({ ...data, attemptId: attempt.attemptId });
          } else report(data);
          return;
        }
        pruneAttempts();
        const attempt = attempts.get(receipt.token);
        if (attempt?.page === page && typeof receipt.messageId === 'string'
          && /^true_[^\s\x00-\x1f]{1,507}$/.test(receipt.messageId)) {
          attempt.resolve(receipt.messageId);
        }
      });
      bindings.set(page, exposed);
      exposed.catch(() => { if (bindings.get(page) === exposed) bindings.delete(page); });
    }
    await exposed;
    if (client.pupPage !== page) return false;
    if (!await page.evaluate(installInPage, binding, CODES, FIELDS, RECEIPT_TOKEN)) throw Error('Diagnostic unavailable');
    return client.pupPage === page;
  }
  client.sendMessage = async function (...args) {
    const attemptId = currentSendAttemptId();
    const page = client.pupPage;
    let timer, installed;
    try {
      if (!page) throw Error('Page unavailable');
      installed = await Promise.race([install(page), new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Diagnostic timeout')), installTimeoutMs);
      })]);
    } catch { report({ phase: 'unavailable' }); }
    finally { clearTimeout(timer); }
    const options = args[2];
    if (!installed || client.pupPage !== page || !options?.waitUntilMsgSent) return original.apply(this, args);

    pruneAttempts();
    const token = randomUUID();
    let resolve, receiptTimer, lookupTimer;
    const receipt = new Promise(done => { resolve = done; });
    attempts.set(token, { page, resolve, attemptId, expiresAt: Date.now() + attemptRetentionMs });
    args[2] = { ...options, extra: { ...options.extra, [RECEIPT_TOKEN]: token } };
    try {
      const message = await original.apply(this, args);
      if (idOf(message) || client.pupPage !== page) return message;
      const messageId = await Promise.race([receipt, new Promise(done => {
        receiptTimer = setTimeout(done, receiptTimeoutMs);
      })]);
      if (!messageId || client.pupPage !== page) return message;
      if (typeof client.getMessageById === 'function') {
        const found = await Promise.race([
          Promise.resolve().then(() => client.getMessageById(messageId)).catch(() => null),
          new Promise(done => { lookupTimer = setTimeout(done, receiptTimeoutMs); }),
        ]);
        if (client.pupPage !== page) return message;
        if (idOf(found) === messageId) return found;
      }
      // This is an identity, not a server receipt. The separate ACK gate
      // still requires a positive ACK for this exact ID.
      return { id: { _serialized: messageId }, ack: 0 };
    } finally {
      clearTimeout(receiptTimer);
      clearTimeout(lookupTimer);
    }
  };
  return { install: async () => { try { await install(client.pupPage); return true; } catch { report({ phase: 'unavailable' }); return false; } } };
}
module.exports = { attachSendDiagnostics, createSendDiagnostics, safeRecord, installInPage, CODES, FIELDS };
