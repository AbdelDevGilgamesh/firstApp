export type Clip={uri:string;name:string;mime:string;seconds:number;file?:Pick<File,"arrayBuffer">;size:number};
export type RecipeMode='photo'|'clip'|'youtube'|'instagram';
export function youtubeID(link:string){
  const match=link.trim().match(/^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[\w%-]+=[^&#]*&)*v=|shorts\/|embed\/)|(?:www\.)?youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[?&#][^\s]*)?$/i);
  return match?.[1];
}
export const videoPrice=(seconds:number)=>seconds<=60?8:12;
export const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
