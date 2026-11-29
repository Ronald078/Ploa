import React, { useEffect, useState } from 'react';
import { Button, Details, Field } from './forms.jsx';

// Resgate de leads que responderam e depois sumiram.
const TEXT_FIELDS = [
  ['demo', 'Parou depois do demo'],
  ['price', 'Parou depois do valor (use {condicao} onde entra a condição especial)'],
  ['need', 'Parou na pergunta do que o site precisa'],
  ['when', 'Parou na pergunta do prazo'],
  ['general', 'Parou em outro ponto'],
  ['last', 'Último resgate (use {condicao} onde entra a condição especial)'],
];

export function RescueSettings({ settings, defaults = {}, run, busy }) {
  const saved = settings.rescue || {};
  const initial = () => ({
    enabled: saved.enabled === true, includeHuman: saved.includeHuman === true,
    firstDays: saved.firstDays ?? 2, secondDays: saved.secondDays ?? 5, closeDays: saved.closeDays ?? 5,
    dailyLimit: saved.dailyLimit ?? 15, offer: saved.offer || '', offerLast: saved.offerLast || '', discountPercent: saved.discountPercent ?? 0, freeFirstMonthLast: saved.freeFirstMonthLast === true,
    texts: Object.fromEntries(Object.keys(defaults).map((key) => [key, saved.texts?.['pt-BR']?.[key] ?? defaults[key]])),
  });
  const [draft, setDraft] = useState(initial);
  useEffect(() => { setDraft(initial()); }, [JSON.stringify(saved), JSON.stringify(defaults)]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (value) => run('/api/workspace/settings', 'PUT', { rescue: { ...value, firstDays: Number(value.firstDays), secondDays: Number(value.secondDays), closeDays: Number(value.closeDays), dailyLimit: Number(value.dailyLimit), discountPercent: Number(value.discountPercent), texts: { 'pt-BR': value.texts } } }, 'Resgate salvo.');
  return <Details title="Resgate de leads que sumiram">
    <p className="ploa-note">Para quem respondeu e depois parou de responder. Quem nunca respondeu o primeiro disparo não recebe resgate. Envia só de segunda a sábado, das 9h às 18h, e para na hora em que a pessoa responder.</p>
    <fieldset disabled={busy} style={{ display: 'grid', gap: 12 }}>
      <label className="next-check"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} /><span>Ligar o resgate automático</span></label>
      <label className="next-check"><input type="checkbox" checked={draft.includeHuman} onChange={(e) => setDraft({ ...draft, includeHuman: e.target.checked })} /><span>Resgatar também as conversas que estão com você</span></label>
      <div className="next-operation-grid">
        <Field label="1º resgate depois de (dias sem resposta)" type="number" min={1} max={14} value={draft.firstDays} onChange={(v) => setDraft({ ...draft, firstDays: v })} />
        <Field label="2º resgate depois de (dias)" type="number" min={1} max={30} value={draft.secondDays} onChange={(v) => setDraft({ ...draft, secondDays: v })} />
        <Field label='Mover para "Sem avanço" depois de (dias)' type="number" min={1} max={30} value={draft.closeDays} onChange={(v) => setDraft({ ...draft, closeDays: v })} />
        <Field label="Máximo de resgates por dia" type="number" min={1} max={100} value={draft.dailyLimit} onChange={(v) => setDraft({ ...draft, dailyLimit: v })} />
      </div>
      <Field label="Condição do 1º resgate (opcional, ex.: 20% de desconto no site)" value={draft.offer} maxLength={120} onChange={(v) => setDraft({ ...draft, offer: v })} />
      <Field label="Condição do último resgate (opcional; vazia = a mesma do 1º)" value={draft.offerLast} maxLength={120} onChange={(v) => setDraft({ ...draft, offerLast: v })} />
      <h3 className="next-subheading">Preço em destaque</h3>
      <p className="ploa-note">Aparece embaixo da mensagem com o valor antigo riscado e o novo em negrito, para a pessoa ver o desconto sem precisar ler.</p>
      <div className="next-operation-grid"><Field label="Desconto no site (%)" type="number" min={0} max={50} value={draft.discountPercent} onChange={(v) => setDraft({ ...draft, discountPercent: v })} /></div>
      <label className="next-check"><input type="checkbox" checked={draft.freeFirstMonthLast} onChange={(e) => setDraft({ ...draft, freeFirstMonthLast: e.target.checked })} /><span>Primeira mensalidade grátis no último resgate</span></label>
      <h3 className="next-subheading">Mensagens</h3>
      {TEXT_FIELDS.filter(([key]) => key in draft.texts).map(([key, label]) => <Field key={key} label={label} type="textarea" rows={2} maxLength={400} value={draft.texts[key]} onChange={(v) => setDraft({ ...draft, texts: { ...draft.texts, [key]: v } })} />)}
    </fieldset>
    <div className="ploa-actions">
      <Button primary disabled={busy} onClick={() => save(draft)}>Salvar resgate</Button>
      <Button disabled={busy} onClick={() => { if (window.confirm('Voltar as mensagens do resgate para o padrão?')) void save({ ...draft, texts: {} }); }}>Restaurar mensagens</Button>
    </div>
  </Details>;
}
