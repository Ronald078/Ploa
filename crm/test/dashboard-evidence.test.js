'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {temporaryRoot}=require('./fixture-helpers');
const {createCrmStore}=require('../lib/store');
const {classifyLeadResponse}=require('../lib/lead-classifier');
const {commercialEvidence,reconcileRecords}=require('../lib/commercial-evidence');
const {responseMetric,linkageMetric,financialWindows}=require('../lib/metrics');
const {analyzeCopies}=require('../lib/sales-analysis');
const {addPayment}=require('../lib/commercial-records');
const contact='5511999999999',at='2026-10-20T10:00:00.000Z',later='2026-10-21T10:00:00.000Z',now=Date.parse('2026-10-25T12:00:00Z');
const receipt={messageId:'out-1',ack:1};
function fixture(t,{leads={},responses=[],events=[],workspace={},metadata={},mappings={}}={}){
 const root=temporaryRoot(t);
 for(const [file,value]of Object.entries({'leads.json':leads,'respostas_recebidas.json':responses,'ploa_workspace.json':workspace,'crm_dados.json':{versao:1,leads:metadata},'mapeamento_contatos.json':mappings}))fs.writeFileSync(path.join(root,file),JSON.stringify(value));
 fs.writeFileSync(path.join(root,'ploa_conversas.jsonl'),events.map(e=>JSON.stringify(e)).join('\n'));
 return{root,store:createCrmStore(root)};
}
const raw={numero:contact,status:'frio',respostas_recebidas:1,mensagens_enviadas:1,primeiro_contato:at};
const outgoing={contact,direction:'note',kind:'copy',copyId:'one',actor:'script',at,confirmation:receipt,messageId:'out-1'};

test('negações, hipóteses e citações não comprovam proposta ou negociação nos idiomas atendidos',()=>{
 for(const texto of ['Não recebi a proposta.','Não quero parcelar.','Ainda não recebemos o orçamento.','No recibí la propuesta.','We do not offer a payment plan.','If we accept the proposal, can you give a discount?','Ele disse "recebi a proposta".']){
  const result=classifyLeadResponse({responses:[{texto,data:later}]});
  assert.equal(result.status,'respondeu',texto);assert.equal(result.needsReview,true,texto);
 }
 assert.equal(classifyLeadResponse({responses:[{texto:'Tenho interesse, não tenho site.',data:later}]}).status,'qualificado');
});

test('contadores antigos e texto sem origem não viram resposta humana nem abordagem comprovada',async t=>{
 const {store,root}=fixture(t,{leads:{[contact]:raw},responses:[{numero:contact,texto:'Tenho interesse.',data:later}]});
 const before=fs.readFileSync(path.join(root,'leads.json'),'utf8'),d=await store.getDashboard();
 assert.equal(d.resumo.respostas_humanas,0);assert.equal(d.resumo.respostas_nao_verificadas,1);
 assert.equal(d.leads[0].status,'respondeu');assert.equal(d.leads[0].classificacao_revisao,true);
 assert.equal(d.response_metric.value,null);assert.equal(d.funnel_steps[0].count,0);
 assert.equal(fs.readFileSync(path.join(root,'leads.json'),'utf8'),before);
});

test('bot reconhecido na entrada não depende de uma resposta automática enviada com sucesso',async t=>{
 const event={contact,direction:'in',actor:'bot',messageId:'in-1',text:'Tenho interesse.',at:later};
 const {store}=fixture(t,{leads:{[contact]:raw},responses:[{numero:contact,mensagemId:'in-1',texto:event.text,data:later}],events:[outgoing,event]});
 const d=await store.getDashboard();assert.equal(d.leads[0].status,'automatico');assert.equal(d.resumo.respostas_humanas,0);
 assert.equal(d.response_metric.value,0);assert.equal(d.resumo.respostas_automaticas,1);
});

