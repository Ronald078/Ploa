import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Details, Field } from './forms.jsx';
import { PageIntro } from './ProcessPanel.jsx';
import { requestJson } from './operation-api.js';
import { CloudflareForm, ConnectionGate, useConnections } from './ConnectionGuide.jsx';
import { pageLink } from './navigation.js';
import { ScreenHelp } from './Help.jsx';

// Minerador de criativos: referências (link, print/vídeo ou API da Meta) → análise → seu anúncio → seu site.
const API = '/api/creative-miner';
const COUNTRIES = [['BR', 'Brasil'], ['PT', 'Portugal'], ['ES', 'Espanha'], ['US', 'Estados Unidos'], ['MX', 'México'], ['AR', 'Argentina'], ['CO', 'Colômbia'], ['CL', 'Chile'], ['PE', 'Peru'], ['GB', 'Reino Unido'], ['CA', 'Canadá'], ['AU', 'Austrália'], ['FR', 'França'], ['IT', 'Itália'], ['DE', 'Alemanha']];
const JOB_LABEL = { web_search: 'Buscando na Biblioteca de Anúncios', search: 'Busca na Meta', extract: 'Lendo texto da mídia', analyze: 'Analisando', model: 'Criando seu anúncio', render: 'Gerando arquivo', site_discover: 'Achando o site', site_analyze: 'Analisando o site', site_model: 'Modelando seu site' };
const STATUS_LABEL = { queued: 'Na fila', running: 'Em andamento', done: 'Pronto', failed: 'Erro', cancelled: 'Cancelado', interrupted: 'Interrompida' };

// Painel no padrão das outras telas: cabeçalho com linha separadora e conteúdo com recuo próprio.
function Panel({ eyebrow, title, description, children }) {
  return <section className="panel next-operation-panel script-settings-panel">
    <div className="settings-heading"><div><span>{eyebrow}</span><h2>{title}</h2></div>{description ? <p>{description}</p> : null}</div>
    <fieldset>{children}</fieldset>
  </section>;
}

const readFile = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = () => reject(new Error('Não foi possível ler o arquivo.')); r.readAsDataURL(file); });
const daysActive = (ad) => { const start = Date.parse(ad.deliveryStart || ''); return Number.isFinite(start) ? Math.max(1, Math.round((Date.now() - start) / 86400000)) : null; };

