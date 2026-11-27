'use strict';
const { randomBytes } = require('node:crypto');
const { runWithSendAttemptId } = require('./whatsapp-send-attempt-context');
const DEFAULT_SEND_CONFIRMATION_TIMEOUT_MS = 90_000;
const SEND_RESULT_CODES = new Set(['ERROR_NETWORK', 'ERROR_EXPIRED', 'ERROR_CANCELLED', 'ERROR_UPLOAD', 'ERROR_UNKNOWN', 'ERROR_RATE_LIMIT']);
const idOf = message => typeof message?.id === 'string' ? message.id : message?.id?._serialized || message?.id?.$1 || '';
const validAck = value => Number.isInteger(value) && value >= -1 && value <= 4;
const stageOf = ack => ack >= 3 ? 'read' : ack >= 2 ? 'delivered' : ack >= 1 ? 'server' : ack === -1 ? 'failed' : 'pending';
function sendResultCodeOf(error) {
  const match = String(error?.message || error || '').match(/Message was not sent:\s*(ERROR_[A-Z_]+)/i);
  const code = match?.[1]?.toUpperCase();
  return SEND_RESULT_CODES.has(code) ? code : null;
}
function pendingReservations(records, day, confirmed = () => false) {
  return Object.entries(records || {}).filter(([number, item]) => item?.confirmationTracked === true &&
    item.attemptDay === day && item.ack !== -1 && item.stage !== 'failed' && !confirmed(number)).length;
}

