import React, { useEffect, useMemo, useState } from 'react';
import { Button, Field } from './forms.jsx';
import { requestJson } from './operation-api.js';
import { SiteDemo } from './SiteDemo.jsx';

const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };

export function DemoSites() {
  const [state, setState] = useState({ loading: true, error: '', items: [] });
  const [query, setQuery] = useState('');
  const [onlyReplied, setOnlyReplied] = useState('replied');
  const [selected, setSelected] = useState('');

  function load() {
    setState((s) => ({ ...s, loading: true, error: '' }));
    requestJson('/api/demos/candidates').then((data) => setState({ loading: false, error: '', items: data.candidates || [] }))
      .catch((error) => setState({ loading: false, error: error.message, items: [] }));
  }
  useEffect(load, []);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.items.filter((item) => (onlyReplied === 'all' || (onlyReplied === 'replied' ? item.replied : item.demo)) && (!q || `${item.name} ${item.phone}`.toLowerCase().includes(q)));
  }, [state.items, query, onlyReplied]);
  const current = state.items.find((item) => item.phone === selected);

  return <section className="panel next-operation-panel script-settings-panel">
    <div className="settings-heading"><div><span>Demo de sites</span><h2>Escolha o cliente</h2></div><p>A lista vem do log de envios. Quem respondeu aparece primeiro, com a última mensagem para você decidir.</p></div>
    <form onSubmit={(event) => event.preventDefault()}><fieldset>
    <div className="next-operation-grid">
      <Field label="Buscar por nome ou número" value={query} onChange={setQuery} />
      <Field label="Mostrar" value={onlyReplied} options={[['replied', 'Só quem respondeu'], ['demo', 'Com demo criado'], ['all', 'Todos os contatados']]} onChange={setOnlyReplied} />
    </div>
    {state.error ? <p className="ploa-note" role="alert">{state.error}</p> : null}
    {state.loading ? <p className="ploa-note">Carregando o log de envios…</p> : items.length === 0 ? <p className="ploa-note">Nenhum cliente nesse filtro. Experimente "Todos os contatados".</p> :
      <ul className="ploa-demo-list" style={{ listStyle: 'none', margin: '16px 0', padding: 0, display: 'grid', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
        {items.map((item) => <li key={item.phone}>
          <button type="button" className={'button ' + (selected === item.phone ? 'button-primary' : 'button-secondary')} aria-pressed={selected === item.phone} onClick={() => setSelected(item.phone)}
            style={{ width: '100%', minHeight: 56, justifyContent: 'space-between', alignItems: 'flex-start', textAlign: 'left', gap: 16, height: 'auto', padding: '14px 16px' }}>
            <span style={{ display: 'grid', gap: 6, minWidth: 0 }}>
              <b>{item.name || item.phone}</b>
              <small style={{ opacity: .8 }}>+{item.phone} · contatado {when(item.contactedAt)}{item.replied ? ' · respondeu ' + when(item.repliedAt) : ''}</small>
              {item.lastReply ? <small style={{ fontStyle: 'italic', opacity: .9 }}>“{item.lastReply}”</small> : null}
            </span>
            <small style={{ flex: 'none', opacity: .75, paddingTop: 2 }}>{item.demo?.publishedAt ? 'Demo publicado' : item.demo ? 'Demo criado' : item.replied ? 'Respondeu' : ''}</small>
          </button>
        </li>)}
      </ul>}
    <div className="ploa-actions"><Button onClick={load} disabled={state.loading}>Atualizar lista</Button></div>
    {current ? <SiteDemo key={current.phone} lead={{ telefone: current.phone }} open /> : <p className="ploa-note">Selecione um cliente para gerar, ajustar e publicar o demo.</p>}
    </fieldset></form>
  </section>;
}
