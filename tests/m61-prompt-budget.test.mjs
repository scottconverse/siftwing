import test from 'node:test';
import assert from 'node:assert/strict';
import {withDocumentPromptBudget} from '../apps/operations.mjs';

test('M6.1 document synthesis gets a larger default prompt without changing caller choices',()=>{
 const document={researchRunId:'research',documentRunIds:['pdf'],maxCharsPerSource:12000};
 assert.deepEqual(withDocumentPromptBudget(document),{...document,maxPromptChars:100000});
 assert.equal(document.maxPromptChars,undefined);
 const explicit={...document,maxPromptChars:42000};
 assert.equal(withDocumentPromptBudget(explicit),explicit);
 const noDocument={researchRunId:'research'};
 assert.equal(withDocumentPromptBudget(noDocument),noDocument);
});
