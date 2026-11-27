export function agendaItems(leads,now=Date.now()){
 const zones=new Map();
 return leads.filter(lead=>!lead.isTest&&!lead.vinculo_pendente&&!['ganho','perdido','nao_contatar'].includes(lead.status)
  &&/^\d{4}-\d{2}-\d{2}$/.test(lead.proximo_contato||'')&&Number.isFinite(Date.parse(lead.proximo_contato))&&new Date(lead.proximo_contato).toISOString().slice(0,10)===lead.proximo_contato)
 .map(lead=>{
  const zone=lead.fuso||'America/Sao_Paulo';let clock=zones.get(zone);
  if(!clock){try{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));const part=type=>parts.find(p=>p.type===type).value;clock={day:[part('year'),part('month'),part('day')].join('-'),time:part('hour')+':'+part('minute')};}catch{clock={day:null,time:null};}zones.set(zone,clock);}
  const late=clock.day&&(lead.proximo_contato<clock.day||(lead.proximo_contato===clock.day&&lead.retorno_hora&&lead.retorno_hora<clock.time));
  return{...lead,agenda_group:!clock.day?'review':late?'overdue':lead.proximo_contato===clock.day?'today':'future'};
 }).sort((a,b)=>(a.proximo_contato+' '+(a.retorno_hora||'23:59')).localeCompare(b.proximo_contato+' '+(b.retorno_hora||'23:59'))||a.id.localeCompare(b.id));
}
