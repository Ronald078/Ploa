'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {workspaceFixture}=require('./fixture-helpers');
test('relatórios repetidos compartilham cálculo; pagamento novo invalida cache imediatamente',async t=>{
 const f=workspaceFixture(t);const first=await f.workspace.reports(),again=await f.workspace.reports();assert.equal(again,first);
 const parallel=await Promise.all([f.workspace.reports(),f.workspace.reports()]);assert.equal(parallel[0],parallel[1]);
 await f.workspace.mutate(data=>{data.records[f.contact]={payments:[{id:'entry',at:new Date().toISOString(),confirmed:true,currency:'BRL',amount:100}]};});
 const changed=await f.workspace.reports();assert.notEqual(changed,first);assert.equal(changed.byCurrency.BRL,100);assert.equal(first.byCurrency.BRL,undefined);
});