// A resolved sendMessage() is not a server receipt. Require a positive ACK.
function createSendConfirmation(client, { timeoutMs = DEFAULT_SEND_CONFIRMATION_TIMEOUT_MS, now = Date.now, onDiagnostic = () => {} } = {}) {
  const early = new Map(), tracked = new Map(), receipts = new WeakMap(), waiting = new Set();
  let connectionState = 'unknown';
  const report = data => { try { onDiagnostic(data); } catch {} };
  const setConnectionState = value => {
    const state = ['connecting', 'ready', 'disconnected', 'auth_failure'].includes(value) ? value : 'unknown';
    if (connectionState === state) return;
    connectionState = state;
    report({ phase: 'connection_state', connectionState: state });
  };
  const onReady = () => setConnectionState('ready');
  const onAuthenticated = () => setConnectionState('connecting');
  const onChangeState = value => {
    const state = String(value || '').toLowerCase();
    setConnectionState(state === 'connected' ? 'ready' : state === 'connecting' ? 'connecting'
      : ['disconnected', 'closed', 'not_logged'].includes(state) ? 'disconnected' : 'unknown');
  };
  const causeOf = (error, fallback) => {
    if (sendResultCodeOf(error)) return 'send_result_rejected';
    const cause = error?.cause;
    return ['timeout', 'connection_lost', 'negative_ack', 'missing_message_id', 'send_result_rejected'].includes(cause) ? cause : fallback;
  };
  const uncertain = cause => Object.assign(new Error('Envio sem confirmação do servidor do WhatsApp. Não será repetido automaticamente.'),
    { code: 'PLOA_SEND_UNCONFIRMED', cause });
  function trim() {
    for (const [id, item] of tracked) if (item.done && now() - item.at > 600000) tracked.delete(id);
    while (early.size > 1000) early.delete(early.keys().next().value);
    for (const [id, item] of tracked) { if (tracked.size <= 512) break; if (item.done) tracked.delete(id); }
  }
  function onAck(message, ack) {
    const id = idOf(message);
    if (!id || !validAck(ack)) return;
    const previous = early.get(id);
    if (previous === undefined || ack > previous || ack === -1 && previous === 0) early.set(id, ack);
    tracked.get(id)?.update(ack, 'event');
    trim();
  }
  function disconnected() {
    setConnectionState('disconnected');
    for (const item of [...waiting]) item.fail(uncertain('connection_lost'), 'connection_lost');
  }
  function authFailure() {
    setConnectionState('auth_failure');
    for (const item of [...waiting]) item.fail(uncertain('connection_lost'), 'connection_lost');
  }
  client.on('ready', onReady);
  client.on('authenticated', onAuthenticated);
  client.on('change_state', onChangeState);
  client.on('message_ack', onAck);
  client.on('disconnected', disconnected);
  client.on('auth_failure', authFailure);
  async function send(operation, { onReceipt = () => {} } = {}) {
    trim();
    const attemptId = randomBytes(6).toString('hex');
    const startedAt = now();
    report({ phase: 'send_started', attemptId, connectionState });
    return new Promise((resolve, reject) => {
      let message, timer;
      const item = { done: false, at: startedAt, ack: undefined, sdkResolved: false,
        fail(error, fallbackCause = 'sdk_rejected') {
          if (item.done) return;
          item.done = true; clearTimeout(timer); waiting.delete(item);
          report({ phase: 'confirmation_failed', attemptId, cause: causeOf(error, fallbackCause), valueCode: sendResultCodeOf(error) || undefined,
            ack: item.ack, connectionState, durationMs: now() - startedAt, messageIdPresent: Boolean(idOf(message)) });
          reject(error);
        },
        update(ack, source = 'sdk_state') {
          if (!message || !validAck(ack)) return;
          if (item.ack !== undefined && ack <= item.ack && !(ack === -1 && item.ack === 0)) return;
          const wasDone = item.done;
          item.ack = ack;
          const receipt = { messageId: idOf(message), ack, stage: stageOf(ack), at: new Date(now()).toISOString() };
          const phase = source === 'event' || source === 'early_event'
            ? (wasDone ? 'late_ack_received' : 'ack_received') : 'sdk_ack_state';
          report({ phase, attemptId, ack,
            ackStage: stageOf(ack), connectionState, durationMs: now() - startedAt, messageIdPresent: true });
          receipts.set(message, receipt);
          try { onReceipt({ ...receipt, ...(item.sdkResolved ? { sdkResolved: true } : {}) }); }
          catch (error) { item.fail(error, 'receipt_callback_error'); return; }
          if (ack < 1) { if (ack === -1) item.fail(uncertain('negative_ack'), 'negative_ack'); return; }
          if (!wasDone) {
            item.done = true; clearTimeout(timer); waiting.delete(item);
            report({ phase: 'send_confirmed', attemptId, ack, ackStage: stageOf(ack), connectionState,
              durationMs: now() - startedAt, messageIdPresent: true });
            resolve(message);
          }
        } };
      waiting.add(item);
      timer = setTimeout(() => item.fail(uncertain('timeout'), 'timeout'), timeoutMs);
      Promise.resolve().then(() => runWithSendAttemptId(attemptId, operation)).then(value => {
        message = value;
        const id = idOf(message);
        if (!id || !message || typeof message !== 'object') { item.fail(uncertain('missing_message_id'), 'missing_message_id'); return; }
        report({ phase: 'sdk_resolved', attemptId, connectionState, durationMs: now() - startedAt,
          messageIdPresent: true, ack: validAck(message.ack) ? message.ack : undefined });
        item.sdkResolved = true;
        tracked.set(id, item);
        const observed = validAck(message.ack) ? message.ack : 0, cached = early.get(id) ?? 0;
        const ack = observed > 0 || cached > 0 ? Math.max(observed, cached) : observed === -1 || cached === -1 ? -1 : 0;
        item.update(ack, cached !== 0 ? 'early_event' : 'sdk_state');
      }, error => item.fail(error, 'sdk_rejected')).catch(error => item.fail(error, 'sdk_rejected'));
    });
  }
  return { send, receipt: message => receipts.get(message),
    close() { disconnected(); client.removeListener('ready', onReady); client.removeListener('authenticated', onAuthenticated);
      client.removeListener('change_state', onChangeState); client.removeListener('message_ack', onAck);
      client.removeListener('disconnected', disconnected); client.removeListener('auth_failure', authFailure);
      early.clear(); tracked.clear(); } };
}
module.exports = { createSendConfirmation, idOf, stageOf, pendingReservations, sendResultCodeOf, DEFAULT_SEND_CONFIRMATION_TIMEOUT_MS };
