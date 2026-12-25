import { isSafeUrl, cleanText, detectRegion, uniqueArticles, allowArticleImage } from './core.mjs';
const first = (parent, names) => {
  for (const name of names) {
    const matches = parent.getElementsByTagName(name);
    if (matches.length) return matches[0];
  }
  return null;
};
const txt = (parent, names) => first(parent, names)?.textContent?.trim() || '';
const directText = element => element?.textContent?.trim() || '';
const feedItems = doc => {
  const rss = [...doc.getElementsByTagName('item')];
  return rss.length ? rss : [...doc.getElementsByTagName('entry')];
};
function fromHTML(html) {
  const input = String(html || '').slice(0, 500_000);
  const doc = new DOMParser().parseFromString(input, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,form,svg,noscript,meta,link,base').forEach(node => node.remove());
  const images = [...doc.querySelectorAll('img')].map(node => node.getAttribute('src') || node.getAttribute('data-src') || '').filter(allowArticleImage);
  const body = doc.body;
  const allowed = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'IMG']);
  function copy(node, parent) {
    if (node.nodeType === 3) { parent.append(document.createTextNode(node.textContent)); return; }
    if (node.nodeType !== 1) return;
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'FORM', 'SVG', 'NOSCRIPT', 'BUTTON'].includes(node.tagName)) return;
    const el = allowed.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : document.createElement('span');
    if (node.tagName === 'IMG') {
      const url = node.getAttribute('src') || node.getAttribute('data-src') || '';
      if (!allowArticleImage(url)) return;
      el.setAttribute('src', url); el.setAttribute('loading', 'lazy'); el.setAttribute('alt', node.getAttribute('alt') || 'Artikelbild');
    }
    for (const child of node.childNodes) copy(child, el);
    parent.append(el);
  }
  const safe = document.createElement('div');
  for (const node of body.childNodes) copy(node, safe);
  return { fragment: safe, text: cleanText(body.textContent), images };
}
function imageOf(item, html) {
  const media = [...item.getElementsByTagName('*')].find(n => (n.localName === 'thumbnail' || n.localName === 'content') && ((n.namespaceURI || '').includes('mrss') || n.prefix === 'media') && (n.getAttribute('medium') === 'image' || n.localName === 'thumbnail' || (n.getAttribute('type') || '').startsWith('image/')) && isSafeUrl(n.getAttribute('url')));
  if (media) return media.getAttribute('url');
  const enclosure = [...item.getElementsByTagName('enclosure')].find(n => (n.getAttribute('type') || '').startsWith('image/') && isSafeUrl(n.getAttribute('url')));
  if (enclosure) return enclosure.getAttribute('url');
  const itunes = [...item.getElementsByTagName('*')].find(n => n.localName === 'image' && isSafeUrl(n.getAttribute('href')));
  if (itunes) return itunes.getAttribute('href');
  const parsed = fromHTML(html).images[0];
  return parsed || '';
}
function getItemLink(item) {
  const links = [...item.getElementsByTagName('link')];
  for (const link of links) {
    const href = link.getAttribute('href') || directText(link);
    if (isSafeUrl(href) && (!link.getAttribute('rel') || link.getAttribute('rel') === 'alternate')) return href;
  }
  return '';
}
function contentOf(item) {
  // Prefer content:encoded or full Atom HTML; fall back to the RSS summary.
  const children = [...item.children];
  const encoded = children.find(n => n.localName === 'encoded' && (n.namespaceURI || '').includes('content'));
  const fullAtom = children.find(n => n.localName === 'content' && (!(n.namespaceURI || '').includes('media')));
  const description = children.find(n => ['description', 'summary'].includes(n.localName));
  const n = encoded || fullAtom || description;
  if (!n) return '';
  return n.getAttribute('type') === 'xhtml' ? new XMLSerializer().serializeToString(n) : n.textContent?.trim() || '';
}
export function parseFeed(xml, source) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('Kein gültiger RSS-/Atom-Feed');
  const entries = feedItems(doc);
  if (!entries.length && !doc.querySelector('rss,feed,RDF')) throw new Error('Keine RSS-/Atom-Datei');
  const data = entries.slice(0, 80).map((item, idx) => {
    const title = txt(item, ['title']) || 'Ohne Titel';
    const html = contentOf(item);
    const parsed = fromHTML(html);
    const link = getItemLink(item);
    const published = txt(item, ['pubDate', 'published', 'updated', 'dc:date', 'date']);
    const date = published && !Number.isNaN(Date.parse(published)) ? Date.parse(published) : 0;
    const region = source.region || detectRegion(`${title} ${parsed.text}`);
    return {
      id: `${source.id || source.url}-${link || idx}`,
      title, link, image: imageOf(item, html), date, source: source.name,
      category: source.category, region, description: parsed.text, content: parsed.text,
      contentHtml: html, sourceId: source.id || source.url
    };
  });
  return uniqueArticles(data);
}
export function safeArticleFragment(html) { return fromHTML(html).fragment; }
export function articleIsLongEnough(article) { return (article.content || '').length >= 500; }
