import React, { useCallback, useEffect, useState } from 'react';
import { Button, Field } from './forms.jsx';
import { requestJson } from './operation-api.js';
import { pageLink } from './navigation.js';

// Tutoriais "Antes de começar" para empresas novas. Some sozinho quando a conexão fica pronta.
const GUIDES = {
  whatsapp: {
    title: 'Conecte o WhatsApp',
    what: 'O Ploa usa o seu WhatsApp para enviar as primeiras mensagens e responder os contatos. A conexão funciona como o WhatsApp Web: o seu celular continua sendo o aparelho principal.',
    needs: ['Um número de WhatsApp só para prospecção, de preferência separado do número principal.', 'Google Chrome instalado neste computador.', 'O celular com o número em mãos, com internet.'],
    steps: [
      ['Instale o Google Chrome', 'Se ainda não tiver, baixe em google.com/chrome e instale normalmente.', 'https://www.google.com/chrome/'],
      ['Abra IA → Configurações', 'Clique em "Conectar WhatsApp". Aparece um QR code ou a opção de receber um código.'],
      ['Leia o QR no celular', 'No WhatsApp do celular: Configurações → Aparelhos conectados → Conectar aparelho, e aponte para o QR. Ou digite o código de 8 letras.'],
      ['Aqueça antes de disparar', 'Depois de conectar, espere algumas horas antes da primeira fila e comece com poucas mensagens por dia.'],
    ],
    tips: ['Use intervalos longos e pausas entre blocos (já vêm configurados).', 'Inclua na mensagem uma forma de a pessoa pedir para não receber mais. Denúncias derrubam o número.', 'Mande links só depois que o contato responder.'],
    action: { label: 'Ir para a conexão do WhatsApp', href: () => pageLink('ai') },
  },
  ai: {
    title: 'Ative a IA de atendimento',
    what: 'A IA lê as respostas dos contatos, conversa no seu tom, monta o escopo e ajuda a fechar a proposta, sempre dentro das regras que você definir.',
    needs: ['Uma chave de um dos provedores que o Ploa aceita: Groq ou Google Gemini. Os dois têm plano gratuito.', 'Os seus serviços e preços cadastrados na aba IA.', '5 minutos.'],
    steps: [
      ['Escolha o provedor', 'Groq: respostas rápidas e plano gratuito com limite diário. Google Gemini: plano gratuito do Google AI Studio. Use o que preferir.'],
      ['Gere a chave no Groq', 'Crie a conta em console.groq.com, abra "API Keys" → "Create API Key" e copie a chave.', 'https://console.groq.com/keys'],
      ['Ou gere a chave no Gemini', 'Entre com sua conta Google no AI Studio e clique em "Create API key".', 'https://aistudio.google.com/apikey'],
      ['Cole no Ploa', 'Em IA → Configurações, escolha o provedor, cole a chave e confirme o uso de dados.'],
      ['Teste antes de ligar', 'Use a aba IA → Testes para simular uma conversa. Só depois ligue o atendimento automático.'],
    ],
    tips: ['A chave fica guardada protegida pelo Windows, só neste computador.', 'O plano gratuito tem limite diário; o Ploa avisa quando estiver perto.'],
    action: { label: 'Ir para as configurações da IA', href: () => pageLink('ai') },
  },
  demos: {
    title: 'Ative o Demo de sites',
    what: 'Gera uma prévia de site para cada lead, com o nome e o segmento da empresa, e publica num link para você mandar quando o lead responder. Os sites ficam na sua própria conta da Cloudflare: os dados e os links são seus.',
    needs: ['Uma conta gratuita na Cloudflare (o plano grátis basta).', 'Um token de API criado nessa conta.', '5 minutos.'],
    steps: [
      ['Crie a sua conta na Cloudflare', 'Cadastre-se com o seu e-mail e confirme o e-mail que a Cloudflare enviar. Não precisa de cartão nem de domínio.', 'https://dash.cloudflare.com/sign-up'],
      ['Crie o token de API', 'Em "Meu perfil" → "Tokens de API", clique em "Criar token" e use o modelo "Edit Cloudflare Workers". Em "Account Resources" escolha a sua conta, avance e clique em "Criar token". Copie o token: ele só aparece uma vez.', 'https://dash.cloudflare.com/profile/api-tokens'],
      ['Cole o token abaixo', 'O Ploa monta sozinho o serviço de demos na sua conta e cria o seu endereço de publicação. O token é usado só nessa hora e não fica salvo.'],
      ['Gere o primeiro demo', 'Escolha um cliente que respondeu, gere o demo, confira a prévia e publique.'],
    ],
    tips: ['O plano gratuito da Cloudflare aguenta com folga o volume de demos.', 'Os links não aparecem no Google.', 'Se trocar de computador, é só repetir este passo com um token novo.'],
    cloudflare: true,
  },
  demosTemplate: {
    title: 'Demo de sites: crie o seu modelo',
    what: 'O Demo de sites gera uma prévia de site para cada lead usando um modelo de site da sua empresa, com a sua identidade visual. Os modelos que vêm no Ploa são exclusivos de quem os criou, então cada empresa usa o seu.',
    needs: ['Um modelo de site próprio, com a sua marca: cores, fontes, logo e estilo das páginas.'],
    steps: [
      ['Monte o seu modelo', 'A criação de modelos próprios ainda não está disponível nesta versão do Ploa. Assim que estiver, ela aparece aqui.'],
      ['Conecte a sua hospedagem', 'Com o modelo pronto, o Ploa pede a sua conta gratuita da Cloudflare para publicar os demos.'],
    ],
    tips: ['Enquanto isso, todas as outras funções do Ploa funcionam normalmente.'],
  },
  meta: {
    title: 'Conecte a Biblioteca de Anúncios da Meta',
    what: 'O minerador busca anúncios ativos na Biblioteca de Anúncios da Meta para você estudar referências e criar os seus criativos.',
    needs: ['Uma conta de desenvolvedor da Meta (gratuita).', 'Identidade confirmada na Meta para acessar a Biblioteca de Anúncios.', 'Um token de acesso.'],
    steps: [
      ['Confirme sua identidade', 'Siga o passo a passo da Meta para ter acesso à API da Biblioteca de Anúncios.', 'https://www.facebook.com/ads/library/api'],
      ['Crie um app de desenvolvedor', 'Em developers.facebook.com, crie um app do tipo "Empresa".', 'https://developers.facebook.com/apps/'],
      ['Gere o token', 'No Explorador da Graph API, selecione o seu app e gere um token de acesso. Copie o token.', 'https://developers.facebook.com/tools/explorer/'],
      ['Cole no Ploa', 'Cole o token abaixo e salve. A coleta pela API cobre Portugal e Espanha.'],
    ],
    tips: ['FFmpeg (vídeo) e Tesseract (texto em imagens) são opcionais e só servem para exportar vídeos e ler texto das imagens.'],
    token: true,
  },
  search: {
    title: 'Como funciona a busca de leads',
    what: 'A busca encontra empresas por cidade e categoria em bases públicas de mapas e monta a sua planilha de contatos.',
    needs: ['Internet.', 'Escolher as cidades e categorias abaixo.'],
    steps: [
      ['Escolha cidades e categorias', 'Adicione as localidades e os segmentos que quer prospectar.'],
      ['Inicie a busca', 'A busca pode levar de minutos a horas, conforme o tamanho das cidades. Pode pausar e retomar depois.'],
      ['Revise a planilha', 'Os contatos entram na planilha com nome, endereço, telefone e redes, quando existem.'],
    ],
    tips: ['Os dados vêm de bases abertas (OpenStreetMap e Overture). Nem toda empresa tem telefone ou WhatsApp cadastrado.', 'Não precisa de chave nem de conta.'],
    acknowledge: 'Entendi, começar',
  },
};

