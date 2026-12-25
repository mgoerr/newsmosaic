/**
 * Free-plan RSS CORS relay for NewsMosaic. No X integration and no paid services.
 * Deploy as a Cloudflare Worker (Workers Free). Enforce only free plan.
 * Configure ALLOWED_ORIGIN to a single app origin (for example https://user.github.io).
 */
const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 2;
function cors(origin, allowed) {
  return { 'Access-Control-Allow-Origin': origin === allowed ? allowed : 'null',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff' };
}
function message(text,status,headers) {
  return new Response(text,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
}
function publicURL(raw) {
  try {
    const url=new URL(raw);
    if (url.protocol!=='https:' || url.username || url.password || url.port || url.hostname.length>253) return null;
    const host=url.hostname.toLowerCase().replace(/\.$/,'');
    if (host==='localhost'||host==='localhost.localdomain'||host.endsWith('.local')||host.endsWith('.internal')||host.endsWith('.localhost')||host.endsWith('.test')||host.endsWith('.invalid')||host.endsWith('.onion')||
        host==='metadata.google.internal'|| /^\d+(?:\.\d+){0,3}$/.test(host) || host.includes(':') || /^0x/i.test(host)) return null;
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) return null;
    return url;
  } catch {return null;}
}
async function retrieve(initial) {
  let current=initial;
  for(let i=0;i<=MAX_REDIRECTS;i++) {
    const response=await fetch(current.toString(),{redirect:'manual',headers:{Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.2'},cf:{cacheTtl:300,cacheEverything:true}});
    if([301,302,303,307,308].includes(response.status)) {
      const location=response.headers.get('Location');
      const next=location&&publicURL(new URL(location,current).toString());
      if(!next||i===MAX_REDIRECTS)throw new Error('Unsicheres oder zu langes RSS-Redirect');
      current=next;continue;
    }
    if(!response.ok)throw new Error(`RSS-Quelle meldet HTTP ${response.status}`);
    const length=Number(response.headers.get('Content-Length')||0);
    if(length>MAX_BYTES)throw new Error('RSS-Antwort zu groß');
    const reader=response.body?.getReader();
    if(!reader)throw new Error('Leere RSS-Antwort');
    const chunks=[];let total=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>MAX_BYTES){await reader.cancel();throw new Error('RSS-Antwort zu groß');}
      chunks.push(value);
    }
    const buffer=new Uint8Array(total);let offset=0;
    for(const part of chunks){buffer.set(part,offset);offset+=part.length;}
    const text=new TextDecoder().decode(buffer);
    if(!/<(?:rss|feed|rdf:RDF|RDF)(?:\s|>)/i.test(text.slice(0,3500)))throw new Error('Antwort ist kein RSS-/Atom-Feed');
    return new Response(text,{status:200,headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300'}});
  }
  throw new Error('RSS-Weiterleitung fehlgeschlagen');
}
export default {
  async fetch(request,env){
    const allowed=String(env.ALLOWED_ORIGIN||'');
    const origin=request.headers.get('Origin')||'';
    const headers=cors(origin,allowed);
    if(!allowed||!allowed.startsWith('https://'))return message('ALLOWED_ORIGIN fehlt',503,headers);
    if(origin!==allowed)return message('Origin nicht erlaubt',403,headers);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='GET')return message('Nur GET erlaubt',405,headers);
    const url=new URL(request.url);
    if(url.pathname!=='/rss')return message('Nicht gefunden',404,headers);
    const source=publicURL(url.searchParams.get('url'));
    if(!source)return message('Nur öffentliche HTTPS-RSS-Adressen erlaubt',400,headers);
    try{
      const response=await retrieve(source);
      for(const [key,value] of Object.entries(headers))response.headers.set(key,value);
      return response;
    }catch(error){return message(error.message||'RSS-Abruf fehlgeschlagen',502,headers);}
  }
};
