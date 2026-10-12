import test from 'node:test';
import assert from 'node:assert/strict';
import {extractText} from '../packages/extraction/index.ts';
test('primary landmark retains conditional introduction beside a larger article and table',()=>{
 const html='<html><head><title>Proposed facility</title></head><body><nav>UNRELATED NAVIGATION</nav><main><div><p>Council directed staff to negotiate. If the purchase closes, the site will become a second center.</p></div><article><h2>Frequently asked questions</h2>'+Array.from({length:12},()=>'<p>Extensive repairs and planned activities are discussed here. This is a proposal with several considerations for future residents and visitors.</p>').join('')+'<table><tr><th>Item</th><th>Estimate</th></tr><tr><td>Repairs</td><td>$4 million</td></tr></table></article></main></body></html>';
 const result=extractText(html,'https://source.example/facility');
 assert.ok(result.text.includes('If the purchase closes'), 'conditional introductory text cannot be silently lost');
 assert.ok(result.text.includes('$4 million'));assert.ok(result.text.includes('Frequently asked questions'));assert.ok(!result.text.includes('UNRELATED NAVIGATION'));
});
