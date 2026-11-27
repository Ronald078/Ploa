// Immutable deltas keep the existing console and its bounded 280-line history.
export function processDelta(previous,event,payload){
 if(event==='reset')return payload;
 if(event==='status')return{...previous,...payload};
 if(event==='log')return{...previous,logs:[...(previous?.logs||[]),payload].slice(-280)};
 return previous;
}
export function connectProcessEvents(id,{onChange,EventSourceClass=globalThis.EventSource,documentObject=globalThis.document}={}){
 let stream,closed=false,timer,queue=[],current={},connected=false;
 const stop=()=>{stream?.close();stream=null;connected=false;clearTimeout(timer);queue=[];};
 function drain(){
  timer=null;if(closed||!queue.length)return;
  const [event,payload]=queue.shift();current=processDelta(current,event,payload);onChange(current);
  if(queue.length)timer=setTimeout(drain,35);
 }
 function start(){
  stop();if(closed||documentObject?.hidden||!EventSourceClass)return;
  stream=new EventSourceClass('/api/processes/'+id+'/events');
  stream.onopen=()=>{connected=true;};stream.onerror=()=>{connected=false;};
  for(const event of ['reset','status','log'])stream.addEventListener(event,message=>{
   let payload;try{payload=JSON.parse(message.data);}catch{return;}
   if(event==='reset'){queue=[];current=processDelta(current,event,payload);onChange(current);return;}
   queue.push([event,payload]);if(queue.length>280){stop();start();return;}
   if(!timer)timer=setTimeout(drain,event==='log'?35:0);
  });
 }
 documentObject?.addEventListener('visibilitychange',start);start();
 return{get connected(){return connected;},close(){closed=true;stop();documentObject?.removeEventListener('visibilitychange',start);}};
}
