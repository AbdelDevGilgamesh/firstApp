// Run with node --import tsx scripts/recipe-share-test.ts
import assert from 'node:assert/strict';
import {redirectSystemPath} from '../app/+native-intent';
import {instagramURL,recipeShare,queueRecipe,takeRecipe} from '../src/services/recipeShare';
import {instagramClip,mp4Duration} from '../src/services/instagramClip';

const fromText=(text:string)=>recipeShare({type:'text',text,files:null,webUrl:null});
const yt={kind:'youtube',link:'https://youtu.be/AbC_123-zXY'};
assert.deepEqual(fromText('Breakfast! https://youtu.be/AbC_123-zXY?si=private'),yt);
assert.deepEqual(fromText('https://www.youtube.com/shorts/AbC_123-zXY'),yt);
assert.deepEqual(recipeShare({type:'weburl',files:null,webUrl:'https://m.youtube.com/watch?v=AbC_123-zXY&list=abc'}),yt);
const reel='https://www.instagram.com/reel/abc123/';
assert.deepEqual(fromText('Try this (https://instagram.com/reel/abc123/?igsh=private)'),{kind:'instagram',link:reel});
assert.equal(fromText('https://instagram.com.other.org/reel/abc123/').kind,'error');
assert.equal(fromText('https://youtube.com@other.org/watch?v=AbC_123-zXY').kind,'error');
assert.equal(instagramURL(' instagram.com/chef.test/reel/abc123/?igsh=x '),reel);
assert.equal(instagramURL('https://www.instagram.com/p/ABC_1-2/?utm_source=a'),'https://www.instagram.com/p/ABC_1-2/');
assert.equal(instagramURL('https://www.instagram.com/chef/'),undefined);
assert.equal(instagramURL('https://www.instagram.com@other.org/reel/abc123'),undefined);
assert.equal(instagramURL('https://youtu.be/AbC_123-zXY'),undefined);
const file={fileName:'dish.mp4',path:'/cache/dish.mp4',mimeType:'video/mp4',size:4096,duration:42000,width:null,height:null};
const shareFile=(changes:Partial<typeof file>)=>recipeShare({type:'media',files:[{...file,...changes}],webUrl:null});
const clip=shareFile({});
assert.deepEqual(clip,{kind:'clip',clip:{uri:'file:///cache/dish.mp4',name:'dish.mp4',mime:'video/mp4',size:4096,seconds:42}});
assert.equal(shareFile({duration:301000}).kind,'error');
assert.equal(shareFile({size:50000001}).kind,'error');
assert.equal(shareFile({path:'https://example.org/f.mp4'}).kind,'error');
const key=queueRecipe(clip);
assert.equal(takeRecipe('wrong'),undefined);
assert.equal(takeRecipe(key),clip);
assert.equal(takeRecipe(key),undefined);
const path='firstapp://dataUrl=firstappShareKey#media';
assert.equal(redirectSystemPath({path,initial:true}),'/');
assert.equal(redirectSystemPath({path,initial:false}),null);
assert.equal(redirectSystemPath({path:'firstapp://auth-callback',initial:true}),'firstapp://auth-callback');

async function testReel(){
  const bytes=new Uint8Array(36);
  const view=new DataView(bytes.buffer);
  for(const [p,n] of [[0,36],[4,0x6d6f6f76],[8,28],[12,0x6d766864],[28,1000],[32,42000]])view.setUint32(p,n);
  const signal=new AbortController().signal;
  const short='https://www.instagram.com/share/reel/shortcode/';
  const media='https://media.cdninstagram.com/clip.mp4?x=1&y=2';
  const video=await instagramClip(short,async(url,options)=>{
    assert.equal(options.credentials,'omit');
    if(url===short)return Response.redirect(reel+'?igsh=abc');
    if(url===reel)return new Response('<meta property="og:video:secure_url" content="https://media.cdninstagram.com/clip.mp4?x=1&amp;y=2">');
    assert.equal(url,media);
    return new Response(bytes);
  },signal);
  assert.equal(video.seconds,42);
  assert.deepEqual(await video.file?.arrayBuffer(),bytes.buffer);
  const metadata=JSON.stringify({'@type':'VideoObject',contentUrl:media});
  const page='<script type="application/ld+json">'+metadata+'</script>';
  const linked=await instagramClip(reel,async url=>url===reel?new Response(page):new Response(bytes),signal);
  assert.equal(linked.seconds,42);
  await assert.rejects(instagramClip(reel,async url=>url===reel?new Response(page):
    new Response('oversized',{headers:{'content-length':'50000001'}}),signal),/size/);
  for(const invalid of [
    new Response('Please log in'),
    new Response(page.replace('VideoObject','ImageObject')),
    new Response(page.replace('media.cdninstagram.com','media.example.net')),
    Response.redirect('https://other.org/reel/123/'),
    new Response('<meta property="og:video" content="https://cdninstagram.com.bad.example/clip.mp4">'),
    new Response('too big',{headers:{'content-length':'3000001'}}),
  ]){
    await assert.rejects(instagramClip(reel,async url=>{assert.equal(url,reel);return invalid;},signal),/redirect|unavailable/);
  }
  view.setUint32(32,301000);
  assert.throws(()=>mp4Duration(bytes),/duration/);
}
testReel().then(()=>console.log('PASS recipe sharing, routing, public video checks and limits'));
