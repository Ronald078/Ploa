const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  readOperationSettings,
  settingsPath,
  writeOperationSettings,
} = require('../lib/operation-settings');

async function temporaryRoot(context) {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'crm-settings-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('usa os valores atuais quando ainda não existe configuração salva', async (context) => {
  const root = await temporaryRoot(context);
  const settings = await readOperationSettings(root);

  assert.deepEqual(settings.messages, {
    delayMinSeconds: 40,
    delayMaxSeconds: 120,
    dailyLimit: 35,
    targetCountry: '',
    batchSize: 5,
    batchPauseMinMinutes: 10,
    batchPauseMaxMinutes: 20,
    typingSeconds: 4,
  });
  assert.deepEqual(settings.search, { localities: [], categories: [] });
});

test('salva e relê atraso, limite, localidades e categorias adicionais', async (context) => {
  const root = await temporaryRoot(context);
  const payload = {
    messages: { delayMinSeconds: 60, delayMaxSeconds: 180, dailyLimit: 40 },
    search: {
      localities: [{ city: 'Braga, Distrito de Braga, Portugal', market: 'Portugal' }],
      categories: [{ name: 'Hotel', key: 'tourism', value: 'hotel' }],
    },
  };

  await writeOperationSettings(root, payload);
  await writeOperationSettings(root, payload);
  assert.deepEqual(await readOperationSettings(root), { version: 1, ...payload, messages: { ...payload.messages, targetCountry: '', batchSize: 5, batchPauseMinMinutes: 10, batchPauseMaxMinutes: 20, typingSeconds: 4 } });
  assert.equal(fs.existsSync(settingsPath(root)), true);
  assert.equal(fs.existsSync(`${settingsPath(root)}.bak`), true);
});

test('limite diário aceita acima de 100 e zero como sem limite', async (context) => {
  const root = await temporaryRoot(context);
  for (const dailyLimit of [0, 101, 500]) {
    await writeOperationSettings(root, { messages: { delayMinSeconds: 40, delayMaxSeconds: 120, dailyLimit }, search: { localities: [], categories: [] } });
    assert.equal((await readOperationSettings(root)).messages.dailyLimit, dailyLimit);
  }
  await assert.rejects(
    writeOperationSettings(root, { messages: { delayMinSeconds: 40, delayMaxSeconds: 120, dailyLimit: -1 }, search: { localities: [], categories: [] } }),
    /limite diário/
  );
});

test('pausa entre blocos e digitando são validados', async (context) => {
  const root = await temporaryRoot(context);
  const base = { delayMinSeconds: 90, delayMaxSeconds: 240, dailyLimit: 40 };
  await writeOperationSettings(root, { messages: { ...base, batchSize: 5, batchPauseMinMinutes: 10, batchPauseMaxMinutes: 20, typingSeconds: 4 }, search: { localities: [], categories: [] } });
  assert.equal((await readOperationSettings(root)).messages.batchPauseMaxMinutes, 20);
  await assert.rejects(writeOperationSettings(root, { messages: { ...base, batchPauseMinMinutes: 20, batchPauseMaxMinutes: 10 }, search: { localities: [], categories: [] } }), /pausa máxima/);
});

test('rejeita configurações que poderiam quebrar a execução', async (context) => {
  const root = await temporaryRoot(context);

  await assert.rejects(
    writeOperationSettings(root, {
      messages: { delayMinSeconds: 180, delayMaxSeconds: 60, dailyLimit: 35 },
      search: { localities: [], categories: [] },
    }),
    /atraso máximo não pode ser menor/
  );

  await assert.rejects(
    writeOperationSettings(root, {
      messages: { delayMinSeconds: 40, delayMaxSeconds: 120, dailyLimit: 35 },
      search: { localities: [{ city: 'Local qualquer', market: 'País inexistente' }], categories: [] },
    }),
    /não é suportado/
  );

  await assert.rejects(
    writeOperationSettings(root, {
      messages: { delayMinSeconds: 40, delayMaxSeconds: 120, dailyLimit: 35 },
      search: { localities: [], categories: [{ name: 'Hotel', key: 'tourism[]', value: 'hotel' }] },
    }),
    /Chave e valor/
  );
});
