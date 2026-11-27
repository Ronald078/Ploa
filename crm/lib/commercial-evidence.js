'use strict';

const {confirmedPayments,roundMoney}=require('./commercial-records');
const {normalizeText}=require('./lead-classifier');
const stamp=value=>Number.isFinite(Date.parse(value))?Date.parse(value):0;
const operational=item=>item?.isTest!==true&&!['test','simulation','fixture'].includes(item?.origin);
const validAt=(value,now=Date.now())=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)
 &&!Number.isNaN(Date.parse(value.slice(0,10)))&&new Date(value.slice(0,10)).toISOString().slice(0,10)===value.slice(0,10)&&stamp(value)>0&&stamp(value)<=now;
const confirmedSend=item=>Boolean(item?.messageId)&&Number.isInteger(item.ack)&&item.ack>=1&&item.ack<=4;

function automaticText(value){
 const text=normalizeText(value);
 return /^(?:mensagem automatica|resposta automatica|atendimento automatico|automated (?:message|reply|response)|automatic reply|mensaje automatico|respuesta automatica)\b/.test(text)
  || /\b(?:sou (?:um |uma )?(?:robo|assistente virtual)|i am (?:a |your )?virtual assistant|soy (?:un |una |tu )?asistente virtual)\b/.test(text)&&!/\b(?:nao sou|i am not|no soy)\b/.test(text)
  || /\b(?:digite|selecione|escolha|press|select|choose|escriba|seleccione|elige)\b.{0,70}\b1\b.{0,100}\b2\b/.test(text);
}

// Keep alias reconciliation in memory. Never migrate the operational files here.
function reconcileRecords(records,canonical){
 const result={};
 for(const [key,record]of Object.entries(records||{})){
  const id=canonical(key),previous=result[id]||{};
  const newer=stamp(record.updatedAt)>=stamp(previous.updatedAt)?record:previous;
  result[id]={...previous,...newer};
  for(const field of ['proposals','payments']){
   const rows=new Map();
   for(const item of [...(previous[field]||[]),...(record[field]||[])]){
    const key=item.id||item.requestId||JSON.stringify(item),old=rows.get(key);
    if(!old||stamp(item.updatedAt||item.at)>=stamp(old.updatedAt||old.at))rows.set(key,item);
   }
   result[id][field]=[...rows.values()];
  }
 }
 return result;
}

function commercialEvidence({history=[],record={},metadata={},now=Date.now()}={}){
 const point=(stage,at,source,id)=>({stage,at,source,id:id||null});
 const events=history.filter(operational),timeline=[];
 for(const event of events)if(validAt(event.at,now)&&['out','note'].includes(event.direction)&&confirmedSend(event.confirmation)){
  timeline.push(point('primeiro_contato',event.at,'whatsapp_ack',event.confirmation.messageId));
 }
 for(const proposal of (record.proposals||[]).filter(operational)){
  if(validAt(proposal.sentAt,now))timeline.push({...point('apresentacao_proposta',proposal.sentAt,'proposal_sent',proposal.id),currency:proposal.currency});
  if(validAt(proposal.acceptedAt,now)&&validAt(proposal.sentAt,now)&&stamp(proposal.acceptedAt)>=stamp(proposal.sentAt)){
   timeline.push({...point('conversao_cliente',proposal.acceptedAt,proposal.acceptedBy||'manual_proposal_acceptance',proposal.id),currency:proposal.currency});
  }
 }
 const manual=[...(metadata.status_history||[])];
 if(metadata.status&&validAt(metadata.status_definido_em,now))manual.push({status:metadata.status,at:metadata.status_definido_em,source:metadata.status_source||'manual',currency:metadata.moeda,id:metadata.status_reference_id||null});
 for(const item of manual)if(item.source==='manual'&&validAt(item.at,now)){
  if(['proposta','negociacao'].includes(item.status))timeline.push({...point('apresentacao_proposta',item.at,'manual',item.id),currency:item.currency||metadata.moeda});
  if(item.status==='ganho')timeline.push({...point('conversao_cliente',item.at,'manual',item.id),currency:item.currency||metadata.moeda});
 }
 for(const payment of confirmedPayments(record).filter(operational))if(validAt(payment.at,now))timeline.push({...point('vendas',payment.at,'confirmed_payment',payment.id),amount:payment.amount,currency:payment.currency,proposalId:payment.proposalId||null});
 timeline.sort((a,b)=>stamp(a.at)-stamp(b.at));
 const first=timeline.find(e=>e.stage==='primeiro_contato');
 const presented=timeline.filter(e=>e.stage==='apresentacao_proposta'&&first&&stamp(e.at)>=stamp(first.at));
 const proposal=presented[0];
 const acceptances=timeline.filter(e=>e.stage==='conversao_cliente'&&presented.some(p=>stamp(e.at)>=stamp(p.at)&&p.currency===e.currency&&(e.id?p.id===e.id:e.source==='manual')));
 const accepted=acceptances[0];
 const paid=timeline.filter(e=>{
  if(e.stage!=='vendas')return false;
  const candidates=acceptances.filter(a=>a.currency===e.currency&&stamp(e.at)>=stamp(a.at)&&(!e.proposalId||a.id===e.proposalId));
  // Repeated status snapshots do not create another accepted deal.
  const deals=new Set(candidates.map(a=>a.id||'manual'));
  return candidates.length>0&&(Boolean(e.proposalId)||deals.size===1);
 });
 return{version:1,timeline,firstContact:first||null,proposal:proposal||null,accepted:accepted||null,payments:paid,
  stages:{primeiro_contato:Boolean(first),apresentacao_proposta:Boolean(proposal),conversao_cliente:Boolean(accepted),vendas:paid.length>0},
  incomplete:timeline.some(e=>e.stage!=='primeiro_contato')&&(!first||!proposal||timeline.some(e=>e.stage==='vendas'&&!paid.includes(e)))};
}

function funnelFinance(leads,currency){
 const customers=leads.filter(lead=>lead.evidencias_comerciais?.payments.some(p=>p.currency===currency));
 const received=roundMoney(customers.reduce((sum,lead)=>sum+lead.evidencias_comerciais.payments.filter(p=>p.currency===currency).reduce((n,p)=>n+p.amount,0),0));
 return{currency,sales:customers.length,received,average:customers.length?roundMoney(received/customers.length):0};
}

function financialTotals(record,currency,now=Date.now()){
 if(!operational(record))return{received:0,contracted:0,receivable:0};
 const payments=confirmedPayments(record).filter(p=>operational(p)&&p.currency===currency&&validAt(p.at,now));
 const proposals=(record.proposals||[]).filter(p=>operational(p)&&p.status==='accepted'&&p.currency===currency&&validAt(p.sentAt,now)&&validAt(p.acceptedAt,now)&&stamp(p.acceptedAt)>=stamp(p.sentAt)&&Number.isFinite(Number(p.amount))&&Number(p.amount)>0);
 const received=roundMoney(payments.reduce((sum,p)=>sum+p.amount,0)),contracted=roundMoney(proposals.reduce((sum,p)=>sum+Number(p.amount),0));
 return{received,contracted,receivable:Math.max(0,roundMoney(contracted-received))};
}

module.exports={stamp,operational,validAt,confirmedSend,automaticText,reconcileRecords,commercialEvidence,funnelFinance,financialTotals};
