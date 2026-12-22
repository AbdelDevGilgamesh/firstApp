// The share extension URL wakes the app. The actual payload arrives through
// the native module after the account gate and router are ready.
export function redirectSystemPath({path,initial}:{path:string;initial:boolean}){
  if(/^firstapp:\/\/dataUrl=firstappShareKey(?:#|$)/i.test(path))return initial?'/':null;
  return path;
}
