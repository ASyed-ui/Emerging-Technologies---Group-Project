import test from 'node:test';
import assert from 'node:assert/strict';
import {loadKnowledge,lexicalIndex,rankLexical,chunkDocument} from '../review-service/src/knowledge.js';
import {validateGeneratedReview} from '../review-service/src/validation.js';
import {buildReviewEngine} from '../review-service/src/engine.js';

const sampleDraft={
  id:'demo',projectId:'demo',title:'GraphQL authorization security',
  description:'Implement a GraphQL resolver to fetch projects by ID but it has no owner check. Any logged-in user can fetch private project data.'
};
test('source docs are chunked with stable citation IDs',async()=>{
  const docs=await loadKnowledge();
  assert.ok(docs.length>=15);assert.equal(new Set(docs.map(d=>d.id)).size,docs.length);
  assert.ok(docs.every(d=>d.text.length<=850 && d.id.includes('-C')));
  assert.equal(chunkDocument('# Example\n\nOne paragraph.',{id:'X',title:'Example',sourceUrl:'internal:'})[0].id,'X-C1');
});
test('vector retrieval ranks relevant authorization source',async()=>{
  const index=lexicalIndex(await loadKnowledge());
  const matches=rankLexical(index,'GraphQL owner authorization resolver project permission');
  assert.ok(matches.length>=2);assert.ok(matches.some(m=>m.id.startsWith('GQL-01')));
});
test('JSON and citation validation fails closed',()=>{
  const sources=[{id:'GQL-01-C2'}];
  const valid={summary:'This draft does not enforce project ownership checks.',confidence:0.8,issues:[
    {title:'Missing access guard',severity:'high',explanation:'The resolver does not check ownership on the project.',suggestion:'Enforce current user ownership before returning the record.',citationIds:['GQL-01-C2']}
  ]};
  assert.ok(validateGeneratedReview(valid,sources).ok);
  assert.ok(validateGeneratedReview({...valid,issues:[]},sources).ok);
  assert.ok(!validateGeneratedReview('{bad}',sources).ok);
  assert.ok(!validateGeneratedReview({...valid,issues:[{...valid.issues[0],citationIds:['NOT-IN-KB']}]},sources).ok);
  assert.ok(!validateGeneratedReview({...valid,issues:[valid.issues[0],valid.issues[0]]},sources).ok);
});
test('engine produces evidence-backed review through mocked model and validates once',async()=>{
  let calls=0;
  const engine=await buildReviewEngine({chatModel:'test-model',embeddingModel:'',
    generate:async (_url,_model,messages)=>{
      calls++;
      const ids=[...messages[1].content.matchAll(/\[([A-Z]+-\d+-C\d+)\]/g)].map(m=>m[1]);
      if(calls===1)return JSON.stringify({broken:true});
      return JSON.stringify({summary:'This GraphQL resolver needs an ownership authorization check.',confidence:.78,
        issues:[{title:'Missing owner check',severity:'high',explanation:'The resolver reads private projects without verifying owner access.',
          suggestion:'Check the authenticated session user against the project owner before returning data.',citationIds:[ids[0]]}]});
    }
  });
  const result=await engine(sampleDraft);
  assert.equal(result.status,'complete',JSON.stringify(result));
  assert.equal(result.reflectionAttempts,2);assert.equal(calls,2);
  assert.ok(result.evidence.some(e=>e.id===result.issues[0].citationIds[0]));
  assert.match(result.draftFingerprint,/^[a-f0-9]{64}$/);
});
test('engine fails closed on no evidence or exhausted model output',async()=>{
  const engine=await buildReviewEngine({chatModel:'test-model',generate:async()=>'{bad'});
  assert.equal((await engine({title:'x',description:'short'})).status,'insufficient_input');
  assert.equal((await engine(sampleDraft)).status,'invalid_output');
});
