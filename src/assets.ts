declare global {
  interface Window { KOENIGSFALL?:Record<string,string> }
}
const urls:Record<string,string>={}
// Current engines can decode a resource directly into the backing store.
// Keep the string fallback for earlier WebGL 2 browsers.
const base64=(Uint8Array as typeof Uint8Array & {fromBase64?:(s:string)=>Uint8Array<ArrayBuffer>}).fromBase64
function bytes(data:string){
  if(base64)return base64(data)
  const raw=atob(data),result=new Uint8Array(raw.length)
  for(let n=0;n<raw.length;n++)result[n]=raw.charCodeAt(n)
  return result
}
export function asset(path:string) {
  path=path.replace(/^\.\//,'').replace(/^\//,'')
  if (urls[path]) return urls[path]
  const local=window.KOENIGSFALL?.[path]
  if (!local) return './'+path
  const i=local.indexOf(',')
  const mime=local.slice(5,local.indexOf(';'))
  const b=bytes(local.slice(i+1))
  const url=URL.createObjectURL(new Blob([b],{type:mime}))
  // A Blob URL stays live for this page. Source strings are no longer used.
  delete window.KOENIGSFALL![path]
  return urls[path]=url
}
