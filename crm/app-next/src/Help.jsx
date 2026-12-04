import React, { useState } from 'react';
import { Button, Details } from './forms.jsx';
import { pageLink } from './navigation.js';
import { useConnections } from './ConnectionGuide.jsx';

// Tutoriais só para contas de empresas (a conta do dono fica limpa). Depois de vistos, somem.
function useCompanyAccount() { const [c] = useConnections(); return c ? c.managed === true : null; }

// Tutoriais das funções novas. Ficam em dois lugares:
// - "Novidades desta versão" no Dashboard (aparece uma vez por versão; dá para fechar);
// - "Como usar esta tela" no topo de cada tela, sempre disponível e recolhido.
export const HELP_VERSION = '0.2.7';

const TOPICS = {
  chatbot: {
    title: 'Chatbot com menu e enquetes',
    view: 'ai',
    what: 'Quando um lead responde à sua primeira mensagem, o Ploa conduz a conversa por um roteiro com opções para tocar (enquetes do WhatsApp): ver uma prévia do site, saber valores, melhorar o site atual ou conversar. Depois do roteiro, a IA continua a conversa normalmente.',
    steps: [
      'Primeiro, abra o bloco "Textos do chatbot" e escreva todas as mensagens e opções do seu jeito (o Ploa não vem com textos prontos).',
      'Depois, em IA → Configurações, no bloco "WhatsApp · atendimento contínuo", ligue "Atender em roteiro (chatbot) antes da IA livre".',
      'O modo de atendimento da IA precisa estar em automático e a chave da IA conectada.',
      'Para mudar as frases do roteiro, abra o bloco "Textos do chatbot". As opções continuam com o mesmo papel, só o texto muda.',
      'Se o WhatsApp do lead não mostrar enquetes, o Ploa manda as opções numeradas e entende quando a pessoa responde com o número.',
    ],
  },
  owner: {
    title: 'Aviso no seu WhatsApp pessoal',
    view: 'ai',
    what: 'O Ploa avisa no seu número pessoal quando um lead fica quente (pediu valores, gostou da prévia, quer fechar) ou pede para falar com você, e quando um anunciante da vitrine começa a escalar.',
    steps: [
      'Em IA → Configurações, preencha "Seu WhatsApp pessoal para avisos" com país e DDD (ex.: 55 71 99999-9999).',
      'O aviso sai pelo WhatsApp conectado ao Ploa, então ele precisa estar conectado.',
      'O seu número pessoal nunca recebe resposta da IA nem do chatbot.',
    ],
  },
  safety: {
    title: 'Quem a IA responde (e quem ela nunca responde)',
    view: 'ai',
    what: 'A IA e o chatbot só respondem contatos que receberam a sua mensagem de prospecção pelo Ploa, contatos com proposta em andamento ou contatos que você liberar. Amigos, família e quem escreve primeiro ficam com você.',
    steps: [
      'Para deixar a IA atender uma conversa que você começou pelo celular, abra a conversa em Leads e clique em "Liberar para IA".',
      'Para tirar a IA de uma conversa, clique em "Assumir atendimento".',
      'O Ploa não responde sozinho quando: a mensagem chega sem texto (áudio, foto), é antiga (o WhatsApp reenvia ao conectar), o contato já disse que não tem interesse, ou quem responde é um robô da empresa. Nesses casos a conversa aparece para você com o motivo.',
    ],
  },
  rescue: {
    title: 'Resgate de leads que sumiram',
    view: 'ai',
    what: 'Quando um lead conversou e parou de responder, o Ploa manda até 3 mensagens de retomada em dias diferentes. Você pode oferecer um desconto no site e, no último resgate, a primeira mensalidade grátis.',
    steps: [
      'Em IA → Configurações, abra "Resgate de leads que sumiram", escreva as mensagens de cada situação e ligue o resgate.',
      'Escolha depois de quantos dias sem resposta sai o 1º e o 2º resgate, e o máximo por dia.',
      'Opcional: coloque o desconto (%) e marque a mensalidade grátis no último resgate. O valor aparece riscado com o valor novo ao lado.',
      'Escolha se os leads que você assumiu também recebem resgate.',
      'O resultado aparece no Dashboard, em "Resgate de leads": quantos voltaram a responder e quantos fecharam.',
    ],
  },
  single: {
    title: 'Enviar para um número (envio avulso)',
    view: 'messages',
    what: 'Achou uma empresa no Instagram ou em outro lugar? Cole o número e o nome, e o Ploa manda a primeira mensagem com a copy pronta, com o mesmo cuidado dos disparos. Daí em diante ela segue o mesmo atendimento (chatbot, IA, resgate).',
    steps: [
      'Em Mensagens, abra o bloco "Enviar para um número (envio avulso)".',
      'Preencha o WhatsApp com DDD, o nome da empresa e a categoria (ela escolhe a copy). País e cidade são opcionais.',
      'Clique em "Enviar mensagem". O envio aparece em "Últimos envios avulsos" com o status.',
      'Se o número já recebeu mensagem antes ou pediu para não receber, o Ploa não envia de novo.',
    ],
  },
  showcase: {
    title: 'Vitrine de anúncios',
    view: 'anuncios',
    what: 'A tela de Anúncios abre com uma vitrine de anúncios que estão rodando agora na Biblioteca de Anúncios da Meta, de vários nichos e países, sem precisar de token da Meta. Os mais fortes de cada nicho (mais anúncios ativos e mais tempo no ar) aparecem primeiro.',
    steps: [
      'Abra Anúncios. Na primeira vez, a vitrine começa a se encher sozinha em cerca de 1 minuto, com vários nichos de uma vez, e continua trazendo nichos novos.',
      'Quer um nicho específico? Use "Buscar anúncios que estão rodando", escolha o país e clique em Buscar.',
      'Use o filtro de país e a ordem ("Vitrine", "Mais tempo no ar", "Mais sinais de resultado") para explorar. "Ranking de anunciantes" mostra quem tem mais anúncios ativos.',
      'O número de anúncios ativos de cada anunciante se atualiza sozinho a cada 12 horas. Marcas gigantes e anúncios repetidos ficam de fora.',
      'Se um anunciante de repente multiplicar os anúncios ativos, você recebe um aviso no seu WhatsApp pessoal.',
    ],
  },
  readyAd: {
    title: 'Criar o seu anúncio a partir de uma referência',
    view: 'anuncios',
    what: 'Escolha um anúncio da vitrine e o Ploa cria um anúncio seu com a mesma lógica, usando a sua oferta, e entrega a arte pronta para baixar.',
    steps: [
      'Antes, preencha o bloco "Sobre o seu negócio" (o que você vende, para quem e o que não pode ser prometido). A IA precisa estar conectada.',
      'Clique em um anúncio e depois em "Criar meu anúncio a partir desta referência". Leva cerca de 1 minuto.',
      'Em "Seu anúncio pronto", digite o nome da sua marca, escolha as cores e, se quiser, use uma foto sua em cada arte.',
      'Clique em "Baixar" para gerar o arquivo (imagem, carrossel ou vídeo) e em "Copiar legenda" para levar o texto para o Gerenciador de Anúncios.',
      'O roteiro, os ganchos e a análise da referência ficam no bloco "Como o anúncio foi montado".',
    ],
  },
  modeledPage: {
    title: 'Página modelada para a sua oferta',
    view: 'anuncios',
    what: 'No mesmo anúncio, o Ploa pode montar uma página de oferta inspirada no site da referência, com a sua oferta, e publicar num link seu.',
    steps: [
      'Dentro do anúncio, use o bloco do site para montar a página.',
      'Para publicar, conecte uma conta gratuita sua da Cloudflare (o tutorial aparece na hora). Os links ficam na sua conta.',
      'Escolha um nome curto e que combine com a página. Ele vira o final do link.',
    ],
  },
};

