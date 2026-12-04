import React, { useEffect, useState } from 'react';
import { Button, Details, Field } from './forms.jsx';

// Pós-venda automático para quem virou cliente: conferir se está tudo bem, pedir indicação e oferecer novidades.
const TEXTS = [['checkin', 'Mensagem de conferência (use {nome})'], ['referral', 'Mensagem pedindo indicação (use {nome} e {recompensa})'], ['upsell', 'Mensagem oferecendo novidades (use {nome})']];
export function AftercareSettings({ settings, defaults = {}, run, busy }) {
  const saved = settings.aftercare || {};
  const initial = () => ({ enabled: saved.enabled === true, checkinDays: saved.checkinDays ?? 21, referralDays: saved.referralDays ?? 45, upsellDays: saved.upsellDays ?? 120, referralReward: saved.referralReward || '', texts: Object.fromEntries(TEXTS.map(([k]) => [k, saved.texts?.['pt-BR']?.[k] ?? defaults[k] ?? ''])) });
  const [draft, setDraft] = useState(initial);
  useEffect(() => { setDraft(initial()); }, [JSON.stringify(saved), JSON.stringify(defaults)]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => run('/api/workspace/settings', 'PUT', { aftercare: { ...draft, texts: { 'pt-BR': draft.texts }, checkinDays: Number(draft.checkinDays), referralDays: Number(draft.referralDays), upsellDays: Number(draft.upsellDays) } }, 'Pós-venda salvo.');
  return <Details title="Pós-venda (clientes que fecharam)">
    <p className="ploa-note">Para quem está como "Cliente". O Ploa manda 3 mensagens ao longo do tempo: confere se está tudo certo com o site, pede uma indicação e depois oferece novidades. Conta a partir do dia em que o contato virou cliente, envia só em horário comercial e espera se houver conversa nos últimos 5 dias.</p>
    <fieldset disabled={busy} style={{ display: 'grid', gap: 12 }}>
      <label className="next-check"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} /><span>Ligar o pós-venda automático</span></label>
      <div className="next-operation-grid">
        <Field label="Conferir se está tudo certo depois de (dias)" type="number" min={3} max={365} value={draft.checkinDays} onChange={(v) => setDraft({ ...draft, checkinDays: v })} />
        <Field label="Pedir indicação depois de (dias)" type="number" min={3} max={365} value={draft.referralDays} onChange={(v) => setDraft({ ...draft, referralDays: v })} />
        <Field label="Oferecer novidades depois de (dias)" type="number" min={3} max={365} value={draft.upsellDays} onChange={(v) => setDraft({ ...draft, upsellDays: v })} />
      </div>
      <h3 className="next-subheading">Mensagens</h3>
      {TEXTS.map(([key, label]) => <Field key={key} label={label} type="textarea" rows={2} maxLength={600} value={draft.texts[key]} onChange={(v) => setDraft({ ...draft, texts: { ...draft.texts, [key]: v } })} />)}
      <Field label="Recompensa por indicação (opcional, ex.: R$ 200 de desconto no próximo projeto)" value={draft.referralReward} maxLength={120} onChange={(v) => setDraft({ ...draft, referralReward: v })} />
    </fieldset>
    <div className="ploa-actions"><Button primary disabled={busy} onClick={() => void save()}>Salvar pós-venda</Button></div>
  </Details>;
}
