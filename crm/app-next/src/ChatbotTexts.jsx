import React, { useEffect, useState } from 'react';
import { Button, Details, Field } from './forms.jsx';

// Editor dos textos do chatbot (português do Brasil). O significado de cada opção fica fixo:
// muda só o jeito de escrever, então o roteiro continua funcionando igual.
const SECTIONS = [
  ['Primeira resposta', [
    ['hello', 'Mensagem depois que o lead responde', 3],
    ['menuTitle', 'Pergunta da enquete do menu'],
    ['menu', 'Opções do menu', 0, ['Ver demo', 'Saber valores', 'Já tem site', 'Falar com você']],
  ]],
  ['Demo do site', [
    ['demo', 'Mensagem com o link do demo (use {empresa} e {link})', 4],
    ['demoTitle', 'Pergunta depois do demo'],
    ['demoOptions', 'Opções depois do demo', 0, ['Gostou', 'Quer ajustar', 'Agora não']],
    ['noDemo', 'Quando não dá para gerar o demo', 2],
    ['adjust', 'Quando o lead quer ajustar o demo', 2],
    ['later', 'Quando o lead diz "agora não"', 2],
  ]],
  ['Perguntas', [
    ['pricing', 'Antes das perguntas (quando pede valores)', 2],
    ['needTitle', 'Pergunta da necessidade (várias escolhas)'],
    ['needOptions', 'Opções de necessidade', 0, ['Serviços e contato', 'Agendamento', 'Catálogo/vendas', 'Outra coisa']],
    ['other', 'Quando escolhe "Outra coisa"', 2],
    ['whenTitle', 'Pergunta do prazo'],
    ['whenOptions', 'Opções de prazo', 0, ['Urgente', 'Este mês', 'Sem pressa']],
    ['existing', 'Quando já tem site', 2],
  ]],
  ['Final', [
    ['qualified', 'Depois das perguntas (passa a conversa para você)', 2],
    ['handoff', 'Quando o lead escolhe falar com você', 2],
  ]],
];

export function ChatbotTexts({ settings, defaults = {}, run, busy }) {
  const saved = settings.chatbot?.texts?.['pt-BR'] || {};
  const initial = () => Object.fromEntries(Object.keys(defaults).map((key) => [key, saved[key] ?? defaults[key]]));
  const [draft, setDraft] = useState(initial);
  useEffect(() => { setDraft(initial()); }, [JSON.stringify(saved), JSON.stringify(defaults)]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!Object.keys(defaults).length) return null;
  const changed = JSON.stringify(draft) !== JSON.stringify(initial());
  const save = (texts) => run('/api/workspace/settings', 'PUT', { chatbot: { enabled: settings.chatbot?.enabled === true, ownerPhone: settings.chatbot?.ownerPhone || '', texts: { 'pt-BR': texts } } }, 'Textos do chatbot salvos.');
  const setItem = (key, index, value) => setDraft((current) => ({ ...current, [key]: current[key].map((item, i) => (i === index ? value : item)) }));
  return <Details title="Textos do chatbot">
    <p className="ploa-note">Escreva do seu jeito. Cada opção mantém o mesmo papel no roteiro (por exemplo, a 4ª opção do menu sempre passa a conversa para você). Vale para leads em português do Brasil.</p>
    {SECTIONS.map(([title, fields]) => <fieldset key={title} disabled={busy} style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
      <h3 className="next-subheading">{title}</h3>
      {fields.map(([key, label, rows, parts]) => Array.isArray(defaults[key])
        ? <div key={key} style={{ display: 'grid', gap: 8 }}><span className="ploa-note" style={{ margin: 0 }}>{label}</span>
          {draft[key].map((item, i) => <Field key={i} label={`${i + 1}. ${parts?.[i] || ''}`} value={item} maxLength={100} onChange={(value) => setItem(key, i, value)} />)}</div>
        : <Field key={key} label={label} type={rows ? 'textarea' : 'text'} rows={rows || undefined} value={draft[key]} maxLength={key === 'demo' ? 600 : 400} onChange={(value) => setDraft({ ...draft, [key]: value })} />)}
    </fieldset>)}
    <div className="ploa-actions">
      <Button primary disabled={busy || !changed || (draft.demo && !draft.demo.includes('{link}'))} onClick={() => save(draft)}>Salvar textos</Button>
      <Button disabled={busy} onClick={() => { if (window.confirm('Voltar todos os textos do chatbot para o padrão?')) void save({}); }}>Restaurar padrão</Button>
    </div>
    {draft.demo && !draft.demo.includes('{link}') ? <p className="ploa-note" role="alert">A mensagem do demo precisa ter {'{link}'}.</p> : null}
  </Details>;
}
