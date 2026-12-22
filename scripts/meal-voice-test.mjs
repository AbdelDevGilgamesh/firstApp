import assert from 'node:assert/strict';
import { hasVoiceActivity, barHeight } from '../src/components/mealLevels.ts';

assert.equal(hasVoiceActivity([]),false);
assert.equal(hasVoiceActivity(Array(40).fill(-160)),false);
assert.equal(hasVoiceActivity([-160,-75,-12,-16,-72,-60]),false);
assert.equal(hasVoiceActivity(Array(40).fill(-20)),false);
assert.equal(hasVoiceActivity([-70,-46,-33,-22,-31,-18,-46,-76]),true);
assert.ok(barHeight(-20)>barHeight(-40));
assert.equal(barHeight(-160),3);

let serve;
globalThis.Deno={serve:fn=>{serve=fn;},env:{get:key=>key==='GEMINI_API_KEY'?'fixture':undefined}};
await import('../supabase/functions/transcribe-meal-voice/index.ts');
let calls=0;
async function transcribe(text,finishReason='STOP'){
  const previous=calls;
  globalThis.fetch=async()=>{
    calls++;
    return Response.json({candidates:[{finishReason,content:{parts:[{text}]}}]});
  };
  const res=await serve(new Request('https://fixture.invalid',{method:'POST',
    body:JSON.stringify({audioBase64:'fixture',mimeType:'audio/m4a'})}));
  assert.equal(calls,previous+1);
  return res.json();
}
const valid={clearSpeech:true,confidence:'high',description:'Two eggs with rice.'};
for(const raw of ['Two eggs', '{}',JSON.stringify({...valid,clearSpeech:false}),
   JSON.stringify({...valid,confidence:'low'}),JSON.stringify({...valid,description:''})]){
  assert.equal((await transcribe(raw)).code,'MISSING_AUDIO');
}
assert.equal((await transcribe(JSON.stringify(valid),'MAX_TOKENS')).code,'MISSING_AUDIO');
assert.equal((await transcribe(JSON.stringify(valid))).transcript,valid.description);
console.log('PASS: silence, clicks, constant volume, live levels and strict transcription.');
