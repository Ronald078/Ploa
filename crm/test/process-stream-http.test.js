'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {createLocalPanel}=require('../cloud/local-panel');
const {createProcessStreams}=require('../lib/process-stream');
const {createRequestHandler}=require('../lib/http-routes');
const {createHttpTools}=require('../lib/http-tools');
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)));
const close=server=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);});
test('SSE real exige origem e token do worker, entrega deltas e encerra sem vazamento',async t=>{
 const processes={messages:{id:'messages',status:'running',logs:[]}};let handler;
 const server=http.createServer((req,res)=>handler(req,res)),base=await listen(server);t.after(()=>close(server));
 const token='a'.repeat(64);handler=createRequestHandler({HOST:'127.0.0.1',PORT:server.address().port,bridgeToken:token,getProcessesSnapshot:()=>processes,...createHttpTools({HOST:'127.0.0.1',PORT:server.address().port,PUBLIC_ROOT:__dirname})});
 assert.equal((await fetch(base+'/api/processes/messages/events')).status,403);
 assert.equal((await fetch(base+'/api/processes/messages/events',{headers:{'x-ploa-local-token':token,Origin:'https://example.invalid'}})).status,403);
 const controller=new AbortController(),response=await fetch(base+'/api/processes/messages/events',{signal:controller.signal,headers:{'x-ploa-local-token':token,Origin:base}});assert.match(response.headers.get('content-type'),/text\/event-stream/);
 const reader=response.body.getReader();await reader.read();processes.messages.logs.push({text:'linha fictícia'});const delta=await reader.read();assert.match(Buffer.from(delta.value).toString(),/linha fictícia/);controller.abort();
});
test('proxy de eventos revalida permissão e fecha stream após revogação',async t=>{
 const streams=createProcessStreams(()=>({messages:{id:'messages',logs:[]}})),upstream=http.createServer((req,res)=>streams.open(req,res,'messages'));await listen(upstream);t.after(async()=>{streams.close();await close(upstream);});
 let allowed=true;const identity={id:'11111111-1111-4111-8111-111111111111'},workspace={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',role:'owner'};
 const panel=createLocalPanel({accessControl:{},origin:'http://localhost',cookie:()=>workspace.id,resolveScope:async()=>({session:{identity},workspace,access:{modules:{messages:allowed}}}),registry:{resolve:()=>({workspaceId:workspace.id})},runtimes:{get:async()=>({port:upstream.address().port,token:'fake'})},streamCheckMs:10});
 const proxy=http.createServer(async(req,res)=>{try{await panel.handle({req,res,url:new URL(req.url,'http://localhost'),json:(r,s,b)=>{r.writeHead(s);r.end(JSON.stringify(b));}});}catch{res.writeHead(403);res.end();}}),base=await listen(proxy);t.after(()=>close(proxy));
 const response=await fetch(base+'/api/processes/messages/events'),reader=response.body.getReader();await reader.read();allowed=false;
 const end=await reader.read();assert.equal(end.done,true);
});
