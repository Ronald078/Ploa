'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createCreativeDb}=require('./creative-db');
const {createMetaSource,libraryUrl}=require('./creative-meta');
const {createMediaService}=require('./creative-media');
const {createCredentialStore}=require('./credential-store');
const {createCreativeWatch}=require('./creative-watch');
const {createCreativePreview}=require('./creative-preview');
const {createCreativeEvidence}=require('./creative-evidence');
const production=require('./creative-production');
const {createCreativeSite}=require('./creative-site');
const {createCreativeRenderer}=require('./creative-render');
function createCreativeMiner({root,workspace,credentials,fetchImpl,mediaOptions,siteReader,now=Date.now,autoStart=true,background=autoStart}){
  const db=createCreativeDb(root,{now}),renderer=createCreativeRenderer({db}),media=createMediaService(db,{...mediaOptions,extraBytes:renderer.usedBytes}),meta=createMetaSource({credentials:credentials||createCredentialStore({directory:path.join(os.homedir(),'AppData','Local','Ploa','minerador')}),fetchImpl});
  let active=null,running=null,closed=false;
  const preview=createCreativePreview({db,media,meta,fetchImpl,now});
  const visualEvidence=createCreativeEvidence({db,media,...mediaOptions,extraBytes:renderer.usedBytes});
  const offerSite=createCreativeSite({db,meta,workspace,reader:siteReader});
  // Entrada por link (Biblioteca, Instagram, site) e por print/vídeo, sem depender da API da Meta.
  const linkImporter=require('./creative-link-import').createLinkImporter({db,media,...(fetchImpl?{fetcher:fetchImpl}:{})});
  const legacy=path.join(root,'crm','anuncios_catalogo.json');
  if(!db.setting('legacyImported')&&fs.existsSync(legacy)){
    try{const raw=JSON.parse(fs.readFileSync(legacy,'utf8').replace(/^\uFEFF/,'')),ads=Array.isArray(raw)?raw:raw.ads||[];
      for(let start=0;start<ads.length;start+=500)db.importMany(ads.slice(start,start+500));db.setting('legacyImported',true);
    }catch{db.close();throw new Error('O catálogo antigo não pôde ser importado. O arquivo original foi preservado.');}
  }
  const content=ad=>[ad.body,...ad.media.flatMap(item=>[item.extracted?.ocr,item.extracted?.transcript])].filter(Boolean).join('\n\n');
  const detail=id=>{const ad=db.detail(id);return ad?{...ad,preview:preview.status(id)||null,rendered:renderer.info(id),materials:renderer.materials.list(id)}:null;};
  function snapshot(filters={}){return{...db.list(filters),watches:watcher.snapshot(),jobs:db.jobs(),tools:media.status(),connection:meta.status(),libraryStatus:parseJson(db.setting('libraryStatus'))||null,settings:{pagesOrigin:(()=>{try{return JSON.parse(fs.readFileSync(path.join(root,'.ploa-local','demos-service.json'),'utf8')).origin||'';}catch{return'';}})(),version:db.setting('version')||'v26.0',adaptationCountry:db.setting('adaptationCountry')||'BR',businessContext:db.setting('businessContext')||(fs.existsSync(path.join(root,'.ploa-account.json'))?'':'Ronald desenvolve sites, lojas virtuais e sistemas para empresas. Não inclua preços ou prazos sem condições informadas.')},coverage:{api:['PT','ES'],unavailable:['BR','US']},libraryUrl:libraryUrl(filters)};}
  async function runNext(){
    if(closed||running)return;const job=db.activeJobs().find(item=>item.status==='queued');if(!job)return;
    const controller=new AbortController();active={id:job.id,controller};
    running=(async()=>{let progress={stage:'Preparando',processed:0,added:0,updated:0};
      const update=value=>{progress={...progress,...value};db.progress(job.id,'running',progress);};
      const payload=db.jobPayload(job.id);try{update({});
        if(job.kind==='web_search'){
          update({stage:'Abrindo a Biblioteca de Anúncios'});
          let result;try{result=await libraryWeb().search({query:payload.query,country:payload.country,limit:payload.limit,advertisers:payload.showcase?2:8});}catch(error){if(error.code==='LAYOUT')pauseLibrary(error);throw error;}
          // Tira marcas gigantes e repetições do mesmo criativo (mesmo anunciante e mesmo texto com ids diferentes).
          {const {bigBrand,creativeKey}=require('./big-brands'),seen=new Set(db.db.prepare('SELECT advertiser,body FROM ads').all().map(creativeKey));
           result={...result,ads:result.ads.filter(ad=>{if(bigBrand(ad))return false;const key=creativeKey(ad);if(seen.has(key))return false;seen.add(key);return true;})};}
          const counts=new Map();
          for(const pageId of [...new Set(result.ads.map(ad=>ad.advertiserPageId).filter(Boolean))].slice(0,payload.showcase?1:6)){
            if(controller.signal.aborted)throw new Error('Pesquisa cancelada.');
            update({stage:'Contando anúncios ativos dos anunciantes'});
            try{const n=await libraryWeb().advertiserCount(pageId,payload.country);alertScaling(scaling(pageId,n));counts.set(pageId,n);}catch(error){if(error.code==='LAYOUT'){pauseLibrary(error);throw error;}if(error.code==='RATE')break;}
          }
          let added=0,updated=0;const at=new Date(now()).toISOString();
          for(const row of result.ads){
            if(counts.has(row.advertiserPageId)&&require('./big-brands').bigBrand({...row,activeAds:counts.get(row.advertiserPageId)}))continue;
            const saved=db.upsert({...row,source:'import',niche:payload.niche,country:payload.country,snapshotUrl:'https://www.facebook.com/ads/archive/render_ad/?id='+row.externalId,activeAds:counts.has(row.advertiserPageId)?counts.get(row.advertiserPageId):undefined,activeAdsAt:counts.has(row.advertiserPageId)?at:undefined});
            saved.added?added++:updated++;
            if(saved.added&&(row.image||row.video))await linkImporter.attach(saved.id,row.image||row.video);
            update({stage:'Salvando anúncios encontrados',processed:added+updated,added,updated});
          }
          try{cleanShowcase();}catch{}
          db.setting('libraryStatus',JSON.stringify({ok:true,at,...(result.viaAi?{viaAi:true,note:'A tela da Biblioteca mudou; a IA leu os anúncios desta busca. As regras de leitura serão atualizadas.'}:{})}));if(result.viaAi)void rulesStore.refresh({force:true}).catch(()=>{});
          update({stage:`Pronto: ${added} novos e ${updated} atualizados (cerca de ${result.total.toLocaleString('pt-BR')} anúncios na Biblioteca para essa pesquisa).`});
        }else if(job.kind==='search'){
          let previewBudget=8;
          const result=await meta.search(payload,{signal:controller.signal,onPage:async(rows,page)=>{
            if(controller.signal.aborted)throw new Error('Pesquisa cancelada.');const saved=db.importMany(rows);update({stage:'Página '+page.page+' recebida',processed:page.received,added:progress.added+saved.added,updated:progress.updated+saved.updated,page:page.page});
            for(const row of rows){if(!previewBudget)break;const ad=db.findExternal(row.externalId);if(!ad||!preview.due(ad))continue;
              previewBudget--;update({stage:'Obtendo prévias disponíveis na fonte'});await preview.collect(ad,{signal:controller.signal});}
          }});
          update({stage:result.hasMore?'Limite desta busca alcançado; podem existir mais anúncios na fonte.':'Pesquisa concluída'});
        }else if(job.kind==='extract'){
          const ad=db.detail(payload.adId);if(!ad)throw new Error('Anúncio não encontrado.');const item=ad.media.find(row=>row.id===payload.mediaId);if(!item)throw new Error('Anexe a mídia antes de extrair.');
          update({stage:'Lendo texto'+(payload.transcribe?' e transcrevendo áudio':''),total:1});
          const result=await media.extract(item.id,{country:ad.country,signal:controller.signal,transcribe:payload.transcribe?(bytes,signal)=>workspace.transcribeCreative(bytes,signal):null});
          update({stage:result.notes.length?result.notes.join(' '):'Texto extraído',processed:1});
        }else if(['site_discover','site_analyze','site_model'].includes(job.kind)){
          const context={signal:controller.signal,onProgress:update,country:payload.targetCountry,businessContext:db.setting('businessContext')||snapshot().settings.businessContext};
          if(job.kind==='site_discover'){const url=await offerSite.discover(payload.adId,context);update({stage:'Site da oferta identificado',processed:1,total:1});}
          else if(job.kind==='site_analyze'){await offerSite.analyze(payload.adId,context);update({stage:'Análise da página concluída',processed:1,total:1});}
          else{await offerSite.model(payload.adId,payload.siteConfig,context);update({stage:'Nova versão do site pronta para revisar',processed:1,total:1});}
        }else if(job.kind==='model'){
          let ad=db.detail(payload.adId);if(!ad)throw new Error('Anúncio não encontrado.');
          if(!ad.media.length&&ad.snapshotUrl){update({stage:'Consultando a mídia disponível na fonte'});await preview.collect(ad,{signal:controller.signal});ad=db.detail(ad.id);}
          const config=production.options(payload),businessContext=db.setting('businessContext')||snapshot().settings.businessContext;
          const fingerprint=ad=>JSON.stringify([ad.body,ad.title,ad.country,ad.media.map(row=>row.id)]),before=fingerprint(ad);
          const evidence=[],images=[],coverage={visualSamples:0,sourceMediaCount:ad.media.length,transcribedSeconds:0,notes:[]};
          if(ad.body)evidence.push({id:'T1',type:'text',detail:ad.body.slice(0,4000)});
          if(ad.site?.source&&ad.site.sourceUrl===ad.offerUrl)evidence.push({id:'T2',type:'text',detail:'Trecho da página de destino: '+ad.site.source.text.slice(0,1200)});
          const primary=ad.media.find(row=>row.mime.startsWith('video/'))||ad.media[0];
          if(config.includeMedia&&primary){
            update({stage:'Preparando imagens para analisar a referência'});
            const prepared=await visualEvidence.prepare(primary.id,{signal:controller.signal,onProgress:update,transcribe:config.transcribe?(bytes,signal)=>workspace.transcribeCreative(bytes,signal):null});
            images.push(prepared.image);coverage.visualSamples=prepared.state.samples.length;coverage.boardUrl=prepared.state.board.url;coverage.samples=prepared.state.samples;coverage.sourceDuration=prepared.state.duration;
            coverage.notes.push(primary.mime.startsWith('video/')?'O vídeo foi analisado por amostras em seis momentos; cortes entre as amostras podem não aparecer.':'Foi analisada a imagem disponível, preparada em resolução reduzida.');
            for(const row of prepared.state.samples)evidence.push({id:row.id,type:'visual',detail:'Quadro '+row.position+' da imagem V1 (ordem: esquerda para direita, linha a linha), em '+row.seconds+' segundos.'});
            if(config.transcribe&&prepared.state.transcript){evidence.push({id:'A1',type:'voice',detail:prepared.state.transcript.slice(0,4000)});coverage.transcribedSeconds=prepared.state.audioSeconds||0;}
            if(config.transcribe&&prepared.state.audioNote)coverage.notes.push(prepared.state.audioNote);
            if(primary.mime.startsWith('video/')&&!config.transcribe)coverage.notes.push('Análise da fala desativada nesta modelagem.');
            if(ad.media.length>1)coverage.notes.push('Foi priorizado um vídeo ou a primeira imagem; os outros anexos não foram interpretados.');
          }else coverage.notes.push(config.includeMedia?'A fonte não liberou mídia: a análise da referência usa o texto.':'O envio de imagem e voz foi desativado nesta modelagem.');
          coverage.summary=images.length?(coverage.transcribedSeconds?'Referência analisada com amostras visuais e transcrição da fala.':'Referência analisada com imagens; áudio não interpretado.'):'Referência analisada apenas pelo texto. As cenas do roteiro são sugestões de criação.';
          if(!ad.body.trim()&&!images.length)throw new Error('Não há texto ou mídia acessível para modelar esta referência.');
          const result=await production.createProduction({call:(input,options)=>workspace.analyzeCreative(input,options),content:ad.body.slice(0,7000),businessContext,config,evidence,images,coverage,signal:controller.signal,onProgress:update});
          if(fingerprint(db.detail(ad.id)||{body:'',title:'',media:[]})!==before||(db.setting('businessContext')||snapshot().settings.businessContext)!==businessContext)throw new Error('A referência ou a oferta mudou durante a modelagem. Gere novamente com os dados atuais.');
          if(controller.signal.aborted)throw new Error('Modelagem cancelada.');db.putAnalysis(ad.id,{...result,targetCountry:config.country,at:db.stamp(),sourceUpdatedAt:ad.updatedAt,basis:coverage.summary});update({stage:'Plano de produção pronto para revisão',processed:3,total:3});
        }else if(job.kind==='render'){
          await renderer.render(payload.adId,payload.renderConfig,{signal:controller.signal,onProgress:update});
          update({stage:'Arquivo exportado: revise antes de publicar',processed:1,total:1});
        }else if(job.kind==='analyze'){
          let ad=db.detail(payload.adId);if(!ad)throw new Error('Anúncio não encontrado.');
          if(!ad.media.length&&ad.snapshotUrl){update({stage:'Consultando prévia oficial do criativo'});await preview.collect(ad,{signal:controller.signal});ad=db.detail(ad.id);}
          const piece=ad.media.find(item=>!item.extracted?.at);let extractionNote='';
          if(piece){update({stage:'Lendo o conteúdo visual disponível'});try{await media.extract(piece.id,{country:ad.country,signal:controller.signal});ad=db.detail(ad.id);}catch(error){if(controller.signal.aborted)throw error;extractionNote='A mídia não pôde ser lida; a análise usa o texto disponível.';}}
          const text=content(ad);if(!text.trim())throw new Error('A fonte não forneceu texto legível para modelar este criativo. Abra o anúncio na fonte para conferir.');
          update({stage:'Analisando estrutura e preparando adaptação',total:1});
          const result=await workspace.analyzeCreative({content:text,businessContext:db.setting('businessContext')||snapshot().settings.businessContext,country:payload.targetCountry||'BR'},{signal:controller.signal});
          if(content(db.detail(ad.id)||{body:'',media:[]})!==text)throw new Error('A referência mudou durante a análise. Analise novamente para usar o conteúdo atual.');
          if(controller.signal.aborted)throw new Error('Análise cancelada.');db.putAnalysis(ad.id,{...result,targetCountry:payload.targetCountry||'BR',basis:ad.media.some(item=>item.extracted?.ocr)?'Texto do anúncio e OCR da mídia disponível; o vídeo completo não foi interpretado.':'Texto fornecido pela fonte; imagem e vídeo não foram interpretados.',extractionNote,at:db.stamp(),sourceUpdatedAt:ad.updatedAt});update({stage:'Análise pronta para revisão',processed:1});
        }
        if(controller.signal.aborted)throw new Error('Operação cancelada.');db.progress(job.id,'done',progress);watcher.finished(payload,'done',progress);
      }catch(error){const status=controller.signal.aborted?'cancelled':'failed',result={...progress,stage:controller.signal.aborted?'Operação cancelada.':String(error.message||'Não foi possível concluir a tarefa.').slice(0,700)};db.progress(job.id,status,result);watcher.finished(payload,status,result,error);}
    })();
    try{await running;}finally{running=null;active=null;if(!closed)setImmediate(()=>void runNext().catch(()=>{}));}
  }
  function enqueue(kind,payload){if(closed)throw new Error('O minerador está encerrando.');if(!['search','web_search','extract','analyze','model','render','site_discover','site_analyze','site_model'].includes(kind))throw new Error('Tipo de tarefa inválido.');
    if(db.activeJobs().length>=10)throw new Error('A fila já tem 10 tarefas. Aguarde antes de acrescentar outras.');
    let clean;
    if(kind==='web_search'){
      const query=String(payload.query||'').trim();if(!query||query.length>100)throw new Error('Use uma pesquisa de até 100 caracteres.');
      const country=['BR','PT','ES','US','MX','AR','CO','CL','PE','GB','CA','AU','FR','IT','DE'].includes(payload.country)?payload.country:'BR';
      clean={query,country,niche:String(payload.niche||'').trim().slice(0,90)||query.slice(0,90),limit:Math.min(30,Math.max(5,Number(payload.limit)||20)),...(payload.showcase?{showcase:true}:{})};
    }else if(kind==='search'){
      if(!['PT','ES'].includes(payload.country))throw new Error('Brasil e EUA ainda não têm uma fonte de coleta comercial conectada. A integração disponível cobre Portugal/Espanha.');
      if(!meta.status().hasToken)throw new Error('Cadastre o token da Meta antes de iniciar a coleta pela API.');
      const query=String(payload.query||'').trim();if(!query||query.length>100)throw new Error('Use uma pesquisa de até 100 caracteres.');
      if(db.activeJobs().some(job=>{const p=db.jobPayload(job.id);return job.kind==='search'&&p.country===payload.country&&p.query.toLocaleLowerCase()===query.toLocaleLowerCase();}))throw new Error('Esta pesquisa já está na fila.');
      clean={query,country:payload.country,niche:String(payload.niche||'Sem nicho').slice(0,90),pages:Math.min(5,Math.max(1,Number(payload.pages)||3)),version:db.setting('version')||'v26.0',...(payload.watchId?{watchId:String(payload.watchId)}:{})};
    }else{if(!db.detail(payload.adId))throw new Error('Anúncio não encontrado.');const targetCountry=payload.targetCountry||db.setting('adaptationCountry')||'BR';if(!['BR','PT','ES','US'].includes(targetCountry))throw new Error('Escolha o país da adaptação.');clean={adId:payload.adId,...(kind==='extract'?{mediaId:String(payload.mediaId||''),transcribe:payload.transcribe===true}:{targetCountry})};
      if(['model','site_model'].includes(kind)&&!String(db.setting('businessContext')||snapshot().settings.businessContext||'').trim())throw Object.assign(new Error('Descreva o seu negócio em "Sobre o seu negócio", na tela Anúncios. A IA usa isso para criar o seu anúncio e o seu site.'),{statusCode:409});
      if(kind==='model'){const config=production.options({...payload,targetCountry});Object.assign(clean,{format:config.format,duration:config.durationSeconds||30,includeMedia:config.includeMedia,transcribe:config.transcribe,objective:config.objective});}
      if(kind==='site_model')clean.siteConfig=require('./creative-site').settings({...payload.siteConfig,country:payload.siteConfig?.country||targetCountry});
      if(kind==='render'){
        if(!db.detail(payload.adId)?.analysis?.production)throw new Error('Gere a modelagem antes de exportar.');
        clean.renderConfig=require('./creative-render').settings(payload.renderConfig);
      }
      if(db.activeJobs().some(job=>db.jobPayload(job.id)?.adId===clean.adId))throw new Error('Esta referência já tem uma tarefa na fila. Aguarde antes de iniciar outra.');
    }
    const job=db.enqueue(kind,clean);setImmediate(()=>void runNext().catch(()=>{}));return job;
  }
  function saveSettings(body){
    if(body.version!==undefined&&!/^v\d{1,2}\.0$/.test(body.version))throw new Error('Versão da Graph API inválida.');
    if(body.adaptationCountry!==undefined&&!['BR','PT','ES','US'].includes(body.adaptationCountry))throw new Error('País de adaptação inválido.');
    const connectionChanged=Boolean(body.token||body.clearToken||body.version!==undefined&&body.version!==(db.setting('version')||'v26.0'));
    meta.setToken(body.token,body.clearToken===true);if(body.version!==undefined)db.setting('version',body.version);
    if(body.adaptationCountry!==undefined)db.setting('adaptationCountry',body.adaptationCountry);
    if(connectionChanged)watcher.connectionChanged();
    if(body.businessContext!==undefined)db.setting('businessContext',String(body.businessContext).slice(0,2000));return snapshot();
  }
  function importData(body){let rows=body.ads;
    if(body.csv!==undefined){const{parse}=require('csv-parse/sync');rows=parse(String(body.csv),{columns:true,skip_empty_lines:true,bom:true,max_record_size:40000,trim:true});}
    return db.importMany(rows);
  }
  function remove(id){const ad=db.detail(id);if(!ad)throw new Error('Anúncio não encontrado.');if(db.activeJobs().some(job=>db.jobPayload(job.id)?.adId===id))throw new Error('Encerre as tarefas desta referência antes de excluir.');
    renderer.remove(id);renderer.materials.clear(id);const files=[...ad.media.map(item=>media.fileFor(item.id)?.path).filter(Boolean),...visualEvidence.artifacts(ad)];db.db.prepare('DELETE FROM ads WHERE id=?').run(id);for(const file of files)try{fs.unlinkSync(file);}catch{}return{removed:true};
  }
  function parseJson(value){try{return value?JSON.parse(value):null;}catch{return null;}}
  // Leitura da Biblioteca pelo site (Brasil e demais países) e atualização periódica do nº de anúncios ativos.
  let webReader=null;
  // Camada 3: regras de leitura atualizáveis pelo GitHub. Camada 2: IA da própria empresa lê a tela quando ela muda.
  const rulesStore=require('./ad-library-rules').createRulesStore({root,fetchImpl:background?fetchImpl||globalThis.fetch:null});
  const aiExtract=async(content)=>{const r=await workspace.analyzeCreative({mode:'production',stage:'library_cards',content,businessContext:'',country:'BR'});return r;};
  const libraryWeb=()=>webReader||=require('./ad-library-web').createAdLibraryWeb({launch:require('./ad-library-web').defaultLaunch,perHour:20,rules:rulesStore.get,aiExtract:typeof workspace?.analyzeCreative==='function'?aiExtract:null});
  // Pausa só vale para as regras com que falhou: regras novas liberam a leitura na hora.
  const paused=()=>{const status=parseJson(db.setting('libraryStatus'));return Boolean(status?.paused&&Date.now()-Date.parse(status.at)<24*3600000&&(status.rulesVersion||1)===rulesStore.get().version);};
  const pauseLibrary=error=>{db.setting('libraryStatus',JSON.stringify({ok:false,paused:true,at:new Date(now()).toISOString(),error:error.message,rulesVersion:rulesStore.get().version}));void rulesStore.refresh({force:true}).catch(()=>{});};
  // Anunciante escalando: o nº de anúncios ativos pelo menos dobrou (e chegou a 20+) ou subiu 30+ desde a última leitura.
  // É o sinal mais forte de que um anúncio está dando resultado. Avisa no WhatsApp pessoal do dono (uma vez por semana por anunciante).
  function scaling(pid,n){
    if(!pid||!Number.isInteger(n))return null;
    const row=db.db.prepare("SELECT id FROM ads WHERE json_extract(payload,'$.advertiserPageId')=? AND json_extract(payload,'$.activeAds') IS NOT NULL ORDER BY coalesce(json_extract(payload,'$.activeAdsAt'),'') DESC LIMIT 1").get(String(pid));
    if(!row)return null;const ad=db.detail(row.id),before=Number(ad?.activeAds);
    if(!Number.isInteger(before)||before<1)return null;
    if(!((n>=20&&n>=before*2)||n-before>=30))return null;
    return{ad,before,after:n};
  }
  function alertScaling(found){
    if(!found||typeof workspace?.notifyOwner!=='function'||db.setting('scaleAlerts')==='0')return;
    const {ad,before,after}=found;
    const text=['Anunciante escalando (Ploa)','',`${ad.advertiser} foi de ${before} para ${after} anúncios ativos${ad.niche&&ad.niche!=='Sem nicho'?' (nicho: '+ad.niche+')':''}.`,'Quando um anunciante multiplica os anúncios assim, normalmente é porque está dando resultado. Vale olhar a oferta.','','Ver na Biblioteca: https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country='+(ad.country||'BR')+'&view_all_page_id='+ad.advertiserPageId].join('\n');
    void Promise.resolve(workspace.notifyOwner({text,key:'scale:'+ad.advertiserPageId})).catch(()=>{});
  }
  function cleanShowcase(){
    const {bigBrand,creativeKey}=require('./big-brands'),seen=new Set();let removed=0;
    for(const {id} of db.db.prepare('SELECT id FROM ads ORDER BY favorite DESC,created_at ASC').all()){
      const ad=db.detail(id);if(!ad)continue;
      const keep=ad.favorite||ad.analysis||ad.site?.hasPage||ad.source==='meta'||!ad.snapshotUrl;
      const key=creativeKey(ad),drop=!keep&&(bigBrand(ad)||seen.has(key));
      seen.add(key);
      if(drop){try{remove(id);removed++;}catch{}}
    }
    return{removed};
  }
  async function refreshActiveAds({max=8}={}){
    if(paused())return{skipped:'paused'};
    const rows=db.db.prepare("SELECT DISTINCT json_extract(payload,'$.advertiserPageId') pid, country FROM ads WHERE coalesce(json_extract(payload,'$.advertiserPageId'),'')<>'' ORDER BY coalesce(json_extract(payload,'$.activeAdsAt'),'') ASC LIMIT ?").all(max);
    let done=0;
    for(const row of rows){
      let n;try{n=await libraryWeb().advertiserCount(row.pid,row.country||'BR');}catch(error){
        if(error.code==='LAYOUT')pauseLibrary(error);
        break;}
      alertScaling(scaling(row.pid,n));
      const at=new Date(now()).toISOString();
      for(const {id} of db.db.prepare("SELECT id FROM ads WHERE json_extract(payload,'$.advertiserPageId')=?").all(row.pid)){const ad=db.detail(id);db.upsert({...ad,activeAds:n,activeAdsAt:at,status:n>0?ad.status:'inactive'});}
      done++;
    }
    if(done)db.setting('libraryStatus',JSON.stringify({ok:true,at:new Date(now()).toISOString()}));
    return{done};
  }
  // Vitrine variada: categoria em rodízio e país alternando (Brasil aparece mais). O termo é traduzido para o
  // idioma do país, porque a Biblioteca busca pelo texto do anúncio; o nicho fica em português para os filtros.
  const SHOWCASE=[['barbearia','barbería','barbershop'],['academia','gimnasio','gym'],['suco detox','jugo detox','detox juice'],['odontologia','clínica dental','dentist'],['emagrecimento','adelgazar','weight loss'],['clínica de estética','clínica estética','med spa'],['skincare','cuidado de la piel','skincare'],['restaurante','restaurante','restaurant'],['moda feminina','moda mujer','women fashion'],['curso online','curso online','online course'],['pet shop','tienda de mascotas','pet store'],['suplementos','suplementos','supplements'],['imobiliária','inmobiliaria','real estate'],['salão de beleza','salón de belleza','hair salon'],['personal trainer','entrenador personal','personal trainer'],['delivery','comida a domicilio','food delivery'],['maquiagem','maquillaje','makeup'],['hamburgueria','hamburguesería','burger'],['inglês online','inglés online','learn english'],['loja de roupas','tienda de ropa','clothing store'],['perfumes','perfumes','perfume'],['advocacia','abogados','law firm'],['pizzaria','pizzería','pizza'],['nutricionista','nutricionista','nutritionist'],['psicólogo','psicólogo','therapist'],['fisioterapia','fisioterapia','physical therapy'],['loja de móveis','tienda de muebles','furniture store'],['ótica','óptica','eyewear'],['autoescola','autoescuela','driving school'],['oficina mecânica','taller mecánico','auto repair'],['contabilidade','asesoría contable','accounting'],['marketing digital','marketing digital','digital marketing agency'],['energia solar','energía solar','solar energy'],['renda extra','ingresos extra','side income'],['confeitaria','pastelería','bakery'],['joias','joyería','jewelry']];
  const SHOWCASE_COUNTRIES=['BR','PT','BR','ES','BR','US'];
  const showcaseTerm=(entry,country)=>country==='ES'?entry[1]:country==='US'?entry[2]:entry[0];
  // Uma categoria por vez, respeitando o limite por hora; para quando a vitrine já está grande ou se a leitura pausou.
  // Lote inicial: quando a vitrine tem poucos nichos, enfileira várias categorias de uma vez.
  // Cada busca usa 1 página + 1 contagem, então 7 nichos cabem no limite de 20 páginas por hora.
  function showcaseBatch(size=7){
    if(closed||db.setting('showcaseEnabled')==='0'||paused())return[];
    const have=new Set(db.db.prepare('SELECT DISTINCT niche FROM ads').all().map(row=>row.niche));
    const queued=new Set(db.activeJobs().filter(job=>job.kind==='web_search').map(job=>db.jobPayload(job.id)?.niche));
    const room=Math.max(0,Math.min(size,8-db.activeJobs().length));const out=[];
    let step=Number(db.setting('showcaseIndex')||0);
    for(let tries=0;out.length<room&&tries<SHOWCASE.length;tries++,step++){
      const entry=SHOWCASE[step%SHOWCASE.length];if(have.has(entry[0])||queued.has(entry[0]))continue;
      const country=out.length%4===3?SHOWCASE_COUNTRIES[(step+1)%SHOWCASE_COUNTRIES.length]:'BR';
      try{out.push(enqueue('web_search',{query:showcaseTerm(entry,country),country,niche:entry[0],limit:12,showcase:true}));}catch{break;}
    }
    db.setting('showcaseIndex',String(step));return out;
  }
  function showcaseStep(){
    if(closed||db.setting('showcaseEnabled')==='0')return null;
    if(db.activeJobs().some(job=>job.kind==='web_search'))return null;
    if(paused())return null;
    const total=Number(db.db.prepare('SELECT count(*) n FROM ads').get().n);if(total>=600)return null;
    const step=Number(db.setting('showcaseIndex')||0),index=step%SHOWCASE.length,country=SHOWCASE_COUNTRIES[step%SHOWCASE_COUNTRIES.length];db.setting('showcaseIndex',String(step+1));
    try{return enqueue('web_search',{query:showcaseTerm(SHOWCASE[index],country),country,niche:SHOWCASE[index][0],limit:20,showcase:true});}catch{return null;}
  }
  // Enquanto a vitrine tem menos de 120 anúncios, busca uma categoria a cada 12 min (cabe no limite por hora);
  // depois, a cada 40 min. A primeira sai 90 s depois de abrir a tela de Anúncios.
  let lastShowcase=0;
  const showcaseTick=()=>{try{const total=Number(db.db.prepare('SELECT count(*) n FROM ads').get().n);if(total>=120&&now()-lastShowcase<40*60000)return;if(showcaseStep())lastShowcase=now();}catch{}};
  const showcaseTimer=background?setInterval(showcaseTick,12*60000):null;showcaseTimer?.unref?.();
  const cleanFirst=background?setTimeout(()=>{try{cleanShowcase();}catch{}},5000):null;cleanFirst?.unref?.();
  const showcaseFirst=background?setTimeout(()=>{try{const niches=Number(db.db.prepare('SELECT count(DISTINCT niche) n FROM ads').get().n);if(niches<6){if(showcaseBatch(7).length)lastShowcase=now();}else showcaseTick();}catch{}},60000):null;showcaseFirst?.unref?.();
  const rulesTimer=background?setInterval(()=>{void rulesStore.refresh().catch(()=>{});},12*3600000):null;rulesTimer?.unref?.();if(background)void rulesStore.refresh().catch(()=>{});
  const refreshTimer=background?setInterval(()=>{void refreshActiveAds().catch(()=>{});},12*3600000):null;refreshTimer?.unref?.();
  const watcher=createCreativeWatch({db,connection:meta.status,enqueue,now,autoStart});
  // Publica a página modelada no serviço de páginas da empresa (Cloudflare dela), com link próprio.
  // name: nome do site no link, escolhido na hora de modelar (ex.: barbearia-sao-jose).
  async function publishSite(id,{name}={}){
    const ad=db.detail(id);if(!ad?.site?.page)throw Object.assign(new Error('Modele a página antes de publicar.'),{statusCode:409});
    let service=null;try{service=JSON.parse(fs.readFileSync(path.join(root,'.ploa-local','demos-service.json'),'utf8'));}catch{}
    if(!service?.origin||!service?.token)throw Object.assign(new Error('Conecte a sua conta Cloudflare para publicar a página.'),{statusCode:409,code:'NO_SERVICE'});
    const brand=String(ad.site.config?.brand||ad.advertiser||'pagina');
    const chosen=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
    if(name!==undefined&&!chosen)throw Object.assign(new Error('Escolha um nome para o link do site.'),{statusCode:400});
    const slug=chosen||ad.site.slug||((brand.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50)||'pagina')+'-'+id.slice(0,6));
    const response=await (fetchImpl||fetch)(service.origin+'/api/pages/'+slug,{method:'PUT',redirect:'error',signal:AbortSignal.timeout(20000),headers:{authorization:'Bearer '+service.token,'content-type':'application/json'},body:JSON.stringify({html:offerSite.render(id),title:brand})}).catch(()=>null);
    if(response?.status===409)throw Object.assign(new Error('Esse nome já é usado por um demo. Escolha outro nome para o site.'),{statusCode:409});
    if(!response?.ok)throw Object.assign(new Error(response?.status===404?'O seu serviço de páginas está desatualizado. Conecte a Cloudflare de novo em Mensagens → Demo de sites.':'O serviço de páginas não aceitou a publicação. Confira a internet e tente de novo.'),{statusCode:502});
    const url=service.origin+'/'+slug;db.putSite(id,{...db.detail(id).site,slug,publishedUrl:url,publishedAt:db.stamp()});return{url};
  }
  return{snapshot,detail,importData,publishSite,importLink:linkImporter.importLink,importUpload:linkImporter.importUpload,saveSettings,enqueue,upload:media.add,media:media.fileFor,storyboard:visualEvidence.board,siteLink:db.offerLink,editSite:offerSite.edit,siteHtml:offerSite.render,productionText:id=>{const ad=db.detail(id);if(!ad)throw new Error('Anúncio não encontrado.');return production.markdown(ad);},
    rendered:renderer.file,renderPreview:renderer.preview,material:renderer.materials.file,
    saveMaterial:(id,slot,input)=>{if(db.activeJobs().some(job=>db.jobPayload(job.id)?.adId===id))throw new Error('Aguarde a tarefa desta referência antes de alterar os materiais.');return renderer.materials.save(id,slot,input);},
    removeMaterial:(id,slot)=>{if(db.activeJobs().some(job=>db.jobPayload(job.id)?.adId===id))throw new Error('Aguarde a tarefa desta referência antes de alterar os materiais.');return renderer.materials.remove(id,slot);},
    saveWatch:watcher.save,removeWatch:watcher.remove,pauseWatch:watcher.pause,refreshWatch:watcher.refresh,tick:watcher.tick,
    retry:id=>{const previous=db.job(id);if(!previous||!['failed','interrupted','cancelled'].includes(previous.status))throw new Error('Esta tarefa não está disponível para nova tentativa.');return enqueue(previous.kind,db.jobPayload(id));},
    legacySnapshot:()=>{const value=snapshot();return{...value,ads:value.ads.map(ad=>({...ad,scaleScore:ad.research.score,scaleLevel:ad.research.level,activeDays:ad.research.signals.find(signal=>signal.label==='Dias de veiculação informados')?.value||0,placements:ad.placements.length,sightings:ad.observations,hook:ad.analysis?.hook||'',offer:ad.analysis?.offer||'',summary:ad.body})),methodology:'Prioridade de pesquisa calculada pelos sinais registrados, sem comprovar vendas ou investimento.'};},
    favorite:db.favorite,remove,edit:(id,body)=>{const current=db.detail(id);if(!current)throw new Error('Anúncio não encontrado.');db.upsert({...current,title:body.title??current.title,body:body.body??current.body,niche:body.niche??current.niche,activeAds:body.activeAds!==undefined?body.activeAds:current.activeAds});return db.detail(id);},
    cancel:id=>{const job=db.job(id);if(!job)throw new Error('Tarefa não encontrada.');if(active?.id===id)active.controller.abort();else if(job.status==='queued'){const result={stage:'Tarefa cancelada antes de iniciar.'};db.progress(id,'cancelled',result);watcher.finished(db.jobPayload(id),'cancelled',result);}return db.job(id);},
    export:()=>({format:'ploa-creatives',version:1,createdAt:db.stamp(),ads:db.db.prepare('SELECT id FROM ads ORDER BY created_at').all().map(row=>db.detail(row.id)),note:'Inclui referências e análises; arquivos de mídia permanecem na pasta local do minerador.'}),
    refreshActiveAds,showcaseStep,showcaseBatch,scaling,cleanShowcase,
    close:async()=>{closed=true;if(refreshTimer)clearInterval(refreshTimer);if(showcaseTimer)clearInterval(showcaseTimer);if(showcaseFirst)clearTimeout(showcaseFirst);if(cleanFirst)clearTimeout(cleanFirst);if(rulesTimer)clearInterval(rulesTimer);await webReader?.close?.();watcher.close();active?.controller.abort();if(running)await running;db.close();}};
}
module.exports={createCreativeMiner};
