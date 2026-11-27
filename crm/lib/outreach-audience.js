'use strict';
const fs = require('node:fs'), path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { MARKETS, outreachScope, selectContacts, resumeIndex, countryOf, textKey } = require('./outreach-scope');
const progressFiles = ['', ...Object.keys(MARKETS)].map(country => outreachScope(country).progressFile);
const INPUT_FILES = ['contatos.xlsx', 'numeros_enviados.json', 'bloqueados.json', 'envios_pendentes.json', 'copys_internacionais.json', ...progressFiles];
function readJson(root, file, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}
async function readContacts(root) {
  const { extrairNumerosDaCelula, limparNumero, FIRST_PHONE_ONLY } = require('./contact-phone');
  const file = path.join(root, 'contatos.xlsx');
  if (!fs.existsSync(file)) return [];
  const rows = await require('./contact-sheet-rows').readContactRows(file);
  const seen = new Set(), contacts = [], ddis = { Brasil: '55', Portugal: '351', 'Estados Unidos': '1', Espanha: '34' };
  const { SSF } = require('xlsx'); // Format numeric cells like the existing sender; no workbook allocation.
  for (const [rawPhone, country, countryDdi, category, numberFormat,city] of rows) {
    const phoneCell = numberFormat == null ? rawPhone : SSF.format(numberFormat, Number(rawPhone));
    const pais = countryOf({ pais:country }), ddi = countryDdi || ddis[pais] || '';
    const phones = extrairNumerosDaCelula(phoneCell || '');
    for (const raw of FIRST_PHONE_ONLY ? phones.slice(0, 1) : phones) {
      const phone = limparNumero(raw, ddi);
      if (!phone.valido || seen.has(phone.numero)) continue;
      seen.add(phone.numero); contacts.push({ numero: phone.numero, pais, categoria: category || '',cidade:city||'' });
    }
  }
  return contacts;
}
function summarizeAudience({ contacts, sent = [], blocked = [], pending = {}, copies = {}, progress = {},scope:requestedScope }) {
  if (!Array.isArray(sent) || !Array.isArray(blocked) || !pending || typeof pending !== 'object' || Array.isArray(pending)) throw Error('Histórico indisponível.');
  const sentSet = new Set(sent), blockedSet = new Set(blocked), library = new Map(Object.entries(copies).map(([country, value]) => [textKey(country), value]));
  const hasCopy = contact => {
    const country = library.get(textKey(countryOf(contact))), category = textKey(contact.categoria);
    const byCategory = Object.entries(country?.porCategoria || {}).find(([key]) => textKey(key) === category)?.[1];
    const options = Array.isArray(byCategory) && byCategory.length ? byCategory : country?.genericas;
    return Array.isArray(options) && options.some(item => typeof item === 'string' && item.trim());
  };
  const scopes=['', ...Object.keys(MARKETS)].map(country=>outreachScope(country));if(requestedScope&&!scopes.some(s=>s.key===requestedScope.key))scopes.push(requestedScope);
  return Object.fromEntries(scopes.map(scope => {
    const selected = selectContacts(contacts, scope), checkpoint = progress[scope.key];
    const index = resumeIndex(selected, checkpoint, scope);
    let available = 0;
    for (let i = index; i < selected.length; i++) {
      const contact = selected[i], number = String(contact.numero || '').replace(/\D/g, '');
      if (number && !sentSet.has(number) && !blockedSet.has(number) && !pending[number] && hasCopy(contact)) available++;
    }
    return [scope.key, { targetCountry: scope.targetCountry,...(scope.targetCategory?{targetCategory:scope.targetCategory}:{}),...(scope.targetCity?{targetCity:scope.targetCity}:{}),key:scope.key,label: scope.label, total: selected.length, processed: index, available,
      updatedAt: checkpoint?.atualizadoEm || null }];
  }));
}
async function calculate(root,scope=outreachScope(),cachedContacts) {
  const progress = Object.fromEntries(['', ...Object.keys(MARKETS)].map(country => { const scope = outreachScope(country); return [scope.key, readJson(root, scope.progressFile, null)]; }));
  progress[scope.key]=readJson(root,scope.progressFile,null);
  const contacts=cachedContacts||await readContacts(root);
  const result=summarizeAudience({ contacts,scope,progress, sent: readJson(root, 'numeros_enviados.json', []),
    blocked: readJson(root, 'bloqueados.json', []), pending: readJson(root, 'envios_pendentes.json', {}), copies: readJson(root, 'copys_internacionais.json', {}) });
  result._options=Object.fromEntries(['',...Object.keys(MARKETS)].map(country=>{
    const rows=selectContacts(contacts,outreachScope(country));
    const options=field=>[...new Map(rows.filter(row=>row[field]).map(row=>[textKey(row[field]),row[field]])).values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    return[country||'all',{categories:options('categoria'),cities:options('cidade')}];
  }));return result;
}
function workerCalculator(root){
 let worker,id=0,idle;const pending=new Map();
 function end(){clearTimeout(idle);const old=worker;worker=null;for(const task of pending.values()){clearTimeout(task.timer);task.reject(Error('Audience unavailable'));}pending.clear();return old?.terminate();}
 function compute(_,scope){
  clearTimeout(idle);
  if(!worker){
   worker=new Worker(__filename,{workerData:{root,persistent:true},resourceLimits:{maxOldGenerationSizeMb:384}});const current=worker;
   worker.on('message',result=>{const task=pending.get(result.id);if(!task)return;pending.delete(result.id);clearTimeout(task.timer);result.ok?task.resolve(result.audiences):task.reject(Error('Audience unavailable'));
    if(!pending.size){current.unref();idle=setTimeout(()=>void end(),60000);idle.unref?.();}});
   worker.once('error',()=>{if(worker===current)void end();});worker.once('exit',()=>{if(worker===current)void end();});
  }
  worker.ref();return new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>void end(),60000);pending.set(key,{resolve,reject,timer});worker.postMessage({id:key,scope});});
 }
 compute.close=end;return compute;
}
function createAudiencePreview(root,{compute}={}){
 const calculateInWorker=compute||workerCalculator(root),cache=new Map(),flights=new Map();
 async function currentSignature(scope){return(await Promise.all([...new Set([...INPUT_FILES,scope.progressFile])].sort().map(async file=>{try{const s=await fs.promises.stat(path.join(root,file),{bigint:true});return file+':'+s.size+':'+s.mtimeNs;}catch(error){if(error.code!=='ENOENT')throw error;return file+':missing';}}))).join('|');}
 async function preview(country,filters={}){
  const scope=outreachScope(country,filters),signature=await currentSignature(scope),key=signature+'|'+(scope.targetCategory||scope.targetCity?scope.key:'basic');
  if(!cache.has(key)){
   if(!flights.has(key))flights.set(key,(async()=>{const result=await calculateInWorker(root,scope);if(await currentSignature(scope)!==signature)throw Object.assign(Error('A base mudou durante a contagem. Atualize a seleção.'),{statusCode:409});cache.set(key,result);while(cache.size>10)cache.delete(cache.keys().next().value);})().finally(()=>flights.delete(key)));
   await flights.get(key);
  }
  const result=cache.get(key);if(!result?.[scope.key])throw Error('Audience unavailable');return{audience:result[scope.key],options:result._options?.[country||'all']||{categories:[],cities:[]}};
 }
 preview.close=()=>calculateInWorker.close?.();return preview;
}
if(!isMainThread&&workerData?.root){
 let contacts,signature,queue=Promise.resolve();
 parentPort.on('message',request=>{queue=queue.then(async()=>{
  try{const file=path.join(workerData.root,'contatos.xlsx');let next='missing';try{const s=await fs.promises.stat(file,{bigint:true});next=s.size+':'+s.mtimeNs;}catch(error){if(error.code!=='ENOENT')throw error;}
   if(!contacts||signature!==next){contacts=await readContacts(workerData.root);signature=next;}
   const audiences=await calculate(workerData.root,request.scope,contacts);parentPort.postMessage({id:request.id,ok:true,audiences});
  }catch{parentPort.postMessage({id:request.id,ok:false});}
 });});
}
module.exports={createAudiencePreview,summarizeAudience,calculate};
