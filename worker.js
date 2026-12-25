// Optional, zero-subscription Cloudflare Worker for RSS/Atom feeds.
// Configure the ALLOWED_ORIGIN constant to YOUR exact GitHub Pages origin.
// This deliberately does not scrape X or retrieve full copyrighted articles.
const ALLOWED_ORIGIN = 'https://mgoerr.github.io';
const MAX_BYTES = 1_500_000;
function cors(origin) {
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods':'GET, OPTIONS', 'Access-Control-Allow-Headers':'Accept', 'Vary':'Origin' };
}
function error(message,status,origin='') {
  return new Response(message,{status,headers:{'Content-Type':'text/plain;charset=utf-8',...(origin?cors(origin):{})}});
}
function validHost(hostname){
  const h=hostname.toLowerCase();
  // Local/private endpoints must not be fetched.
  if(h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.onion')|| !h.includes('.'))return false;
  if(/^[0-9.]+$/.test(h)||h.startsWith('[')||h.includes(':'))return false; // no IP literals
  return true;
}
export default {
  async fetch(request){
    const origin=request.headers.get('Origin')||'';
    if(origin!==ALLOWED_ORIGIN)return error('Origin nicht erlaubt',403);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors(origin)});
    if(request.method!=='GET')return error('Methode nicht erlaubt',405,origin);
    const parsed=new URL(request.url);
    const address=parsed.searchParams.get('url');
    if(!address)return error('RSS-URL fehlt',400,origin);
    let dest;
    try{dest=new URL(address);}catch{return error('Ungültige RSS-URL',400,origin);}
    if(dest.protocol!=='https:'||dest.username||dest.password||dest.port||!validHost(dest.hostname))return error('Nur öffentliche HTTPS-Domains erlaubt',400,origin);
    try{
      const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);
      let response;
      try{response=await fetch(dest.href,{method:'GET',redirect:'manual',signal:controller.signal,headers:{'Accept':'application/rss+xml, application/atom+xml, text/xml, application/xml, */*','User-Agent':'NewsMosaicRSSReader/1.0'}});}finally{clearTimeout(timer);}
      if(!response.ok)return error(`Quelle antwortet mit HTTP ${response.status}`,502,origin);
      const size=Number(response.headers.get('content-length'));
      if(size>MAX_BYTES)return error('Feed zu groß',413,origin);
      const reader=response.body?.getReader();
      if(!reader)return error('Keine Antwortdaten',502,origin);
      let length=0;const chunks=[];
      while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BYTES){await reader.cancel();return error('Feed zu groß',413,origin);}chunks.push(value);}
      const body=new Uint8Array(length);let offset=0;for(const ch of chunks){body.set(ch,offset);offset+=ch.byteLength;}
      return new Response(body,{headers:{...cors(origin),'Content-Type':'application/xml;charset=utf-8','Cache-Control':'public,max-age=180','X-Content-Type-Options':'nosniff'}});
    }catch{return error('RSS-Quelle nicht erreichbar',502,origin);}
  }
};