function AddReference({ onAdded, notify }) {
  const [url, setUrl] = useState(''), [niche, setNiche] = useState(''), [country, setCountry] = useState('BR'), [busy, setBusy] = useState(false), [active, setActive] = useState('');
  const activeAds = active.trim() === '' ? undefined : Number(active);
  const importLink = async (event) => {
    event.preventDefault(); setBusy(true);
    try { const r = await requestJson(API + '/import-link', 'POST', { url: url.trim(), niche, country, activeAds }); setUrl(''); notify(r.note || 'Referência importada.'); onAdded(r.ad?.id); }
    catch (error) { notify(error.message, true); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { notify('Use um arquivo de até 20 MB.', true); return; }
    setBusy(true);
    try { const r = await requestJson(API + '/import-upload', 'POST', { base64: await readFile(file), niche, country, activeAds, title: file.name.replace(/\.[^.]+$/, '') }); notify('Print/vídeo importado.'); onAdded(r.ad?.id); }
    catch (error) { notify(error.message, true); } finally { setBusy(false); }
  };
  return <Panel eyebrow="Referências" title="Adicionar um anúncio de referência" description="Cole o link de um anúncio (Biblioteca de Anúncios da Meta, post ou reel do Instagram, ou o site da oferta) ou envie o print/vídeo salvo no celular.">
    <form onSubmit={importLink}><fieldset disabled={busy} style={{ padding: 0 }}>
      <div className="next-operation-grid">
        <Field label="Link do anúncio, post ou site" value={url} placeholder="https://www.instagram.com/p/…" onChange={setUrl} />
        <Field label="Nicho (ex.: barbearia)" value={niche} maxLength={90} onChange={setNiche} />
        <Field label="País do anúncio" value={country} options={COUNTRIES} onChange={setCountry} />
        <Field label="Anúncios ativos (opcional, o número da Biblioteca)" type="number" min={0} value={active} placeholder="Ex.: 109" onChange={setActive} />
      </div>
      <div className="ploa-actions">
        <Button primary type="submit" disabled={busy || !/^https?:\/\//.test(url.trim())}>{busy ? 'Importando…' : 'Importar link'}</Button>
        <label className="button button-secondary" style={{ cursor: busy ? 'wait' : 'pointer' }}>Enviar print ou vídeo<input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
      </div>
    </fieldset></form>
  </Panel>;
}

// Atalhos de categoria para a busca (o termo vai em português; troque o país para pesquisar fora do Brasil).
const CATEGORIES = ['barbearia', 'clínica de estética', 'odontologia', 'salão de beleza', 'restaurante', 'delivery', 'academia', 'pet shop', 'imobiliária', 'loja de roupas', 'curso online', 'advocacia'];

// Busca direto na Biblioteca de Anúncios (funciona para o Brasil), com o nº de anúncios ativos de cada anunciante.
function LibrarySearch({ notify, reload, status }) {
  const [query, setQuery] = useState(''), [country, setCountry] = useState('BR'), [limit, setLimit] = useState('20'), [busy, setBusy] = useState(false);
  const search = async (event) => {
    event.preventDefault(); setBusy(true);
    try { await requestJson(API + '/jobs', 'POST', { kind: 'web_search', query: query.trim(), country, niche: query.trim(), limit: Number(limit) }); notify('Buscando na Biblioteca. Os anúncios aparecem na lista em alguns minutos.'); setQuery(''); reload(); }
    catch (error) { notify(error.message, true); } finally { setBusy(false); }
  };
  const refresh = async () => { setBusy(true); try { const r = await requestJson(API + '/refresh-active', 'POST', {}); notify(r.done ? `Números atualizados de ${r.done} anunciante${r.done > 1 ? 's' : ''}.` : 'Nada para atualizar agora.'); reload(); } catch (error) { notify(error.message, true); } finally { setBusy(false); } };
  return <Panel eyebrow="Biblioteca de Anúncios da Meta" title="Buscar anúncios que estão rodando" description="Opcional: a vitrine abaixo já se enche sozinha. Pesquise quando quiser um nicho específico.">
    {status?.paused ? <p className="next-error" role="alert">{status.error || 'Não consegui ler a Biblioteca. A atualização ficou pausada.'}</p> : null}
    {!status?.paused && status?.viaAi ? <p className="ploa-note" role="status">{status.note}</p> : null}
    <form onSubmit={search}><fieldset disabled={busy} style={{ padding: 0 }}>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'minmax(180px,2fr) minmax(130px,1fr) minmax(90px,.6fr) auto', alignItems: 'end' }}>
        <Field label="Palavra-chave" value={query} placeholder="Ex.: barbearia" maxLength={100} onChange={setQuery} />
        <Field label="País" value={country} options={COUNTRIES} onChange={setCountry} />
        <Field label="Quantos" value={limit} options={[['10', '10'], ['20', '20'], ['30', '30']]} onChange={setLimit} />
        <Button primary type="submit" disabled={busy || !query.trim()}>{busy ? 'Aguarde…' : 'Buscar'}</Button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' }}>{CATEGORIES.map((c) => <button key={c} type="button" className="button button-secondary" style={{ padding: '2px 10px', fontSize: '.74rem', minHeight: 0 }} onClick={() => setQuery(c)}>{c}</button>)}
        <button type="button" className="text-action" style={{ marginLeft: 'auto', fontSize: '.8rem', background: 'none', border: 0, cursor: 'pointer' }} disabled={busy} onClick={() => void refresh()}>Atualizar números agora</button></div>
    </fieldset></form>
  </Panel>;
}

function BusinessContext({ value, onSave }) {
  const [text, setText] = useState(value || '');
  useEffect(() => setText(value || ''), [value]);
  // Recolhível no padrão dos blocos do Ploa (abre fechado quando já está preenchido).
  return <Details title="Sobre o seu negócio (usado para adaptar as referências)" defaultOpen={!String(value || '').trim()}>
    <p className="ploa-note" style={{ marginTop: 0 }}>Diga o que você vende, para quem e o que não pode ser prometido. A IA usa isso para transformar a referência no seu anúncio e no seu site.</p>
    <Field label="Sobre o seu negócio" type="textarea" rows={4} value={text} maxLength={2000} onChange={setText} />
    <div className="ploa-actions"><Button primary disabled={text === (value || '')} onClick={() => onSave(text)}>Salvar</Button></div>
  </Details>;
}

