import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('actual console presets send the local PDF allowance without overwriting an edited limit',()=>{
 const script=readFileSync(new URL('../apps/console.js',import.meta.url),'utf8');
 const code=script.slice(script.indexOf('const effortPresets ='),script.indexOf('// "Only collect sources"'));
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,{value:'',textContent:''});return elements.get(id);};
 const context=vm.createContext({$:get,document:{querySelector:()=>({value:'normal'})},mirrorResearchFields(){}});
 get('askSourceMode').value='web';vm.runInContext(code+'\napplyEffort("normal")',context);assert.equal(get('askDocumentDeadline').value,90);
 get('askSourceMode').value='collection';vm.runInContext('syncAskDocumentDeadline()',context);assert.equal(get('askDocumentDeadline').value,120);assert.equal(get('askDeadline').value,180);assert.equal(get('askPages').value,3);
 get('askDocumentDeadline').value=12;vm.runInContext('askDocumentDeadlineEdited=true',context);get('askSourceMode').value='web';vm.runInContext('syncAskDocumentDeadline()',context);assert.equal(get('askDocumentDeadline').value,12);
 assert.match(readFileSync(new URL('../apps/document-console.js',import.meta.url),'utf8'),/askSourceMode[\s\S]*?addEventListener\('change',[\s\S]*?syncAskDocumentDeadline\(\)/);
});

test('M6.1 console source download caps default to twenty million bytes',()=>{
 const html=readFileSync(new URL('../apps/console.html',import.meta.url),'utf8');
 for(const id of ['researchDownloadBytes','askDownloadBytes','sourceDownloadBytes']){
  const tag=html.match(new RegExp(`<input\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
  assert.ok(tag,`${id} input exists`);
  assert.match(tag,/\bvalue="20000000"/,`${id} default`);
 }
});
