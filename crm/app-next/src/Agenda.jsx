import React,{useMemo,useState} from 'react';
import {Field,Button} from './forms.jsx';
import {useCommand} from './operation-api.js';
import {OperationNotice} from './OperationNotice.jsx';
import {agendaItems} from './agenda-model.js';
import {pageLink} from './navigation.js';
import {dateLabel,integer} from './model.js';
function Schedule({lead,run,busy}){
 const [date,setDate]=useState(lead.proximo_contato),[time,setTime]=useState(lead.retorno_hora||'');
 return <details className="next-details"><summary>Reagendar retorno</summary><form className="next-details-content" onSubmit={async event=>{event.preventDefault();await run('/api/leads/'+encodeURIComponent(lead.id),'PATCH',{proximo_contato:date,retorno_hora:time},'Retorno reagendado.');}}><div className="next-operation-grid"><Field label="Data do retorno" type="date" required value={date} onChange={setDate}/><Field label="Horário do retorno" type="time" value={time} onChange={setTime}/></div><div className="ploa-actions"><Button type="submit" disabled={busy}>Salvar retorno</Button></div></form></details>;
}
export function Agenda({data,refresh}){
 const {run,busy,notice}=useCommand(refresh),[group,setGroup]=useState('all'),[search,setSearch]=useState(''),[limit,setLimit]=useState(100);
 const items=useMemo(()=>agendaItems(data.dashboard.leads||[]),[data.dashboard.leads]);
 const filtered=items.filter(lead=>(group==='all'||lead.agenda_group===group)&&(`${lead.nome} ${lead.proxima_acao||''} ${lead.numero_mascarado||''}`).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
 const visible=filtered.slice(0,limit);
 return <section className="view-panel next-leads next-enter" data-view-panel="agenda">
  <div className="page-intro"><div><p>Acompanhamento comercial</p><h2>Agenda de retornos</h2><span>Somente datas cadastradas. Nenhuma mensagem é enviada pela agenda.</span></div><a className="text-action" href={pageLink('leads')}>Voltar aos leads</a></div>
  <div className="next-queues">{[['overdue','Atrasados'],['today','Hoje'],['future','Próximos']].map(([id,label])=><button key={id} className="lead-queue" aria-pressed={group===id} onClick={()=>{setGroup(group===id?'all':id);setLimit(100);}}><span>{label}</span><strong>{integer(items.filter(lead=>lead.agenda_group===id).length)}</strong><small>Retornos cadastrados</small></button>)}</div>
  <section className="panel next-lead-filters"><h3>Consultar agenda</h3><div className="next-filter-grid"><Field label="Buscar retorno" type="search" value={search} onChange={value=>{setSearch(value);setLimit(100);}} placeholder="Empresa ou próxima ação"/><Field label="Período dos retornos" value={group} onChange={value=>{setGroup(value);setLimit(100);}} options={[["all","Todos os agendados"],["overdue","Atrasados"],["today","Hoje"],["future","Próximos"],["review","Conferir fuso horário"]]}/></div><p className="ploa-note">{integer(filtered.length)} retornos neste filtro. O horário respeita o fuso cadastrado no contato.</p></section>
  <OperationNotice notice={notice}/>
  <section className="panel next-details"><div className="next-details-content">{visible.length?visible.map(lead=><article className="next-ledger" key={lead.id}><strong>{lead.nome}</strong><p>{lead.proxima_acao||'Conferir a conversa antes do retorno.'}</p><small>{dateLabel(lead.proximo_contato)}{lead.retorno_hora?' · '+lead.retorno_hora:' · Sem horário definido'} · {lead.fuso||'America/Sao_Paulo'}</small><div className="ploa-actions"><a className="button button-secondary" href={pageLink('leads')+'?contact='+encodeURIComponent(lead.id)}>Abrir conversa</a><Button disabled={busy} onClick={()=>run('/api/leads/'+encodeURIComponent(lead.id),'PATCH',{proximo_contato:'',retorno_hora:'',nota:'Retorno de '+lead.proximo_contato+' concluído manualmente pela agenda.'},'Retorno concluído.')}>Concluir retorno</Button></div><Schedule key={lead.proximo_contato+' '+lead.retorno_hora} lead={lead} run={run} busy={busy}/></article>):<p className="ploa-note">Nenhum retorno cadastrado neste filtro. Agende pela ficha do contato; sugestões da IA não criam compromissos automaticamente.</p>}{visible.length<filtered.length?<div className="ploa-actions"><Button onClick={()=>setLimit(value=>value+100)}>Carregar mais retornos</Button></div>:null}</div></section>
 </section>;
}
