import React, { useEffect, useState } from 'react';
import { Button, Details, Field } from './forms.jsx';
import { requestJson } from './operation-api.js';

const STYLE_OPTIONS = [['sushi', 'Japonês (escuro)'], ['pizza', 'Italiano'], ['grelha', 'Grelhados (escuro)'], ['cafe', 'Café e brunch'], ['casa', 'Cozinha da casa']];
const LOCALE_OPTIONS = [['pt-PT', 'Português (Portugal)'], ['pt-BR', 'Português (Brasil)'], ['en-US', 'Inglês'], ['es-ES', 'Espanhol']];
const digits = (value) => String(value || '').split('@')[0].replace(/\D/g, '');

export function SiteDemo({ lead, open = false }) {
  const phone = digits(lead.telefone || lead.numero_telefone || lead.id);
  const [state, setState] = useState({ demo: null, serviceConfigured: false });
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    requestJson('/api/demos').then((data) => {
      if (!alive) return;
      const demo = (data.demos || []).find((item) => item.leadPhone && phone && (item.leadPhone.endsWith(phone.slice(-9)) || phone.endsWith(item.leadPhone.slice(-9)))) || null;
      setState({ demo, serviceConfigured: Boolean(data.serviceConfigured) });
      setDraft(demo);
    }).catch(() => {});
    return () => { alive = false; };
  }, [phone]);

  async function act(task, done) {
    setBusy(true); setMessage('');
    try { const result = await task(); if (result?.demo) { setState((s) => ({ ...s, demo: result.demo })); setDraft(result.demo); } setMessage(done); }
    catch (error) { setMessage(error.message || 'Não foi possível concluir.'); }
    finally { setBusy(false); }
  }

  const demo = state.demo;
  return <Details title="Demo do site para este lead" defaultOpen={open}>
    {!demo ? <>
      <p className="ploa-note">Gera uma prévia de site com o nome, a cidade e o endereço da empresa, usando o modelo do segmento. Há modelos para restaurante, salão, barbearia, estética, odontologia, academia, pet shop e loja de roupa.</p>
      <div className="ploa-actions"><Button primary disabled={busy || phone.length < 8} onClick={() => act(() => requestJson('/api/demos', 'POST', { phone }), 'Demo criado. Confira a prévia.')}>{busy ? 'Gerando…' : 'Gerar demo do site'}</Button></div>
    </> : <>
      <div className="next-form-grid">
        <Field label="Nome da empresa" value={draft?.name || ''} maxLength={80} onChange={(v) => setDraft({ ...draft, name: v })} />
        <Field label="Cidade" value={draft?.city || ''} maxLength={80} onChange={(v) => setDraft({ ...draft, city: v })} />
        <Field label="Endereço" value={draft?.address || ''} maxLength={160} onChange={(v) => setDraft({ ...draft, address: v })} />
        {demo.template === 'restaurante' ? <Field label="Estilo" value={draft?.style || 'casa'} options={STYLE_OPTIONS} onChange={(v) => setDraft({ ...draft, style: v })} /> : null}
        <Field label="Idioma" value={draft?.locale || 'pt-BR'} options={LOCALE_OPTIONS} onChange={(v) => setDraft({ ...draft, locale: v })} />
        <Field label="Instagram (link)" value={draft?.instagram || ''} maxLength={120} onChange={(v) => setDraft({ ...draft, instagram: v })} />
      </div>
      <div className="ploa-actions">
        <Button primary disabled={busy} onClick={() => act(() => requestJson(`/api/demos/${demo.slug}`, 'PUT', draft), demo.publishedAt ? 'Salvo. Publique de novo para atualizar o link.' : 'Alterações salvas.')}>Salvar alterações</Button>
        <Button disabled={busy} onClick={() => window.open(`/api/demos/${demo.slug}/preview`, '_blank', 'noopener')}>Ver prévia</Button>
        <Button disabled={busy || !state.serviceConfigured} onClick={() => act(() => requestJson(`/api/demos/${demo.slug}/publish`, 'POST', {}), 'Publicado. O link já pode ser enviado.')}>{demo.publishedAt ? 'Publicar de novo' : 'Publicar'}</Button>
        {demo.url ? <Button disabled={busy} onClick={() => navigator.clipboard?.writeText(demo.url).then(() => setMessage('Link copiado.'))}>Copiar link</Button> : null}
      </div>
      {demo.url ? <p className="ploa-note">Link: {demo.url}</p> : null}
      {!state.serviceConfigured ? <p className="ploa-note">A publicação será liberada quando o serviço de demos estiver ativo.</p> : null}
      <p className="ploa-note">Envie o link só depois que o lead responder. Link na primeira mensagem aumenta o risco de bloqueio no WhatsApp.</p>
    </>}
    {message ? <p className="ploa-note" role="status">{message}</p> : null}
  </Details>;
}
