import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('M6.1 console source download caps default to twenty million bytes',()=>{
 const html=readFileSync(new URL('../apps/console.html',import.meta.url),'utf8');
 for(const id of ['researchDownloadBytes','askDownloadBytes','sourceDownloadBytes']){
  const tag=html.match(new RegExp(`<input\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
  assert.ok(tag,`${id} input exists`);
  assert.match(tag,/\bvalue="20000000"/,`${id} default`);
 }
});
