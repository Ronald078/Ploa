'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');

const context = new AsyncLocalStorage();

function runWithSendAttemptId(attemptId, operation) {
  return context.run({ attemptId }, operation);
}

function currentSendAttemptId() {
  return context.getStore()?.attemptId || null;
}

module.exports = { runWithSendAttemptId, currentSendAttemptId };
