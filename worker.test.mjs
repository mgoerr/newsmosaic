import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../worker/worker.js';
const env={ALLOWED_ORIGIN:'https://example.github.io'};
const req=(url,origin=env.ALLOWED_ORIGIN,method='GET')=>new Request(url,{method,headers:{Origin:origin}});

test('disallowed origin is blocked',async()=>{
  const res=await handler.fetch(req('https://proxy.example/rss?url=https://www.bbc.co.uk/rss.xml','https://bad.invalid'),env);
  assert.equal(res.status,403);
  assert.notEqual(res.headers.get('Access-Control-Allow-Origin'),'https://bad.invalid');
});
test('HTTP feeds and private IP hosts rejected',async()=>{
  for(const value of ['http://example.com/rss','https://127.0.0.1/feed','https://localhost/rss','https://foo.local/rss','https://10.0.0.1/rss','https://user:pass@example.com/feed']){
    const res=await handler.fetch(req('https://proxy.example/rss?url='+encodeURIComponent(value)),env);
    assert.equal(res.status,400, value);
  }
});
test('no open proxy to arbitrary path and no X API',async()=>{
  const res=await handler.fetch(req('https://proxy.example/api/x-posts?handle=NFL'),env);
  assert.equal(res.status,404);
});
test('CORS preflight only for authorized origin',async()=>{
  const res=await handler.fetch(req('https://proxy.example/rss',env.ALLOWED_ORIGIN,'OPTIONS'),env);
  assert.equal(res.status,204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),env.ALLOWED_ORIGIN);
});

test('approved origin retrieves only RSS XML through free worker',async()=>{
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async(url)=>{
      assert.equal(url,'https://feeds.example.com/news.xml');
      return new Response('<rss version="2.0"><channel><item><title>Hallo</title></item></channel></rss>',{
        status:200,headers:{'Content-Type':'application/rss+xml'}
      });
    };
    const res=await handler.fetch(req('https://proxy.example/rss?url=https%3A%2F%2Ffeeds.example.com%2Fnews.xml'),env);
    assert.equal(res.status,200);
    assert.match(await res.text(),/<rss/);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'),env.ALLOWED_ORIGIN);
  } finally {globalThis.fetch=original;}
});

test('redirect to private network is rejected',async()=>{
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async()=>new Response('',{status:302,headers:{Location:'https://127.0.0.1/internal'}});
    const res=await handler.fetch(req('https://proxy.example/rss?url=https%3A%2F%2Ffeeds.example.com%2Fnews.xml'),env);
    assert.equal(res.status,502);
    assert.match(await res.text(),/Redirect/);
  } finally {globalThis.fetch=original;}
});