test('funil guarda passagem comprovada mesmo após recusa e não inventa etapas faltantes',async t=>{
 const metadata={[contact]:{status:'perdido',classificacao_modo:'manual',status_definido_em:'2026-10-24T10:00:00Z'}};
 const record={proposals:[{id:'p1',status:'declined',sentAt:later,amount:200,currency:'BRL'}],payments:[]};
 const {store}=fixture(t,{leads:{[contact]:raw},events:[outgoing],workspace:{records:{[contact]:record}},metadata});
 const d=await store.getDashboard();assert.deepEqual(d.funnel_steps.map(s=>s.count),[1,1,0,0]);assert.equal(d.leads[0].status,'perdido');
 const evidence=commercialEvidence({record:{payments:[{id:'cash',confirmed:true,amount:100,currency:'EUR',at:later}]},now});
 assert.equal(evidence.stages.vendas,false);assert.equal(evidence.incomplete,true);
});

test('proposta inferida pelo texto precisa de registro real e recusa nova supera interesse legado',async t=>{
 for(const [text,status,legacy]of [['Recebi a proposta.','respondeu','frio'],['Não tenho interesse.','perdido','quente'],['Mensagem automática. Digite 1 para vendas e 2 para suporte.','automatico','quente']]){
  const {store}=fixture(t,{leads:{[contact]:{...raw,status:legacy}},events:[{contact,direction:'in',actor:'contact',text,messageId:'in',at:later}]});
  assert.equal((await store.getDashboard()).leads[0].status,status,text);
 }
});

test('resposta humana exige origem, data posterior ao envio e base compatível',()=>{
 const evidence=commercialEvidence({history:[outgoing],now});
 const leads=[{id:'a',respostas_recebidas:1,resposta_tipo:'human',respostas_humanas_em:[later],evidencias_comerciais:evidence},
  {id:'b',resposta_tipo:'automatic',evidencias_comerciais:evidence},
  {id:'c',resposta_tipo:'human',respostas_humanas_em:['2026-10-19'],evidencias_comerciais:evidence},
  {id:'d',resposta_tipo:'unknown',respostas_recebidas:1},
  {id:'test',isTest:true,respostas_humanas_em:[later],evidencias_comerciais:evidence},
  {id:'lid',vinculo_pendente:true}];
 const metric=responseMetric(leads,now);assert.equal(metric.numerator,1);assert.equal(metric.denominator,3);assert.equal(metric.value,33.3);
 assert.equal(linkageMetric(leads).value,80);
 assert.equal(responseMetric([],now).value,null);
});

test('aliases de LID não duplicam pagamentos e preservam proposta e aceite',async t=>{
 const lid='900000000000@lid',p={id:'p1',status:'accepted',sentAt:later,acceptedAt:'2026-10-22T10:00:00Z',acceptedBy:'explicit-contact-message',amount:200,currency:'EUR'};
 const cash={id:'cash',confirmed:true,amount:100,currency:'EUR',at:'2026-10-23T10:00:00Z'};
 const {store}=fixture(t,{leads:{[contact]:raw},events:[outgoing],workspace:{records:{[lid]:{proposals:[p],payments:[cash]},[contact]:{payments:[cash]}}},mappings:{[lid]:{numero:contact}}});
 const d=await store.getDashboard();assert.deepEqual(d.funnel_steps.map(s=>s.count),[1,1,1,1]);
 assert.equal(d.financeiro_moedas.find(r=>r.currency==='EUR').received,100);
 assert.equal(d.funnel_finance.find(r=>r.currency==='EUR').sales,1);
 assert.equal(d.financeiro_moedas.find(r=>r.currency==='BRL').sales,0);
 assert.equal(d.leads[0].propostas.length,1);
});