function Production({ ad }) {
  const p = ad.analysis?.production;
  const [tab, setTab] = useState('script');
  if (!p) return null;
  const block = (label, text) => <div style={{ display: 'grid', gap: 2 }}><strong>{label}</strong><p className="ploa-note" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{text || '—'}</p></div>;
  const copyAll = async () => { const text = [p.copy.primaryText, p.copy.headline, p.copy.cta].filter(Boolean).join('\n\n'); await navigator.clipboard.writeText(text); };
  return <Details title="Como o anúncio foi montado (roteiro, textos, produção e análise da referência)">
    <div className="ploa-actions" role="tablist" style={{ marginTop: 0 }}>{[['script', 'Roteiro e cenas'], ['copy', 'Texto e ganchos'], ['direction', 'Produção e testes'], ['reference', 'Análise da referência']].map(([id, label]) => <Button key={id} aria-pressed={tab === id} primary={tab === id} onClick={() => setTab(id)}>{label}</Button>)}</div>
    <div style={{ display: 'grid', gap: 14, marginTop: 12 }}>
      {tab === 'script' ? (p.scenes || []).map((row, i) => <article key={i} style={{ display: 'grid', gap: 8, borderTop: '1px solid rgba(127,127,127,.25)', paddingTop: 10 }}>
        <strong>{row.role} {p.config?.format === 'video' ? `· ${row.start}–${row.end} s` : ''}</strong>
        {block('O que mostrar', row.visual)}{block(p.config?.format === 'video' ? 'Fala / narração' : 'Mensagem', row.voiceover)}{block('Texto na tela', row.onScreen)}{block('Direção', row.editing)}
      </article>) : null}
      {tab === 'copy' ? <>
        {block('Texto principal', p.copy?.primaryText)}{block('Título', p.copy?.headline)}{block('Descrição', p.copy?.description)}{block('Chamada para ação', p.copy?.cta)}
        <div className="ploa-actions"><Button onClick={() => void copyAll()}>Copiar texto do anúncio</Button></div>
        <h3 className="next-subheading">Outras aberturas</h3>{(p.copy?.hooks || []).map((row, i) => <div key={i}>{block('Variação ' + (i + 1), row.line + (row.visual ? '\nVisual: ' + row.visual : ''))}</div>)}
      </> : null}
      {tab === 'direction' ? <>
        {['identity', 'framing', 'editing', 'sound'].map((key) => <div key={key}>{block({ identity: 'Identidade visual', framing: 'Enquadramento', editing: 'Edição', sound: 'Som sugerido' }[key], p.direction?.[key])}</div>)}
        <h3 className="next-subheading">Materiais para produzir</h3><ul>{(p.copy?.assets || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
        <h3 className="next-subheading">O que testar</h3>{(p.copy?.tests || []).map((row, i) => <div key={i}>{block(row.change, `Hipótese: ${row.hypothesis}\nAcompanhar: ${row.metric}`)}</div>)}
        <h3 className="next-subheading">Conferir antes de publicar</h3><ul>{(p.copy?.checks || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
      </> : null}
      {tab === 'reference' ? <>
        {block('Lógica aproveitada', p.reference?.mechanism)}
        {[['hook', 'Gancho'], ['audience', 'Público'], ['problem', 'Problema'], ['offer', 'Oferta da referência'], ['claimedProof', 'Prova alegada'], ['cta', 'Ação proposta']].map(([key, label]) => <div key={key}>{block(label, p.reference?.[key])}</div>)}
        <h3 className="next-subheading">O que não copiar</h3><ul>{(p.reference?.avoidCopying || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
      </> : null}
    </div>
    <div className="ploa-actions"><a className="button button-secondary" href={`${API}/ads/${ad.id}/brief`} download="ploa-modelagem.md">Baixar plano completo</a></div>
  </Details>;
}

// O anúncio pronto: as artes montadas com a sua marca (dá para trocar a imagem de cada cena por uma foto sua),
// a legenda como vai aparecer no feed e o botão para baixar o arquivo final (imagem, carrossel ou vídeo).
const FORMAT = { video: 'Vídeo vertical', image: 'Imagem', carousel: 'Carrossel' };
function ReadyAd({ ad, jobs, enqueue, busy, notify, reload }) {
  const p = ad.analysis?.production;
  const [brand, setBrand] = useState(() => { try { return localStorage.getItem('ploa-ad-brand') || ''; } catch { return ''; } });
  const [theme, setTheme] = useState('blue'), [version, setVersion] = useState(0), [saving, setSaving] = useState(-1);
  useEffect(() => { try { localStorage.setItem('ploa-ad-brand', brand); } catch {} }, [brand]);
  if (!p) return null;
  const video = p.config?.format === 'video', width = video ? 720 : 1080, height = video ? 1280 : 1350, shown = 230, scale = shown / width;
  const rendering = jobs.some((job) => job.adId === ad.id && job.kind === 'render' && ['queued', 'running'].includes(job.status));
  const name = brand.trim() || 'Sua marca';
  const src = (i) => `${API}/ads/${ad.id}/render-preview?${new URLSearchParams({ brand: name, theme, scene: String(i), v: String(version) })}`;
  const photo = async (i, file) => {
    if (!file) return; setSaving(i);
    try {
      const base64 = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = reject; r.readAsDataURL(file); });
      await requestJson(`${API}/ads/${ad.id}/materials/${i}`, 'PUT', { base64, fit: 'cover', position: 'center' }); setVersion((v) => v + 1); reload();
    } catch (error) { notify(error.message, true); } finally { setSaving(-1); }
  };
  const removePhoto = async (i) => { try { await requestJson(`${API}/ads/${ad.id}/materials/${i}`, 'DELETE'); setVersion((v) => v + 1); reload(); } catch (error) { notify(error.message, true); } };
  const hasPhoto = (i) => (ad.materials || []).some((m) => m.slot === i);
  const caption = [p.copy?.primaryText, p.copy?.headline, p.copy?.cta].filter(Boolean).join('\n\n');
  return <Panel eyebrow="Seu anúncio pronto" title={p.concept} description={(FORMAT[p.config?.format] || '') + (p.config?.durationSeconds ? ` de ${p.config.durationSeconds} segundos` : '') + '. Criado a partir da lógica da referência, com a sua oferta.'}>
    <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'minmax(160px,1fr) minmax(120px,.6fr)' }}>
      <Field label="Nome da sua marca (aparece na arte)" value={brand} maxLength={50} placeholder="Ex.: Ronald Sites" onChange={setBrand} />
      <Field label="Cores" value={theme} options={[['blue', 'Azul escuro'], ['silver', 'Claro']]} onChange={setTheme} />
    </div>
    <div style={{ display: 'flex', gap: 14, overflowX: 'auto', padding: '14px 0 4px' }}>
      {p.scenes.map((scene, i) => <figure key={i} style={{ margin: 0, display: 'grid', gap: 6, flex: '0 0 auto', width: shown }}>
        <div style={{ width: shown, height: height * scale, overflow: 'hidden', borderRadius: 10, border: '1px solid rgba(127,127,127,.3)' }}>
          <iframe title={'Arte ' + (i + 1)} src={src(i)} loading="lazy" style={{ width, height, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', pointerEvents: 'none' }} />
        </div>
        <figcaption className="ploa-note" style={{ margin: 0 }}>{p.scenes.length > 1 ? `${i + 1}. ${scene.role || 'Cena'}${video ? ` · ${scene.start}–${scene.end} s` : ''}` : 'Arte do anúncio'}</figcaption>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <label className="button button-secondary" style={{ padding: '4px 10px', fontSize: '.78rem', minHeight: 0, cursor: 'pointer' }}>{saving === i ? 'Enviando…' : hasPhoto(i) ? 'Trocar foto' : 'Usar minha foto'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={saving >= 0} onChange={(e) => { void photo(i, e.target.files?.[0]); e.target.value = ''; }} /></label>
          {hasPhoto(i) ? <button type="button" className="button button-secondary" style={{ padding: '4px 10px', fontSize: '.78rem', minHeight: 0 }} onClick={() => void removePhoto(i)}>Tirar foto</button> : null}
        </div>
      </figure>)}
    </div>
    <div className="panel" style={{ padding: 16, display: 'grid', gap: 10, marginTop: 10 }}>
      <strong>{name} <span className="ploa-note" style={{ margin: 0, fontWeight: 400 }}>· Patrocinado</span></strong>
      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{p.copy?.primaryText}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderTop: '1px solid rgba(127,127,127,.25)', paddingTop: 10, flexWrap: 'wrap' }}>
        <span style={{ display: 'grid' }}><strong>{p.copy?.headline}</strong>{p.copy?.description ? <span className="ploa-note" style={{ margin: 0 }}>{p.copy.description}</span> : null}</span>
        <span className="button button-secondary" style={{ pointerEvents: 'none' }}>{p.copy?.cta || 'Saiba mais'}</span>
      </div>
    </div>
    <div className="ploa-actions">
      <Button primary disabled={busy || rendering} onClick={() => enqueue('render', { renderConfig: { brand: name, theme } })}>{rendering ? 'Gerando o arquivo…' : ad.rendered ? 'Gerar de novo com estas opções' : `Baixar ${video ? 'o vídeo' : p.config?.format === 'carousel' ? 'o carrossel' : 'a imagem'} pronto`}</Button>
      {ad.rendered && !rendering ? <a className="button button-secondary" href={ad.rendered.url} download>Baixar arquivo ({video ? 'MP4' : p.config?.format === 'carousel' ? 'ZIP' : 'PNG'})</a> : null}
      <Button onClick={async () => { try { await navigator.clipboard.writeText(caption); notify('Legenda copiada.'); } catch { notify('Não consegui copiar.', true); } }}>Copiar legenda</Button>
    </div>
    {video ? <p className="ploa-note">O vídeo sai sem narração. A fala de cada cena está em "Como o anúncio foi montado", para você gravar por cima se quiser.</p> : null}
  </Panel>;
}

const slugify = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

function SiteModel({ ad, enqueue, busy, notify, reload, origin }) {
  const [link, setLink] = useState(ad.offerUrl || ''), [brand, setBrand] = useState(''), [contact, setContact] = useState('');
  useEffect(() => setLink(ad.offerUrl || ''), [ad.offerUrl]);
  const saveLink = async () => { try { await requestJson(`${API}/ads/${ad.id}/site/link`, 'PUT', { url: link.trim() }); notify('Site da oferta salvo.'); reload(); } catch (error) { notify(error.message, true); } };
  const hasPage = Boolean(ad.site?.page);
  const [publishing, setPublishing] = useState(false), [needsCloudflare, setNeedsCloudflare] = useState(false), [name, setName] = useState('');
  const linkName = slugify(name || ad.site?.slug || ad.site?.config?.brand || brand || ad.advertiser);
  const publish = async () => {
    setPublishing(true);
    try { const r = await requestJson(`${API}/ads/${ad.id}/site/publish`, 'POST', { name: linkName }); notify('Página publicada: ' + r.url); reload(); }
    catch (error) { if (/Cloudflare/.test(error.message)) setNeedsCloudflare(true); notify(error.message, true); }
    finally { setPublishing(false); }
  };
  return <Panel eyebrow="Site" title="Modelar o site da referência" description="O Ploa lê o site que o anúncio divulga, entende a estrutura e cria uma página sua, com a sua oferta e o seu contato.">
    <div className="next-operation-grid">
      <Field label="Site da oferta" value={link} placeholder="https://…" onChange={setLink} />
      <Field label="Nome da sua marca na página" value={brand} maxLength={90} onChange={setBrand} />
      <Field label="Seu contato (link wa.me, opcional)" value={contact} placeholder="https://wa.me/5571999999999" onChange={setContact} />
    </div>
    <div className="ploa-actions">
      {link.trim() !== (ad.offerUrl || '') ? <Button onClick={() => void saveLink()} disabled={!/^https:\/\//.test(link.trim())}>Salvar site</Button> : null}
      <Button primary disabled={busy || !ad.offerUrl || !brand.trim()} onClick={() => enqueue('site_model', { siteConfig: { brand: brand.trim(), contactUrl: contact.trim(), country: ad.country || 'BR' } })}>{hasPage ? 'Modelar de novo' : 'Modelar minha página'}</Button>
      {!ad.offerUrl ? <Button disabled={busy} onClick={() => enqueue('site_discover', {})}>Achar o site pelo anúncio</Button> : null}
    </div>
    {hasPage ? <>
      <iframe title="Prévia da sua página" src={`${API}/ads/${ad.id}/site/preview`} sandbox="" style={{ width: '100%', height: 520, border: '1px solid rgba(127,127,127,.3)', borderRadius: 8, background: '#fff', marginTop: 12 }} />
      <div className="next-operation-grid"><Field label="Nome do site no link (combine com o site)" value={name || linkName} maxLength={60} placeholder="barbearia-sao-jose" onChange={setName} /></div>
      <p className="ploa-note">O link vai ficar: <b>{(origin || 'https://site-demonstracao.SUACONTA.workers.dev') + '/' + (linkName || 'nome-do-site')}</b></p>
      <div className="ploa-actions">
        <Button primary disabled={busy || publishing || !linkName} onClick={() => void publish()}>{publishing ? 'Publicando…' : ad.site?.publishedUrl ? 'Publicar de novo' : 'Publicar com link próprio'}</Button>
        <a className="button button-secondary" href={`${API}/ads/${ad.id}/site/export`} download="minha-pagina.html">Baixar página (HTML)</a>
      </div>
      {ad.site?.publishedUrl ? <p className="ploa-note">Link publicado: <a className="text-action" href={ad.site.publishedUrl} target="_blank" rel="noopener noreferrer">{ad.site.publishedUrl}</a></p> : null}
      {needsCloudflare ? <div className="panel" style={{ padding: 12, marginTop: 8 }}><p className="ploa-note">Para publicar, conecte a sua conta gratuita da Cloudflare (crie a conta em dash.cloudflare.com, gere um token com o modelo "Edit Cloudflare Workers" e cole abaixo). A página fica na sua conta.</p><CloudflareForm onSaved={() => { setNeedsCloudflare(false); void publish(); }} /></div> : null}
    </> : null}
  </Panel>;
}

function ActiveAdsEditor({ ad, notify, reload }) {
  const [value, setValue] = useState(ad.activeAds ?? '');
  useEffect(() => setValue(ad.activeAds ?? ''), [ad.activeAds]);
  const save = async () => { try { await requestJson(`${API}/ads/${ad.id}`, 'PUT', { activeAds: String(value).trim() === '' ? null : Number(value) }); notify('Salvo.'); reload(); } catch (error) { notify(error.message, true); } };
  return <div className="next-operation-grid" style={{ marginTop: 12 }}>
    <Field label="Anúncios ativos desse anunciante (Biblioteca de Anúncios)" type="number" min={0} value={value} placeholder="Ex.: 109" onChange={setValue} />
    <div className="ploa-actions" style={{ marginTop: 0 }}><Button disabled={String(value) === String(ad.activeAds ?? '')} onClick={() => void save()}>Salvar número</Button></div>
    <span />
  </div>;
}

function Detail({ id, close, jobs, notify, refreshList, origin }) {
  const [ad, setAd] = useState(null), [busy, setBusy] = useState(false);
  const load = useCallback(() => requestJson(`${API}/ads/${id}`).then(setAd).catch((error) => notify(error.message, true)), [id, notify]);
  useEffect(() => { void load(); }, [load]);
  const running = jobs.some((job) => job.adId === id && ['queued', 'running'].includes(job.status));
  useEffect(() => { if (!running) void load(); }, [running, load]);
  const enqueue = async (kind, extra = {}) => { setBusy(true); try { await requestJson(API + '/jobs', 'POST', { kind, adId: id, targetCountry: 'BR', ...extra }); notify('Tarefa na fila. O resultado aparece aqui.'); refreshList(); } catch (error) { notify(error.message, true); } finally { setBusy(false); } };
  if (!ad) return <p className="ploa-note">Carregando referência…</p>;
  const days = daysActive(ad);
  return <div style={{ display: 'grid', gap: 18 }}>
    <Panel eyebrow={ad.advertiser + (ad.niche && ad.niche !== 'Sem nicho' ? ' · ' + ad.niche : '')} title={ad.title} description={<>{days ? `Rodando há ${days} dia${days > 1 ? 's' : ''}. ` : ''}{ad.referenceUrl && /^https/.test(ad.referenceUrl) ? <a className="text-action" href={ad.referenceUrl} target="_blank" rel="noopener noreferrer">Abrir original ↗</a> : null}</>}>
      {ad.media?.length ? <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{ad.media.map((m) => m.mime.startsWith('video') ? <video key={m.id} src={m.url} controls style={{ maxWidth: 280, maxHeight: 360, borderRadius: 8 }} /> : <img key={m.id} src={m.url} alt="Mídia da referência" style={{ maxWidth: 280, maxHeight: 360, borderRadius: 8, objectFit: 'contain' }} />)}</div> : <p className="ploa-note">Sem imagem ou vídeo. Envie o print para a análise ficar melhor.</p>}
      {ad.body ? <p style={{ whiteSpace: 'pre-wrap' }}>{ad.body}</p> : null}
      <ActiveAdsEditor ad={ad} notify={notify} reload={load} />
      <div className="ploa-actions">
        <Button primary disabled={busy || running} onClick={() => enqueue('model', { format: ad.media?.some((m) => m.mime.startsWith('video')) ? 'video' : 'image', duration: 30 })}>{ad.analysis?.production ? 'Criar de novo meu anúncio' : 'Criar meu anúncio a partir desta referência'}</Button>
        {ad.media?.length ? <Button disabled={busy || running} onClick={() => enqueue('extract')}>Ler texto da imagem/vídeo</Button> : null}
        <Button onClick={close}>Voltar à lista</Button>
        <Button onClick={async () => { if (!window.confirm('Excluir esta referência?')) return; try { await requestJson(`${API}/ads/${id}`, 'DELETE'); refreshList(); close(); } catch (error) { notify(error.message, true); } }}>Excluir</Button>
      </div>
      {running ? <p className="ploa-note" role="status">Trabalhando nesta referência… o resultado aparece aqui quando terminar.</p> : null}
    </Panel>
    <ReadyAd ad={ad} jobs={jobs} enqueue={enqueue} busy={busy || running} notify={notify} reload={load} />
    <Production ad={ad} />
    <SiteModel ad={ad} enqueue={enqueue} busy={busy || running} notify={notify} reload={load} origin={origin} />
  </div>;
}

// Embaralha com uma semente fixa por sessão: a vitrine muda a cada abertura do Ploa, mas não pula enquanto você olha.
const SEED = (() => { try { const v = sessionStorage.getItem('ploa-vitrine-seed'); if (v) return Number(v); const n = Math.floor(Math.random() * 1e9); sessionStorage.setItem('ploa-vitrine-seed', String(n)); return n; } catch { return 12345; } })();
const hashOf = (text) => { let h = SEED; for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 2654435761) >>> 0; return h; };
// Força de um anúncio: anúncios ativos do anunciante pesam mais; tempo no ar desempata.
const strengthOf = (ad) => (activeOf(ad) || 0) + Math.min(daysActive(ad) || 0, 365) / 20 + (hashOf(ad.id) % 100) / 1000;
const showcaseOrder = (ads) => {
  // Vitrine: no máximo 2 anúncios por anunciante e nada de texto repetido (os outros continuam nas outras ordens).
  const perAdvertiser = new Map(), seen = new Set();
  ads = ads.filter((ad) => {
    const name = String(ad.advertiser || '').toLowerCase(), text = name + '|' + String(ad.body || ad.title || '').toLowerCase().replace(/\s+/g, ' ').slice(0, 160);
    if (seen.has(text) || (perAdvertiser.get(name) || 0) >= 2) return false;
    seen.add(text); perAdvertiser.set(name, (perAdvertiser.get(name) || 0) + 1); return true;
  });
  const groups = new Map();
  for (const ad of ads) { const key = ad.niche || 'Sem nicho'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(ad); }
  const lists = [...groups.values()].map((list) => list.sort((a, b) => strengthOf(b) - strengthOf(a))).sort((a, b) => strengthOf(b[0]) - strengthOf(a[0]));
  const out = [];
  for (let i = 0; out.length < ads.length; i += 1) for (const list of lists) if (list[i]) out.push(list[i]);
  return out;
};
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const offerOf = (ad) => ad.analysis?.production?.reference?.offer || (ad.offerUrl ? hostOf(ad.offerUrl) : '');
const creativesOf = (ad) => Math.max(1, Number(ad.variants) || 0);
// Só o número real da Biblioteca (versões de um mesmo anúncio não contam como anúncios ativos).
const activeOf = (ad) => Number.isInteger(ad.activeAds) && ad.activeAds > 0 ? ad.activeAds : null;
const PLATFORM = { facebook: 'Facebook', instagram: 'Instagram', messenger: 'Messenger', audience_network: 'Audience Network', threads: 'Threads' };
// Destaque: muitos anúncios ativos = anunciante escalando.
function Hot({ n, size = '1.15rem' }) { return n ? <strong style={{ color: '#fff', fontSize: size, fontWeight: 800, letterSpacing: '-.01em' }}>🔥 {n.toLocaleString('pt-BR')} anúncio{n > 1 ? 's' : ''} ativo{n > 1 ? 's' : ''}</strong> : null; }

// Biblioteca: cards dos anúncios (com tempo no ar, nº de criativos e oferta) e ranking de anunciantes.
function Library({ ads: list, query, setQuery, sort, setSort, open, filling, country, setCountry }) {
  const [view, setView] = useState('ads');
  const ads = useMemo(() => sort === 'showcase' ? showcaseOrder(list) : list, [list, sort]);
  const ranking = useMemo(() => {
    const map = new Map();
    for (const ad of ads) {
      const row = map.get(ad.advertiser) || { advertiser: ad.advertiser, creatives: 0, ads: 0, days: 0, offers: new Map(), niche: ad.niche, first: ad };
      row.ads += 1; row.creatives += creativesOf(ad); row.active = Math.max(row.active || 0, activeOf(ad) || 0); row.days = Math.max(row.days, daysActive(ad) || 0);
      const offer = offerOf(ad); if (offer) row.offers.set(offer, (row.offers.get(offer) || 0) + 1);
      map.set(ad.advertiser, row);
    }
    return [...map.values()].map((row) => ({ ...row, offer: [...row.offers.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '' }))
      .sort((a, b) => (b.active || b.creatives) - (a.active || a.creatives) || b.days - a.days);
  }, [ads]);
  const badge = (text) => <span style={{ display: 'inline-block', fontSize: '.72rem', padding: '2px 8px', borderRadius: 999, border: '1px solid rgba(127,127,127,.35)' }}>{text}</span>;
  return <Panel eyebrow="Vitrine" title="Anúncios que estão rodando" description="Anúncios de vários nichos e países, atualizados sozinhos. Os mais fortes de cada nicho (mais anúncios ativos e mais tempo no ar) aparecem primeiro.">
    {filling ? <p className="ploa-note" role="status" style={{ marginTop: 0 }}>Montando a vitrine: trazendo anúncios de {filling}…</p> : null}
    <div className="next-operation-grid">
      <Field label="Buscar por texto, anunciante ou nicho" value={query} onChange={setQuery} />
      <Field label="País" value={country} options={[['', 'Todos os países'], ...COUNTRIES]} onChange={setCountry} />
      <Field label="Mostrar" value={view} options={[['ads', 'Anúncios'], ['advertisers', 'Ranking de anunciantes']]} onChange={setView} />
      {view === 'ads' ? <Field label="Ordenar por" value={sort} options={[['showcase', 'Vitrine (variado)'], ['duration', 'Mais tempo no ar'], ['signals', 'Mais sinais de resultado'], ['recent', 'Mais recentes']]} onChange={setSort} /> : <span />}
    </div>
    {!ads.length ? <p className="ploa-note" style={{ marginTop: 18 }}>{filling ? 'Os primeiros anúncios chegam em alguns minutos.' : 'Nenhum anúncio ainda. A vitrine começa a se encher sozinha logo depois que o Ploa abre, ou pesquise um nicho acima.'}</p> : view === 'ads'
      ? <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))', marginTop: 18 }}>
        {ads.map((ad) => { const image = ad.media?.find((m) => m.mime?.startsWith('image')); const days = daysActive(ad); const offer = offerOf(ad); return <button key={ad.id} type="button" onClick={() => open(ad.id)} className="panel" style={{ textAlign: 'left', display: 'grid', gap: 8, padding: 14, cursor: 'pointer', alignContent: 'start' }}>
          {image ? <img src={image.url} alt="" style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 8 }} /> : <div style={{ height: 160, borderRadius: 8, display: 'grid', placeItems: 'center', border: '1px dashed rgba(127,127,127,.35)' }} className="ploa-note">Sem imagem</div>}
          <Hot n={activeOf(ad)} />
          <strong>{ad.country ? <span title={(COUNTRIES.find(([c]) => c === ad.country) || [])[1] || ad.country} style={{ display: 'inline-block', fontSize: '.66rem', fontWeight: 700, padding: '1px 6px', marginRight: 6, borderRadius: 6, border: '1px solid rgba(127,127,127,.45)', verticalAlign: 'middle' }}>{ad.country}</span> : null}{ad.advertiser}</strong>
          <div style={{ display: 'grid', gap: 3, fontSize: '.8rem', color: 'var(--muted, #aab4c3)' }}>
            <span>⏱️ {days ? `No ar há ${days} dia${days > 1 ? 's' : ''}` : 'Início não informado'}</span>
            {Number(ad.variants) > 1 ? <span>🧩 Anúncio com várias versões</span> : null}
            {ad.placements?.length ? <span>📱 {ad.placements.map((x) => PLATFORM[x] || x).join(', ')}</span> : null}
            <span>🎯 {offer ? 'Oferta: ' + offer : 'Oferta ainda não analisada'}</span>
          </div>
          <span className="ploa-note" style={{ margin: 0 }}>{(ad.title || ad.body || '').slice(0, 90)}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {ad.niche && ad.niche !== 'Sem nicho' ? badge(ad.niche) : null}
            {ad.analysis?.production ? badge('Anúncio criado') : null}
            {ad.site?.hasPage ? badge('Site modelado') : null}
          </div>
        </button>; })}
      </div>
      : <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
        {ranking.map((row, i) => <button key={row.advertiser} type="button" onClick={() => open(row.first.id)} className="panel" style={{ textAlign: 'left', display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 14, alignItems: 'center', padding: 14, cursor: 'pointer' }}>
          <strong style={{ fontSize: '1.1rem', opacity: .7 }}>#{i + 1}</strong>
          <span style={{ display: 'grid', gap: 4 }}><Hot n={row.active || null} size="1rem" /><strong>{row.advertiser}</strong><span className="ploa-note" style={{ margin: 0 }}>{row.offer ? 'Oferta: ' + row.offer : 'Oferta ainda não analisada'}</span></span>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>{badge(`${row.creatives} criativo${row.creatives > 1 ? 's' : ''}`)}{row.days ? badge(`${row.days} dias no ar`) : null}</span>
        </button>)}
      </div>}
  </Panel>;
}

export function AdsPage() {
  const [data, setData] = useState(null), [query, setQuery] = useState(''), [sort, setSort] = useState('showcase'), [country, setCountry] = useState(''), [open, setOpen] = useState(null), [notice, setNotice] = useState(null);
  const [connections, reloadConnections] = useConnections();
  const notify = useCallback((text, error = false) => { setNotice({ text, error }); setTimeout(() => setNotice(null), 6000); }, []);
  const load = useCallback(() => requestJson(API + '?' + new URLSearchParams({ query, sort: sort === 'showcase' ? 'recent' : sort, limit: '100', ...(country ? { country } : {}) })).then(setData).catch((error) => notify(error.message, true)), [query, sort, country, notify]);
  useEffect(() => { void load(); }, [load]);
  const running = useMemo(() => (data?.jobs || []).filter((job) => ['queued', 'running'].includes(job.status)), [data]);
  // Buscas automáticas da vitrine não entram na fila visível; aparecem só como aviso discreto.
  const active = running.filter((job) => !job.showcase), filling = running.find((job) => job.showcase) ? 'outros nichos' : '';
  useEffect(() => { if (!running.length) return; const t = setInterval(() => void load(), active.length ? 3000 : 15000); return () => clearInterval(t); }, [running.length, active.length, load]);
  const saveContext = async (businessContext) => { try { setData(await requestJson(API + '/settings', 'PUT', { businessContext })); notify('Salvo.'); } catch (error) { notify(error.message, true); } };
  const ads = data?.ads || [];
  return <section className="view-panel next-operation next-enter" data-view-panel="anuncios">
    <PageIntro eyebrow="Laboratório" title="Anúncios" description="Guarde anúncios de referência, entenda por que funcionam e transforme em um anúncio e um site seus." />
    <ScreenHelp screen="anuncios" />
    {notice ? <p className={notice.error ? 'next-error' : 'ploa-note'} role="status">{notice.text}</p> : null}
    <ConnectionGate feature="ai" connections={connections} reload={reloadConnections} mode="above">
      {open ? <Detail id={open} close={() => setOpen(null)} jobs={data?.jobs || []} notify={notify} refreshList={load} origin={data?.settings?.pagesOrigin} /> : <>
        <div style={{ display: 'grid', gap: 18 }}>
        <LibrarySearch notify={notify} reload={load} status={data?.libraryStatus} />
        {active.length ? <Panel eyebrow="Fila" title="Em andamento">{active.map((job) => <p key={job.id} className="ploa-note">{JOB_LABEL[job.kind] || job.kind} · {STATUS_LABEL[job.status] || job.status}{job.progress?.stage ? ' · ' + job.progress.stage : ''}</p>)}</Panel> : null}
        <Library ads={ads} query={query} setQuery={setQuery} sort={sort} setSort={setSort} open={setOpen} filling={filling} country={country} setCountry={setCountry} />
        <AddReference notify={notify} onAdded={(id) => { void load(); if (id) setOpen(id); }} />
        <BusinessContext value={data?.settings?.businessContext} onSave={saveContext} />
        <p className="ploa-note">Busca automática pela API da Meta (Portugal e Espanha) e geração de vídeo continuam na <a className="text-action" href={pageLink('ads')}>tela avançada</a>.</p>
        </div>
      </>}
    </ConnectionGate>
  </section>;
}
