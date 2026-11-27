'use strict';
// Explicit sandbox: every operation uses the disposable fixture root. No agent.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {createCrmStore}=require('../../lib/store');
const {createWorkspaceService}=require('../../lib/workspace-service');
const {createHttpTools}=require('../../lib/http-tools');
const {createRequestHandler}=require('../../lib/http-routes');
const {createAudiencePreview}=require('../../lib/outreach-audience');
const operation=require('../../lib/operation-settings'),copies=require('../../lib/copy-settings');
async function startProductPreview(root){
 fs.mkdirSync(root,{recursive:true});const contacts=[{numero:'5511999999901',nome:'Empresa fictícia A',pais:'Brasil',categoria:'Salão',cidade:'São Paulo'},{numero:'5511999999902',nome:'Empresa fictícia B',pais:'Brasil',categoria:'Clínica',cidade:'Salvador'},{numero:'351911111111',nome:'Empresa fictícia C',pais:'Portugal',categoria:'Salão',cidade:'Porto'}];
 fs.writeFileSync(path.join(root,'leads.json'),JSON.stringify(Object.fromEntries(contacts.map(c=>[c.numero,{...c,status:'frio'}]))));
 fs.writeFileSync(path.join(root,'crm_dados.json'),JSON.stringify({versao:1,leads:Object.fromEntries(contacts.map((c,i)=>[c.numero,{proximo_contato:['2026-11-20','2026-11-21','2026-11-25'][i],proxima_acao:'Conferir proposta fictícia',fuso:'America/Sao_Paulo'}]))}));
 fs.writeFileSync(path.join(root,'copys_internacionais.json'),JSON.stringify({Brasil:{genericas:['Copy fictícia'],porCategoria:{}},Portugal:{genericas:['Copy fictícia'],porCategoria:{}}}));
 const XLSX=require('xlsx'),book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(contacts),'Contatos');XLSX.writeFile(book,path.join(root,'contatos.xlsx'));
 await operation.writeOperationSettings(root,{messages:{dailyLimit:5,targetCountry:''}});
 const store=createCrmStore(root),workspace=createWorkspaceService(root,store,{neutralDefaults:true,credentialStore:{available:false,load:()=>({}),save(){}}}),audience=createAudiencePreview(root);
 const states={messages:{id:'messages',label:'Mensagens fictícias',status:'idle',running:false,logs:[]},search:{id:'search',status:'idle',running:false,logs:[]},whatsapp:{id:'whatsapp',status:'stopped',running:false,logs:[]}};
 let handler,timer;
 const server=http.createServer(async(req,res)=>{
  try{
   if(req.url==='/api/account-context'){res.writeHead(404);res.end('{}');return;}
   if(req.method==='POST'&&req.url==='/api/processes/messages/start'){
    states.messages.status='running';states.messages.running=true;let n=0;clearInterval(timer);timer=setInterval(()=>{states.messages.logs.push({at:new Date().toISOString(),stream:'stdout',text:'Linha fictícia '+(++n)});if(n===20){clearInterval(timer);states.messages.running=false;states.messages.status='completed';}},150);
    res.writeHead(202,{'Content-Type':'application/json'});res.end('{}');return;
   }
   if(req.method==='POST'){res.writeHead(403);res.end('{}');return;}
   await handler(req,res);
  }catch(error){if(!res.headersSent)res.writeHead(500);res.end(JSON.stringify({erro:error.message}));}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
 handler=createRequestHandler({HOST:'127.0.0.1',PORT:port,PROJECT_ROOT:root,store,workspace,
  ...createHttpTools({HOST:'127.0.0.1',PORT:port,PUBLIC_ROOT:path.resolve(__dirname,'../../public')}),
  getProcessesSnapshot:()=>states,scriptProcesses:new Map(Object.entries(states)),activeProcessStatuses:new Set(['starting','running','paused','stopping']),getMessageAudience:audience,
  getOperationsSnapshot:async()=>({search:{},messages:{sentToday:0},bases:{sheet:{value:3}}}),
  operationSettingsSnapshot:operation.operationSettingsSnapshot,readOperationSettings:operation.readOperationSettings,writeOperationSettings:operation.writeOperationSettings,
  copySettingsSnapshot:copies.copySettingsSnapshot,readCopySettings:copies.readCopySettings,writeCopySettings:copies.writeCopySettings});
 return{server,async close(){clearInterval(timer);workspace.close();await audience.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
if(require.main===module)startProductPreview(path.resolve(process.argv[2])).then(preview=>{
 console.log('PREVIEW_URL=http://127.0.0.1:'+preview.server.address().port+'/app-next/messages');process.once('SIGINT',()=>void preview.close());
});
module.exports={startProductPreview};