test('histórico manual preserva proposta após mudar de etapa sem criar confirmações automáticas fictícias',async t=>{
 const {store}=fixture(t,{leads:{[contact]:raw},events:[outgoing]});
 await store.updateLead(contact,{status:'proposta',classificacao_modo:'manual'});
 await store.updateLead(contact,{status:'perdido',classificacao_modo:'manual'});
 const d=await store.getDashboard();assert.equal(d.funnel_steps[1].count,1);
 const record=reconcileRecords({a:{payments:[{id:'x',confirmed:false,at}],proposals:[]},b:{payments:[{id:'x',confirmed:false,at}],proposals:[]}},()=>contact);
 assert.equal(record[contact].payments.length,1);
});

test('evento inválido gera medição incompleta; testes explícitos e ACK ausente não inflacionam funil',async t=>{
 const {store,root}=fixture(t,{leads:{[contact]:raw},events:[{...outgoing,confirmation:undefined},{...outgoing,isTest:true}]});
 fs.appendFileSync(path.join(root,'ploa_conversas.jsonl'),'\n{invalid\n');
 const d=await store.getDashboard();assert.equal(d.data_quality.invalid_event_lines,1);assert.equal(d.funnel_steps[0].count,0);
});

test('atribuição de copy exige ACK e não atribui resposta automática como humana',()=>{
 const bot={contact,direction:'in',actor:'contact',text:'Automated reply. Select 1 for sales and 2 for support.',at:later};
 assert.equal(analyzeCopies([{...outgoing,confirmation:undefined},bot],{}, {now}).cohort.sent,0);
 const result=analyzeCopies([outgoing,bot],{}, {now});assert.equal(result.cohort.sent,1);assert.equal(result.cohort.humanResponses,0);
});

test('indicadores financeiros não somam registros órfãos, testes, moedas diferentes ou pagamentos futuros',()=>{
 const records={a:{payments:[{id:'one',amount:100,currency:'BRL',confirmed:true,at:later},{id:'two',amount:40,currency:'EUR',confirmed:true,at:later},{id:'future',amount:300,currency:'BRL',confirmed:true,at:'2027-01-01'}]},orphan:{payments:[{amount:900,currency:'BRL',confirmed:true,at:later}]}};
 const result=financialWindows(records,[{id:'a',moeda:'BRL'}],now)[0].currencies;
 assert.equal(result.BRL.received,100);assert.equal(result.EUR.received,40);assert.equal(result.BRL.customersWithPayment,1);
});

test('notícias antigas e timestamps de pagamentos não confirmados não viram novos clientes',async()=>{
 const {attentionNews}=await import('../app-next/src/model.js');
 const data={dashboard:{resumo:{},leads:[{status:'ganho',atualizado_em:later,pagamentos:[{at:later,confirmed:false}]}]},operations:{messages:{},search:{newLeads:100,updatedAt:'2026-10-01'}}};
 assert.equal(attentionNews(data,now).length,0);
 data.operations.search.updatedAt=later;assert.equal(attentionNews(data,now)[0].tone,'discovery');
});

test('pagamento em outra moeda e aceite de outra proposta não comprovam a última passagem',()=>{
 const proposal={id:'p1',status:'accepted',currency:'BRL',sentAt:later,acceptedAt:'2026-10-22T10:00:00Z',amount:100};
 const payment={id:'cash',confirmed:true,amount:100,currency:'EUR',at:'2026-10-23T10:00:00Z'};
 const evidence=commercialEvidence({history:[outgoing],record:{proposals:[proposal],payments:[payment]},now});
 assert.equal(evidence.stages.conversao_cliente,true);assert.equal(evidence.stages.vendas,false);assert.equal(evidence.incomplete,true);
 const wrongChain=commercialEvidence({history:[outgoing],record:{proposals:[{...proposal,sentAt:'2026-10-19'}, {id:'p2',sentAt:later,currency:'BRL'}]},now});
 assert.equal(wrongChain.stages.apresentacao_proposta,true);assert.equal(wrongChain.stages.conversao_cliente,false);
});