export function useConnections() {
  const [state, setState] = useState(null);
  const reload = useCallback(() => requestJson('/api/connections').then(setState).catch(() => setState({ managed: false, features: {} })), []);
  useEffect(() => { reload(); }, [reload]);
  return [state, reload, setState];
}

function TokenForm({ onSaved }) {
  const [token, setToken] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  return <form onSubmit={async (event) => { event.preventDefault(); setBusy(true); setMsg(''); try { await requestJson('/api/creative-miner/settings', 'PUT', { token: token.trim() }); setToken(''); onSaved(); } catch (error) { setMsg(error.message); } finally { setBusy(false); } }}>
    <div className="next-operation-grid"><Field label="Token da Meta" type="password" value={token} onChange={setToken} autoComplete="off" required minLength={20} /></div>
    <div className="ploa-actions"><Button primary type="submit" disabled={busy || token.trim().length < 20}>{busy ? 'Salvando…' : 'Salvar e continuar'}</Button></div>
    {msg ? <p className="ploa-note" role="alert">{msg}</p> : null}
  </form>;
}

export function CloudflareForm({ onSaved }) {
  const [token, setToken] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  return <form onSubmit={async (event) => { event.preventDefault(); setBusy(true); setMsg(''); try { const status = await requestJson('/api/connections/demos/cloudflare', 'POST', { apiToken: token.trim() }); setToken(''); onSaved(status); } catch (error) { setMsg(error.message); } finally { setBusy(false); } }}>
    <div className="next-operation-grid"><Field label="Token de API da Cloudflare" type="password" value={token} onChange={setToken} autoComplete="off" required minLength={30} /></div>
    <div className="ploa-actions"><Button primary type="submit" disabled={busy || token.trim().length < 30}>{busy ? 'Montando na sua conta… (até 1 minuto)' : 'Conectar e montar'}</Button></div>
    {msg ? <p className="ploa-note" role="alert">{msg}</p> : null}
  </form>;
}

