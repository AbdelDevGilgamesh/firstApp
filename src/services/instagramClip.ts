import {instagramURL} from './recipeShare';
import type {Clip} from './recipeVideo';

function mediaURL(value:unknown):value is string{
  return typeof value==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)+(?:cdninstagram\.com|fbcdn\.net)\/[^\s\\]+$/i.test(value);
}

// Use only video metadata for this public post. Ignore embeds and recommendations.
function publicVideo(html:string){
  for(const tag of html.match(/<meta\b[^>]*>/gi)??[]){
    if(!/\bproperty\s*=\s*["']og:video(?::(?:secure_)?url)?["']/i.test(tag))continue;
    const url=tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1].replace(/&amp;|&#38;/gi,'&');
    if(mediaURL(url))return url;
  }
  for(const script of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{
      const post=JSON.parse(script[1]);
      const video=post?.['@type']==='VideoObject'?post:post?.video;
      if(video?.['@type']==='VideoObject'&&mediaURL(video.contentUrl))return video.contentUrl;
    }catch{ /* Other metadata on the page may be malformed. */ }
  }
  throw Error('unavailable');
}

// Read movie duration from the ISO BMFF movie header before quoting a price.
export function mp4Duration(data:Uint8Array){
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  function box(start:number,end:number,type:number){
    for(let p=start;p+8<=end;){
      const length=view.getUint32(p);
      if(length<8||p+length>end)break;
      if(view.getUint32(p+4)===type)return {start:p+8,end:p+length};
      p+=length;
    }
    throw Error('metadata');
  }
  const movie=box(0,data.length,0x6d6f6f76); // moov
  const header=box(movie.start,movie.end,0x6d766864); // mvhd
  const version=view.getUint8(header.start);
  const offset=header.start+(version===1?20:12);
  if(version>1||offset+(version===1?12:8)>header.end)throw Error('metadata');
  const ticks=version===1?view.getUint32(offset+4)*4294967296+view.getUint32(offset+8):view.getUint32(offset+4);
  const seconds=ticks/view.getUint32(offset);
  if(!Number.isFinite(seconds)||seconds<=0||seconds>300)throw Error('duration');
  return seconds;
}

type Read=(url:string,options:{credentials:'omit';redirect:'manual'|'error';signal:AbortSignal})=>Promise<Response>;
async function download(read:Read,url:string,limit:number,signal:AbortSignal,redirects=0):Promise<Uint8Array<ArrayBuffer>>{
  const res=await read(url,{credentials:'omit',redirect:redirects?'manual':'error',signal});
  if(redirects&&[301,302,303,307,308].includes(res.status)){
    const location=res.headers.get('location');
    await res.body?.cancel();
    const next=location&&instagramURL(new URL(location,url).href);
    if(!next||next===url)throw Error('redirect');
    return download(read,next,limit,signal,redirects-1);
  }
  if(!res.ok||res.redirected||!res.body)throw Error('unavailable');
  if(Number(res.headers.get('content-length'))>limit){
    await res.body.cancel();
    throw Error(limit===50000000?'size':'unavailable');
  }
  const reader=res.body.getReader();
  const chunks:Uint8Array[]=[];
  let length=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    length+=value.length;
    if(length>limit){await reader.cancel();throw Error('size');}
    chunks.push(value);
  }
  const bytes=new Uint8Array(length);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  return bytes;
}
export async function instagramClip(link:string,read:Read,signal:AbortSignal):Promise<Clip>{
  if(instagramURL(link)!==link)throw Error('link');
  const page=await download(read,link,3000000,signal,2);
  const url=publicVideo(new TextDecoder().decode(page));
  const video=await download(read,url,50000000,signal);
  return {uri:'',file:{arrayBuffer:async()=>video.buffer},mime:'video/mp4',size:video.length,
    seconds:mp4Duration(video),name:'Instagram video'};
}