test('pagamento novo vincula proposta aceita compatível e repetição conserva vínculo original',()=>{
 const record={payments:[],proposals:[{id:'p1',status:'accepted',currency:'BRL',sentAt:at,acceptedAt:later}]};
 const body={confirmed:true,currency:'BRL',amount:100,requestId:'one'};
 const result=addPayment(record,body,'2026-10-23T10:00:00Z');assert.equal(result.value.proposalId,'p1');assert.equal(result.value.confirmedBy,'manual');
 record.proposals[0].status='replaced';record.proposals.push({...record.proposals[0],id:'p2',status:'accepted'});
 assert.equal(addPayment(record,body,'2026-10-24T10:00:00Z').value.proposalId,'p1');
 assert.throws(()=>addPayment(record,{...body,requestId:'two',currency:'EUR',proposalId:'p2'}),/mesma moeda/);
});

test('financeiro de relatórios e dashboard usa os mesmos contratos por moeda',async t=>{
 const proposal={id:'p1',status:'accepted',currency:'EUR',amount:200,sentAt:at,acceptedAt:later};
 const {store}=fixture(t,{leads:{[contact]:raw},workspace:{records:{[contact]:{proposals:[proposal],payments:[]}}}});
 const d=await store.getDashboard(),record={proposals:d.leads[0].propostas,payments:d.leads[0].pagamentos};
 const report=financialWindows({[contact]:record},d.leads,now)[0].currencies.EUR;
 assert.equal(report.contractedHistory,200);assert.equal(report.outstandingNow,200);
 assert.equal(d.financeiro_moedas.find(row=>row.currency==='EUR').contracted,report.contractedHistory);
});

test('classificação manual depois do vínculo preserva metadados legados no arquivo',async t=>{
 const lid='900000000000@lid';
 const metadata={[lid]:{status:'respondeu',notas:[{texto:'Nota fictícia preservada',criado_em:at}],atualizado_em:at}};
 const {store,root}=fixture(t,{leads:{[contact]:raw},metadata,mappings:{[lid]:{numero:contact}}});
 await store.updateLead(contact,{status:'qualificado',classificacao_modo:'manual'});
 const data=JSON.parse(fs.readFileSync(path.join(root,'crm_dados.json')));
 assert.deepEqual(data.leads[lid],metadata[lid]);assert.equal(data.leads[contact].notas[0].texto,'Nota fictícia preservada');
});

test('contato explicitamente configurado para teste fica consultável e fora dos indicadores comerciais',async t=>{
 const {store,root}=fixture(t,{leads:{[contact]:raw},events:[outgoing,{contact,direction:'in',actor:'contact',at:later,text:'Tenho interesse.',messageId:'in-1'}]});
 fs.mkdirSync(path.join(root,'crm'));fs.writeFileSync(path.join(root,'crm','ai-test-contact.json'),JSON.stringify({contact,name:'Contato fictício de teste'}));
 const d=await store.getDashboard();assert.equal(d.leads.length,1);assert.equal(d.leads[0].isTest,true);assert.equal(d.resumo.total,0);
 assert.equal(d.resumo.acao_ronald,0);assert.equal(d.data_quality.excluded_tests,1);assert.equal(d.funnel_steps[0].count,0);
});

test('notícias e atalhos comerciais não usam um contato de teste para descrever a fila real',async()=>{
 const {attentionNews}=await import('../app-next/src/model.js'),{matchesLead}=await import('../app-next/src/lead-model.js');
 const fake={nome:'Simulação fictícia',isTest:true,ultima_resposta:later,fila_atendimento:{actionNow:true},status:'proposta'},real={nome:'Empresa fictícia real',ultima_resposta:at,fila_atendimento:{actionNow:true}};
 const news=attentionNews({dashboard:{resumo:{acao_ronald:1},leads:[fake,real]},operations:{}},now);
 assert.match(news[0].detail,/Empresa fictícia real/);assert.ok(!news[0].detail.includes(fake.nome));
 assert.equal(matchesLead(fake,{attention:'propostas'}),false);assert.equal(matchesLead(fake,{attention:'todos'}),true);
});
