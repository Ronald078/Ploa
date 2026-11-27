'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createProcessStreams}=require('../lib/process-stream');
const {modulesFor}=require('../cloud/local-panel');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function response(){return Object.assign(new EventEmitter(),{chunks:[],writeHead(status,headers){this.status=status;this.headers=headers;},write(chunk){this.chunks.push(chunk);return true;},end(){this.writableEnded=true;this.emit('close');}});}
test('stream entrega só linhas novas em ordem, reinicia por execução e não expõe outro processo',async t=>{
 const state={id:'messages',startedAt:'first',status:'running',logs:[]},stream=createProcessStreams(()=>({messages:state,search:{logs:[{text:'outro processo'}]}}),{intervalMs:10,lifetimeMs:1000});t.after(()=>stream.close());const res=response();stream.open({},res,'messages');
 state.logs.push({text:'um'},{text:'dois'});await wait(30);const output=res.chunks.join('');assert.match(output,/event: reset/);assert.equal((output.match(/event: log/g)||[]).length,2);assert.ok(output.indexOf('um')<output.indexOf('dois'));assert.ok(!output.includes('outro processo'));
 state.status='paused';await wait(20);assert.match(res.chunks.join(''),/event: status/);
 state.startedAt='second';state.logs=[];await wait(20);assert.equal(res.chunks.filter(chunk=>chunk.includes('event: reset')).length,2);
 res.end();assert.equal(stream.size,0);
});
test('streams têm limite de conexões, expiram para revalidar autorização e contêm pressão de memória',async()=>{
 const stream=createProcessStreams(()=>({search:{logs:[]}}),{intervalMs:5,lifetimeMs:20,maxClients:1}),a=response(),b=response();stream.open({},a,'search');stream.open({},b,'search');assert.equal(b.status,429);await wait(40);assert.equal(stream.size,0);assert.equal(a.writableEnded,true);stream.close();
});
test('gateway conserva permissão específica de cada fluxo',()=>{
 assert.deepEqual(modulesFor('/api/processes/messages/events','GET'),['messages']);assert.deepEqual(modulesFor('/api/processes/search/events','GET'),['search']);
});
test('receptor atualiza imutavelmente e conserva somente as últimas 280 linhas',async()=>{
 const {processDelta,connectProcessEvents}=await import('../app-next/src/process-events.js');const original={logs:Array.from({length:280},(_,i)=>({text:String(i)}))};const next=processDelta(original,'log',{text:'nova'});assert.equal(next.logs.length,280);assert.equal(next.logs[0].text,'1');assert.equal(original.logs.at(-1).text,'279');
 const connections=[];class Source{constructor(url){this.url=url;this.listeners={};connections.push(this);}addEventListener(k,fn){this.listeners[k]=fn;}close(){this.closed=true;}}const doc={hidden:false,addEventListener(_,fn){this.change=fn;},removeEventListener(){}};const values=[],client=connectProcessEvents('search',{onChange:x=>values.push(x),EventSourceClass:Source,documentObject:doc});
 connections[0].listeners.reset({data:JSON.stringify({logs:[]})});connections[0].listeners.log({data:JSON.stringify({text:'linha única'})});await wait(50);assert.equal(values.at(-1).logs[0].text,'linha única');doc.hidden=true;doc.change();assert.equal(connections[0].closed,true);client.close();
});