export function GuideCard({ feature, onDone, onClose }) {
  const g = GUIDES[feature];
  if (!g) return null;
  return <section className="panel next-operation-panel script-settings-panel ploa-connection-guide" aria-labelledby={'guide-' + feature}>
    <div className="settings-heading"><div><span>Antes de começar</span><h2 id={'guide-' + feature}>{g.title}</h2></div><p>{g.what}</p></div>
    <fieldset>
      <h3 style={{ margin: '0 0 8px', fontSize: '.95rem' }}>O que você vai precisar</h3>
      <ul style={{ margin: '0 0 20px', paddingLeft: 20, display: 'grid', gap: 6 }}>{g.needs.map((n) => <li key={n}>{n}</li>)}</ul>
      <h3 style={{ margin: '0 0 8px', fontSize: '.95rem' }}>Passo a passo</h3>
      <ol style={{ margin: '0 0 20px', paddingLeft: 20, display: 'grid', gap: 12 }}>{g.steps.map(([title, text, link]) => <li key={title}><b>{title}</b><br /><span>{text}</span>{link ? <><br /><a className="text-action" href={link} target="_blank" rel="noopener noreferrer">Abrir {new URL(link).hostname.replace(/^www\./, '')} ↗</a></> : null}</li>)}</ol>
      {g.tips?.length ? <><h3 style={{ margin: '0 0 8px', fontSize: '.95rem' }}>Dicas</h3><ul style={{ margin: '0 0 20px', paddingLeft: 20, display: 'grid', gap: 6 }}>{g.tips.map((t) => <li key={t}>{t}</li>)}</ul></> : null}
      {g.cloudflare ? <CloudflareForm onSaved={onDone} /> : null}
      {g.token ? <TokenForm onSaved={onDone} /> : null}
      <div className="ploa-actions">
        {g.action ? <a className="button button-primary" href={g.action.href()}>{g.action.label}</a> : null}
        {g.acknowledge ? <Button primary onClick={onDone}>{g.acknowledge}</Button> : null}
        {onClose ? <Button onClick={onClose}>Fechar tutorial</Button> : null}
      </div>
    </fieldset>
  </section>;
}

// mode "replace": mostra só o tutorial até conectar. mode "above": tutorial em cima e a tela embaixo
// (para telas onde a própria configuração acontece, como a IA).
// Depois de configurado, a tela fica limpa, igual à da conta do dono (sem tutorial nem aviso).
export function ConnectionGate({ feature, connections, reload, mode = 'replace', children }) {
  const info = connections?.features?.[feature];
  if (!connections) return mode === 'replace' ? null : children;
  if (!info?.showGuide) return children;
  const done = async () => {
    if (feature === 'search') { try { await requestJson('/api/connections/search/seen', 'POST', {}); } catch {} }
    reload();
  };
  const card = <GuideCard feature={info.needsTemplate ? 'demosTemplate' : feature} onDone={done} />;
  return mode === 'above' ? <>{card}{children}</> : card;
}
