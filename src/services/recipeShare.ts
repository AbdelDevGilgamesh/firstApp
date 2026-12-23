import type {ShareIntent} from 'expo-share-intent';
import {youtubeID,type Clip} from './recipeVideo';

export type SharedRecipe=
  | {kind:'youtube';link:string}
  | {kind:'instagram';link:string}
  | {kind:'clip';clip:Clip}
  | {kind:'error';message:string};

const tooBig='Choose a video up to 5 minutes and 50 MB.';
const fileHint='Couldn’t read the shared video. Choose the original clip below.';
export function instagramURL(link:string){
  const match=link.trim().match(/^(?:https?:\/\/)?(?:(?:www|m)\.)?instagram\.com\/(?:(?!share\/)[\w.]{1,30}\/(?=(?:reels?|p|tv)\/))?((?:share\/(?:reels?\/)?|(?:reels?|p|tv)\/)[\w-]{3,80})\/?(?:[?#][^\s]*)?$/i);
  return match?'https://www.instagram.com/'+match[1]+'/':undefined;
}
export function recipeShare(intent:ShareIntent):SharedRecipe{
  const file=intent.files?.[0];
  if(file){
    const uri=file.path?.startsWith('/')?'file://'+file.path:file.path;
    const mime=file.mimeType?.toLowerCase();
    const seconds=(file.duration??0)/1000;
    if(file.size&&file.size>50000000||seconds>300)return {kind:'error',message:tooBig};
    if(!['video/quicktime','video/mp4','video/webm','video/mov'].includes(mime)||
      !/^(?:file|content):\/\//.test(uri)||!Number.isFinite(seconds)||seconds<=0)
      return {kind:'error',message:fileHint};
    return {kind:'clip',clip:{uri,name:file.fileName||'Shared video',mime,seconds,size:file.size??0}};
  }
  // Only pass a normalized URL to the scanner. Drop captions and tracking parameters.
  for(const text of [intent.webUrl,intent.text]){
    for(const token of text?.match(/https?:\/\/[^\s<>"']+/gi)??[]){
      const link=token.replace(/[),.!?\]}]+$/,'');
      const id=youtubeID(link);
      if(id)return {kind:'youtube',link:'https://youtu.be/'+id};
      const ig=instagramURL(link);
      if(ig)return {kind:'instagram',link:ig};
    }
  }
  return {kind:'error',message:'Share a YouTube video, Instagram Reel or cooking clip.'};
}

// The navigation URL carries only a one-use key, never a local file path.
let sequence=0;
let pending:{key:string;value:SharedRecipe}|undefined;
export function queueRecipe(value:SharedRecipe){
  pending={key:String(++sequence),value};
  return pending.key;
}
export function takeRecipe(key:string){
  if(key!==pending?.key)return;
  const value=pending.value;
  pending=undefined;
  return value;
}
