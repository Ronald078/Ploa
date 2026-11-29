import React, { useCallback, useEffect, useState } from 'react';
import { Button, Field } from './forms.jsx';
import { requestJson } from './operation-api.js';

// Envio avulso: cola o número de uma empresa e o Ploa manda a primeira mensagem com a copy pronta.
const STATUS = { pendente: 'Na fila', enviando: 'Enviando…', enviado: 'Enviado', ja_enviado: 'Já tinha recebido', bloqueado: 'Pediu para não receber', sem_copy: 'Sem copy para o país', erro: 'Não enviado' };

export function SendToNumber({ markets = [], categories = [] }) {
  const empty = { numero: '', nome: '', categoria: '', cidade: '', pais: 'Brasil' };
  const [form, setForm] = useState(empty), [items, setItems] = useState([]), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  // Seta para abrir/fechar o bloco; a escolha fica guardada neste computador.
  const [openBlock, setOpenBlock] = useState(() => { try { return localStorage.getItem('ploa-avulso-aberto') !== '0'; } catch { return true; } });
  const toggle = () => setOpenBlock((v) => { try { localStorage.setItem('ploa-avulso-aberto', v ? '0' : '1'); } catch {} return !v; });
  const load = useCallback(() => requestJson('/api/avulsos').then((r) => setItems(r.items || [])).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setMsg('');
    try { await requestJson('/api/avulsos', 'POST', form); setForm({ ...empty, pais: form.pais, categoria: form.categoria }); setMsg('Na fila. A mensagem sai em instantes pelo WhatsApp conectado.'); load(); }
    catch (error) { setMsg(error.message); } finally { setBusy(false); }
  };
  const countries = markets.length ? markets.map((m) => [m.label, m.label]) : [['Brasil', 'Brasil'], ['Portugal', 'Portugal']];
  return <details className="panel next-details" open={openBlock} onToggle={(e) => { const v = e.currentTarget.open; if (v !== openBlock) toggle(); }}>
    <summary>Enviar para um número (envio avulso)</summary>
    <div className="next-details-content">
    <p className="ploa-note" style={{ marginTop: 0 }}>Achou uma empresa no Instagram ou em outro lugar? Cole o número e o nome. O Ploa manda a primeira mensagem com a copy pronta, com o mesmo cuidado dos disparos.</p>
    <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}><form onSubmit={submit}>
      <div className="next-operation-grid">
        <Field label="WhatsApp da empresa (com DDD)" value={form.numero} inputMode="tel" autoComplete="off" required placeholder="71 99999-9999" onChange={(v) => setForm({ ...form, numero: v })} />
        <Field label="Nome da empresa" value={form.nome} required maxLength={80} onChange={(v) => setForm({ ...form, nome: v })} />
        <Field label="Categoria (escolhe a copy)" value={form.categoria} list="ploa-avulso-categorias" maxLength={60} placeholder="Ex.: barbearia" onChange={(v) => setForm({ ...form, categoria: v })} />
        <Field label="País" value={form.pais} options={countries} onChange={(v) => setForm({ ...form, pais: v })} />
        <Field label="Cidade (opcional)" value={form.cidade} maxLength={80} onChange={(v) => setForm({ ...form, cidade: v })} />
      </div>
      <datalist id="ploa-avulso-categorias">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="ploa-actions"><Button primary type="submit" disabled={busy || !form.numero.trim() || !form.nome.trim()}>{busy ? 'Adicionando…' : 'Enviar mensagem'}</Button></div>
      {msg ? <p className="ploa-note" role="status">{msg}</p> : null}
    </form>
    {items.length ? <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
      <h3 className="next-subheading">Últimos envios avulsos</h3>
      {items.slice(0, 10).map((item) => <div key={item.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--line, rgba(127,127,127,.25))', paddingTop: 8 }}>
        <span><b>{item.nome}</b> · +{item.numero}{item.categoria ? ' · ' + item.categoria : ''}</span>
        <span className="ploa-note" style={{ margin: 0 }}>{STATUS[item.status] || item.status}{item.aviso ? ' · ' + item.aviso : ''}</span>
        {item.status === 'pendente' ? <Button onClick={async () => { await requestJson('/api/avulsos/' + item.id, 'DELETE').catch(() => {}); load(); }}>Tirar da fila</Button> : null}
      </div>)}
    </div> : null}
    </fieldset>
    </div>
  </details>;
}