const BY_SCREEN = { ai: ['chatbot', 'owner', 'safety', 'rescue'], messages: ['single'], anuncios: ['showcase', 'readyAd', 'modeledPage'] };

function Topic({ id, heading = true }) {
  const t = TOPICS[id];
  return <article style={{ display: 'grid', gap: 6 }}>
    {heading ? <h3 style={{ margin: 0, fontSize: '.98rem' }}>{t.title}</h3> : null}
    <p className="ploa-note" style={{ margin: 0 }}>{t.what}</p>
    <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
  </article>;
}

// "Como usar esta tela": recolhido, no topo da tela.
export function ScreenHelp({ screen }) {
  const ids = BY_SCREEN[screen] || [];
  const company = useCompanyAccount();
  const key = 'ploa-tutorial-visto-' + screen + '-' + HELP_VERSION;
  // Já visto antes de abrir esta tela: some. Aberto agora: continua aqui até sair da tela.
  const [seenBefore] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  const [hidden, setHidden] = useState(false);
  if (!ids.length || !company || seenBefore || hidden) return null;
  const markSeen = () => { try { localStorage.setItem(key, '1'); } catch {} };
  return <details className="panel next-details" onToggle={(e) => { if (e.currentTarget.open) markSeen(); }}>
    <summary>Como usar esta tela (tutorial)</summary>
    <div className="next-details-content">
      <div style={{ display: 'grid', gap: 18 }}>{ids.map((id) => <Topic key={id} id={id} />)}</div>
      <div className="ploa-actions"><Button primary onClick={() => { markSeen(); setHidden(true); }}>Entendi, esconder tutorial</Button></div>
    </div>
  </details>;
}

// "Novidades desta versão": no Dashboard, uma vez por versão.
export function WhatsNew() {
  const key = 'ploa-novidades-' + HELP_VERSION;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  const [open, setOpen] = useState(null);
  const company = useCompanyAccount();
  if (hidden || !company) return null;
  const close = () => { try { localStorage.setItem(key, '1'); } catch {} setHidden(true); };
  return <section className="panel ploa-section" aria-labelledby="ploa-novidades">
    <div className="panel-heading"><div><h3 id="ploa-novidades">Novidades da versão {HELP_VERSION}</h3><p>O que chegou no Ploa e como usar. Cada tela também tem o tutorial em "Como usar esta tela".</p></div></div>
    <div style={{ display: 'grid', gap: 10 }}>
      {Object.entries(TOPICS).map(([id, t]) => <div key={id} style={{ borderTop: '1px solid rgba(127,127,127,.25)', paddingTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong>{t.title}</strong>
          <span style={{ display: 'flex', gap: 8 }}>
            <Button onClick={() => setOpen(open === id ? null : id)}>{open === id ? 'Fechar passo a passo' : 'Ver passo a passo'}</Button>
            <a className="button button-secondary" href={pageLink(t.view)}>Abrir a tela</a>
          </span>
        </div>
        {open === id ? <div style={{ marginTop: 10 }}><Topic id={id} heading={false} /></div> : <p className="ploa-note" style={{ margin: '4px 0 0' }}>{t.what}</p>}
      </div>)}
    </div>
    <div className="ploa-actions"><Button primary onClick={close}>Entendi, esconder novidades</Button></div>
  </section>;
}
