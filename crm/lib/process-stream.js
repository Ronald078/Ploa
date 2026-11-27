'use strict';

// One memory-only clock per worker; no disk reads and no automation is started.
function createProcessStreams(snapshot,{intervalMs=100,lifetimeMs=30000,maxClients=4}={}){
 const clients=new Set();let timer;
 function remove(client){if(!clients.delete(client))return;if(!client.response.destroyed&&!client.response.writableEnded)client.response.end();if(!clients.size){clearInterval(timer);timer=null;}}
 function send(client,event,data){
  if(!clients.has(client)||client.response.destroyed||client.response.writableEnded||client.response.writableLength>262144){remove(client);return false;}
  const accepted=client.response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);if(!accepted)remove(client);return accepted;
 }
 function tick(){
  let current;try{current=snapshot();}catch{for(const client of [...clients])remove(client);return;}
  const now=Date.now();
  for(const client of [...clients]){
   if(client.response.destroyed||now-client.opened>=lifetimeMs){remove(client);continue;}
   const state=current[client.id];if(!state)continue;
   const {logs=[],...status}=state,key=JSON.stringify(status);
   const position=client.last?logs.indexOf(client.last):-1;
   if(!client.initial||client.startedAt!==state.startedAt||(client.last&&position<0)){
    send(client,'reset',state);client.initial=true;
   }else{
    if(client.status!==key)send(client,'status',status);
    for(const entry of logs.slice(position+1))if(!send(client,'log',entry))break;
   }
   client.last=logs.at(-1);client.status=key;client.startedAt=state.startedAt;
   if(now-client.heartbeat>=10000){send(client,'heartbeat',{});client.heartbeat=now;}
  }
 }
 function open(request,response,id){
  if(clients.size>=maxClients){response.writeHead(429,{'Retry-After':'5'});response.end();return;}
  response.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
  response.write('retry: 2000\n\n');
  const client={id,response,opened:Date.now(),heartbeat:Date.now(),initial:false};clients.add(client);
  response.once('close',()=>remove(client));
  tick();if(!timer&&clients.size){timer=setInterval(tick,intervalMs);timer.unref?.();}
 }
 return{open,close(){for(const client of [...clients])remove(client);},get size(){return clients.size;}};
}
module.exports={createProcessStreams};
