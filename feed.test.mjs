import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {DOMParser: XMLParser, XMLSerializer, DOMImplementation }=require('@xmldom/xmldom');
const impl=new DOMImplementation();
const originalDoc=impl.createDocument(null,'test',null);
global.document={createElement:tag=>originalDoc.createElement(tag),createTextNode:text=>originalDoc.createTextNode(text)};
global.XMLSerializer=XMLSerializer;
// Lightweight DOM bridge for deterministic XML fixtures. Browser app uses native DOMParser.
const dummy=document.createElement('dummy');
let elemProto=Object.getPrototypeOf(dummy);
let baseProto=Object.getPrototypeOf(elemProto);
baseProto.append=function(...children){for(const c of children)this.appendChild(c);};
function addQuery(el){
  if(!el || !el.getElementsByTagName) return el;
  el.querySelector=function(selector){return selector.split(',').map(s=>this.getElementsByTagName(s.trim())[0]).find(Boolean)||null;};
  el.querySelectorAll=function(selector){return selector.split(',').flatMap(s=>Array.from(this.getElementsByTagName(s.trim())));};
  const oldCreate=global.document.createElement;
  return el;
}
global.DOMParser=class{
  parseFromString(content,type){
    const text=type==='text/html'? `<html><body>${content.replaceAll(/<br\s*>/g,'<br/>').replaceAll(/<img([^>]*)(?<!\/)\s*>/g,'<img$1/>')}</body></html>`:content;
    const parsed=new XMLParser().parseFromString(text,'text/xml');
    addQuery(parsed);
    if(type==='text/html'){
      const body=parsed.getElementsByTagName('body')[0];
      parsed.body=body;
      addQuery(body);
      for(const node of Array.from(body.getElementsByTagName('*')))addQuery(node);
    }
    return parsed;
  }
};
const {parseFeed}=await import('./feed.mjs');
const source={id:'news',name:'News Test',url:'https://example.org/rss',category:'region'};
test('RSS content:encoded yields article text and media:thumbnail yields image',()=>{
 const xml=`<rss xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Brühl: Stadtfest</title><link>https://example.org/a</link><pubDate>Wed, 24 Dec 2025 10:00:00 GMT</pubDate><description><![CDATA[<p>Zusammenfassung</p>]]></description><content:encoded><![CDATA[<p>Ein längerer Artikel mit weiteren Details.</p>]]></content:encoded><media:thumbnail url="https://example.org/pic.jpg" /></item></channel></rss>`;
 const [a]=parseFeed(xml,source);
 assert.equal(a.title,'Brühl: Stadtfest');assert.equal(a.region,'Brühl');assert.equal(a.image,'https://example.org/pic.jpg');assert.match(a.content,/längerer Artikel/);assert.equal(a.link,'https://example.org/a');
});
test('RSS summary-only is available without fabricated article text',()=>{
 const xml=`<rss><channel><item><title>News</title><description>Kurze Nachricht.</description><link>https://example.org/1</link></item></channel></rss>`;
 const [a]=parseFeed(xml,source);
 assert.equal(a.content,'Kurze Nachricht.'); assert.equal(a.image,'');
});
test('Atom feed link and summary are parsed',()=>{
 const xml=`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Test</title><link href="https://example.org/atom-entry" rel="alternate"/><summary>Kurzer Text</summary><updated>2026-01-01T00:00:00Z</updated></entry></feed>`;
 const [a]=parseFeed(xml,source);assert.equal(a.link,'https://example.org/atom-entry');assert.equal(a.content,'Kurzer Text');assert.ok(a.date>0);
});
test('unsafe media image is rejected',()=>{
 const xml=`<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>News</title><media:thumbnail url="javascript:alert(1)"/></item></channel></rss>`;
 const [a]=parseFeed(xml,source);assert.equal(a.image,'');
});
test('invalid XML does not yield articles',()=>assert.throws(()=>parseFeed('not xml',source)));
