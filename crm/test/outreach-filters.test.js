'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {temporaryRoot}=require('./fixture-helpers');
const {outreachScope,selectContacts,resumeIndex}=require('../lib/outreach-scope');
const {summarizeAudience,createAudiencePreview}=require('../lib/outreach-audience');
const {normalizeOperationSettings}=require('../lib/operation-settings');
const contacts=[{numero:'5511999999901',pais:'Brasil',categoria:'Salão',cidade:'São Paulo'},{numero:'5511999999902',pais:'Brasil',categoria:'Clínica',cidade:'São Paulo'},{numero:'5511999999903',pais:'Brasil',categoria:'Salão',cidade:'Salvador'},{numero:'351911111111',pais:'Portugal',categoria:'Salão',cidade:'Porto'}];
const copies={Brasil:{genericas:['Texto fictício'],porCategoria:{}},Portugal:{genericas:['Texto fictício'],porCategoria:{}}};
test('país, cidade e categoria formam interseção e não mudam o público geral legado',()=>{
 const scope=outreachScope('Brasil',{targetCategory:'salao',targetCity:'sao paulo'});assert.deepEqual(selectContacts(contacts,scope).map(c=>c.numero),[contacts[0].numero]);
 assert.equal(selectContacts(contacts,outreachScope('',{targetCategory:'salão'})).length,3);
 assert.equal(outreachScope().progressFile,'progresso_envios.json');assert.equal(outreachScope('Brasil').progressFile,'progresso_envios_br.json');
 assert.equal(scope.key,outreachScope('Brasil',{targetCategory:'Salão',targetCity:'São Paulo'}).key);
 assert.notEqual(scope.key,outreachScope('Brasil',{targetCategory:'Clínica',targetCity:'São Paulo'}).key);
 assert.equal(path.basename(outreachScope('',{targetCity:'../../fixture'}).progressFile),outreachScope('',{targetCity:'../../fixture'}).progressFile);
});
test('retomada de outro filtro não pula contatos e a exclusão global prevalece',()=>{
 const scope=outreachScope('Brasil',{targetCategory:'Salão'}),selected=selectContacts(contacts,scope);
 assert.equal(resumeIndex(selected,{audience:{key:outreachScope('Brasil').key},numero:selected[1].numero},scope),0);
 const result=summarizeAudience({contacts,copies,scope,sent:[selected[0].numero],pending:{[selected[1].numero]:{} }});
 assert.equal(result[scope.key].total,2);assert.equal(result[scope.key].available,0);
});
test('filtros são persistidos sem alterar intervalos e tipos inválidos são rejeitados',()=>{
 const original=normalizeOperationSettings({messages:{delayMinSeconds:41,delayMaxSeconds:115,dailyLimit:5}});
 const next=normalizeOperationSettings({...original,messages:{...original.messages,targetCategory:' Salão ',targetCity:' São Paulo '}});
 assert.equal(next.messages.delayMinSeconds,41);assert.equal(next.messages.dailyLimit,5);assert.equal(next.messages.targetCity,'São Paulo');
 for(const value of [null,false,1,{},[], 'x'.repeat(141)])assert.throws(()=>normalizeOperationSettings({messages:{targetCategory:value}}));
});
test('prévia real reutiliza worker, mantém opções por país e não grava a planilha',async t=>{
 const root=temporaryRoot(t),XLSX=require('xlsx'),book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(contacts),'Contatos');const file=path.join(root,'contatos.xlsx');XLSX.writeFile(book,file);fs.writeFileSync(path.join(root,'copys_internacionais.json'),JSON.stringify(copies));
 const before=fs.readFileSync(file),preview=createAudiencePreview(root);t.after(()=>preview.close());
 const br=await preview('Brasil'),pt=await preview('Portugal');assert.ok(br.options.cities.includes('São Paulo'));assert.deepEqual(pt.options.cities,['Porto']);
 const filters={targetCategory:'Salão',targetCity:'São Paulo'},selected=await preview('Brasil',filters);assert.equal(selected.audience.total,1);assert.equal(selected.audience.available,1);
 fs.writeFileSync(path.join(root,'bloqueados.json'),JSON.stringify([contacts[0].numero]));assert.equal((await preview('Brasil',filters)).audience.available,0);assert.deepEqual(fs.readFileSync(file),before);
});
