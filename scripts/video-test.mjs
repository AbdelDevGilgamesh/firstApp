import assert from 'node:assert/strict';
import {youtubeID,videoPrice} from '../src/services/recipeVideo.ts';
globalThis.Deno={serve(){},env:{get:()=> 'fixture'}};
const {handle}=await import('../supabase/functions/quest-kitchen/index.ts');
const video='AbC_123-zXY';
for(const url of ['https://youtu.be/'+video+'?si=123','https://www.youtube.com/watch?v='+video+'&t=12','youtube.com/shorts/'+video])assert.equal(youtubeID(url),video);
assert.equal(youtubeID('https://evil.com/watch?v='+video),undefined);
assert.equal(videoPrice(60),8);assert.equal(videoPrice(61),12);
let duration=60,mode='ok',deletes=0;
const charges=[];
globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/user'))return Response.json({id:'owner'});
  if(url.endsWith('cq_kitchen_order')){
    const d=JSON.parse(options.body);
    if(!d.p_result)return Response.json({ready:true});
    charges.push(d.p_tool);return Response.json(d.p_result);
  }
  if(url.endsWith('/upload/v1beta/files'))return new Response(null,{headers:{'x-goog-upload-url':'https://upload.invalid/video'}});
  if(url==='https://upload.invalid/video'){
    assert.equal(options.body.length,4);
    return Response.json({file:{name:'files/example',state:'ACTIVE',uri:'https://files.example/temp',videoMetadata:{videoDuration:duration+'s'}}});
  }
  if(options.method==='DELETE'){deletes++;return new Response(null);}
  const part=JSON.parse(options.body).contents[0].parts[0];
  assert.ok(part.fileData.fileUri===('https://www.youtube.com/watch?v='+video)||part.fileData.fileUri==='https://files.example/temp');
  if(mode==='down')return new Response(null,{status:503});
  const recipe={clearDish:mode!=='unclear',servings:2,name:'Rice',portion:'1 bowl',calories:130,protein:3,carbs:28,fat:1,
    summary:'Fluff with a fork.',ingredients:[{visible:true,name:'Rice',estimated:true,amount:'70 g'}],
    steps:[{phase:'prep',minutes:1,seconds:2,instruction:'Rinse the rice.'},
      {phase:'cook',minutes:12,seconds:mode==='bad'?999:5,instruction:'Cook until tender.'}]};
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(recipe)}]}}]});
};
const call=(seconds,link)=>handle(new Request('https://fixture.invalid',{method:'POST',
  headers:link?{authorization:'fixture'}:{authorization:'fixture','content-type':'video/mp4','x-clip-seconds':String(seconds),
    'x-clip-bytes':'4','x-clip-profile':'profile','x-clip-id':'id','x-clip-today':'2026-12-22'},
  body:link?JSON.stringify({profile:'profile',id:'id',tool:'recipe',input:{youtube:link}}):new Uint8Array(4)}));
const first=await (await call(60)).json();
assert.equal(first.recipe.steps[1].seconds,5);
assert.ok(!JSON.stringify(first).includes('files.example'));
duration=180;
assert.equal((await call(180)).status,200);
assert.equal((await call(0,video)).status,200);
assert.equal((await call(0,'https://evil.example')).status,400);
assert.equal((await call(301)).status,422);
assert.equal((await call(25)).status,422);
for(mode of ['down','unclear','bad'])assert.equal((await call(180)).status,422);
assert.equal(deletes,6);
assert.deepEqual(charges,['recipe_short','recipe_long','recipe_youtube']);
console.log('PASS clips, YouTube, duration mismatch, failed scans, pricing and cleanup');
