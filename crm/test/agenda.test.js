'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {workspaceFixture}=require('./fixture-helpers');
const {panelRedirect}=require('../lib/panel-navigation');
test('agenda contém apenas datas cadastradas, separa prazos por fuso e não inventa horário',async()=>{
 const {agendaItems}=await import('../app-next/src/agenda-model.js');const base={status:'respondeu',proximo_contato:'2026-11-20',fuso:'America/Sao_Paulo'};
 const leads=[{...base,id:'a'},{...base,id:'b',fuso:'Europe/Lisbon'},{...base,id:'c',retorno_hora:'20:00'},{...base,id:'d',isTest:true},{...base,id:'e',vinculo_pendente:true},{...base,id:'f',status:'ganho'},{...base,id:'g',proximo_contato:''},{...base,id:'h',proximo_contato:'2026-02-30'},{...base,id:'i',proximo_contato:'2026-11-21'}];
 const items=agendaItems(leads,Date.parse('2026-11-21T01:00:00Z'));
 assert.equal(items.length,4);assert.equal(items.find(i=>i.id==='a').agenda_group,'today');assert.equal(items.find(i=>i.id==='a').retorno_hora,undefined);
 assert.equal(items.find(i=>i.id==='b').agenda_group,'overdue');assert.equal(items.find(i=>i.id==='c').agenda_group,'overdue');assert.equal(items.find(i=>i.id==='i').agenda_group,'future');
 assert.equal(panelRedirect(new URL('http://localhost/?view=agenda')),'/app-next/agenda');
});
test('concluir retorno altera só o acompanhamento e registra nota sem mudar etapa, pagamento ou criar envio',async t=>{
 const f=workspaceFixture(t);await f.store.updateLead(f.contact,{proximo_contato:'2026-11-21',retorno_hora:'09:00'});
 const before=(await f.store.getDashboard()).leads[0];await f.store.updateLead(f.contact,{proximo_contato:'',retorno_hora:'',nota:'Retorno fictício concluído pela agenda.'});
 const after=(await f.store.getDashboard()).leads[0];assert.equal(after.status,before.status);assert.equal(after.proximo_contato,'');assert.equal(after.notas.at(-1).texto,'Retorno fictício concluído pela agenda.');assert.equal(f.workspace.read().jobs.length,0);assert.equal(after.valor_recebido,before.valor_recebido);
});
