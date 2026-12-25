// Pure data functions; no external SDK, trackers, subscriptions, or paid endpoints.
export const TOPICS = Object.freeze([
  { id: 'football', title: 'Football / NFL', icon: '🏈', subtitle: 'NFL, Football und Hintergründe' },
  { id: 'world', title: 'Weltnachrichten', icon: '🌍', subtitle: 'Ereignisse rund um den Globus' },
  { id: 'germany', title: 'Deutschland-Nachrichten', icon: '🇩🇪', subtitle: 'Aktuelles aus Deutschland' },
  { id: 'regional', title: 'Regionalnachrichten', icon: '📍', subtitle: 'Weilerswist · Euskirchen · Nettersheim · Brühl' }
]);
export const PLACES = ['Weilerswist', 'Euskirchen', 'Nettersheim', 'Brühl'];
export const REGIONS = ['Alle Regionen', 'Europa', 'Nordamerika', 'Lateinamerika', 'Asien', 'Afrika', 'Nahost', 'Ozeanien'];
export const VERSION = 2;

const catalog = [
  ['nfl-espn', 'football', 'ESPN NFL', 'rss', 'https://www.espn.com/espn/rss/nfl/news', '', 'NFL-News'],
  ['nfl-college', 'football', 'ESPN College Football', 'rss', 'https://www.espn.com/espn/rss/ncf/news', '', 'College Football'],
  ['nfl-x', 'football', 'NFL auf X', 'x', 'NFL', '', 'X-Profil manuell öffnen – kein automatisches Einlesen'],
  ['bbc-world', 'world', 'BBC World', 'rss', 'https://feeds.bbci.co.uk/news/world/rss.xml', '', 'Internationale Nachrichten'],
  ['bbc-europe', 'world', 'BBC Europa', 'rss', 'https://feeds.bbci.co.uk/news/world/europe/rss.xml', 'Europa', 'Nachrichten aus Europa'],
  ['bbc-africa', 'world', 'BBC Afrika', 'rss', 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', 'Afrika', 'Nachrichten aus Afrika'],
  ['dw-world', 'world', 'Deutsche Welle International', 'rss', 'https://rss.dw.com/rdf/rss-en-all', '', 'Weltweite Berichte'],
  ['tagesschau-inland', 'germany', 'Tagesschau Inland', 'rss', 'https://www.tagesschau.de/inland/index~rss2.xml', '', 'Deutschlandweite Nachrichten'],
  ['tagesschau-nrw', 'germany', 'Tagesschau NRW', 'rss', 'https://www.tagesschau.de/inland/regional/nordrheinwestfalen/index~rss2.xml', '', 'Nachrichten aus NRW'],
  ['tagesschau-x', 'germany', 'Tagesschau auf X', 'x', 'tagesschau', '', 'X-Profil manuell öffnen'],
  ['weiler', 'regional', 'Nachrichten Weilerswist', 'rss', 'https://news.google.com/rss/search?q=Weilerswist&hl=de&gl=DE&ceid=DE:de', 'Weilerswist', 'Artikel zu Weilerswist'],
  ['euskirchen', 'regional', 'Nachrichten Euskirchen', 'rss', 'https://news.google.com/rss/search?q=Euskirchen&hl=de&gl=DE&ceid=DE:de', 'Euskirchen', 'Artikel zu Euskirchen'],
  ['nettersheim', 'regional', 'Nachrichten Nettersheim', 'rss', 'https://news.google.com/rss/search?q=Nettersheim&hl=de&gl=DE&ceid=DE:de', 'Nettersheim', 'Artikel zu Nettersheim'],
  ['bruehl', 'regional', 'Nachrichten Brühl (NRW)', 'rss', 'https://news.google.com/rss/search?q=Br%C3%BChl%20NRW&hl=de&gl=DE&ceid=DE:de', 'Brühl', 'Artikel zu Brühl in NRW']
];
export const CATALOG = Object.freeze(catalog.map(([id,topic,name,type,value,location,reason]) => Object.freeze({id,topic,name,type,value,location,reason})));

export function defaultState() {
  return { version: VERSION, approved: [], declined: [], suggestionsEnabled: false, workerURL: '' };
}
export function hydrateState(raw) {
  const state = defaultState();
  if (!raw || typeof raw !== 'object') return state;
  state.suggestionsEnabled = raw.suggestionsEnabled === true;
  state.workerURL = typeof raw.workerURL === 'string' ? raw.workerURL : '';
  state.declined = Array.isArray(raw.declined) ? [...new Set(raw.declined.filter(s => typeof s === 'string'))] : [];
  state.approved = Array.isArray(raw.approved) ? raw.approved.filter(isValidSource) : [];
  return state;
}
export function rssURL(value) {
  try {
    const u = new URL(String(value).trim());
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname || u.port) return null;
    return u.href;
  } catch { return null; }
}
export function xHandle(value) {
  let val = String(value).trim();
  if (/^https:\/\/(www\.)?(x|twitter)\.com\//i.test(val)) {
    try { val = new URL(val).pathname.split('/').filter(Boolean)[0] ?? ''; } catch { return null; }
  }
  val = val.replace(/^@/, '');
  return /^[a-zA-Z0-9_]{1,15}$/.test(val) ? val : null;
}
export function normalizeSource(value) {
  if (!value || !TOPICS.some(t => t.id === value.topic)) return null;
  const name = String(value.name ?? '').trim().slice(0, 80);
  const type = value.type;
  const normalized = type === 'rss' ? rssURL(value.value) : type === 'x' ? xHandle(value.value) : null;
  if (!name || !normalized) return null;
  const location = value.topic === 'regional' ? (PLACES.includes(value.location) ? value.location : 'Gesamte Region') :
    value.topic === 'world' && REGIONS.includes(value.location) && value.location !== 'Alle Regionen' ? value.location : '';
  return { id: String(value.id ?? '').slice(0, 110) || globalThis.crypto.randomUUID(), topic: value.topic, name, type, value: normalized, location };
}
export function isValidSource(value) { return Boolean(normalizeSource(value)); }
export function sourceKey(src) { return `${src.topic}|${src.type}|${String(src.value).toLowerCase()}`; }
export function addApproved(state, proposed) {
  const src = normalizeSource(proposed);
  if (!src || state.approved.some(s => sourceKey(s) === sourceKey(src))) return false;
  state.approved.push(src);
  return true;
}
export function suggestions(state) {
  if (!state.suggestionsEnabled) return [];
  const approved = new Set(state.approved.map(sourceKey));
  const declined = new Set(state.declined);
  return CATALOG.filter(s => !declined.has(s.id) && !approved.has(sourceKey(s)));
}
export function approveSuggestion(state, id) {
  const option = suggestions(state).find(s => s.id === id);
  return option ? addApproved(state, option) : false;
}
export function declineSuggestion(state, id) {
  if (!suggestions(state).some(s => s.id === id)) return false;
  state.declined = [...new Set([...state.declined, id])];
  return true;
}
export function identifyPlace(text, fallback = '') {
  const found = PLACES.filter(place => new RegExp(`(^|[^\\p{L}])${place}([^\\p{L}]|$)`, 'iu').test(String(text)));
  if (found.length === 1) return found[0];
  if (found.length > 1) return 'Gesamte Region';
  return PLACES.includes(fallback) ? fallback : 'Gesamte Region';
}
export function mergeArticles(articles) {
  const map = new Map();
  for (const article of articles) {
    const key = `${article.topic}|${article.url}`;
    if (!map.has(key)) map.set(key, article);
    else if (article.topic === 'regional' && map.get(key).place !== article.place) {
      map.get(key).place = 'Gesamte Region';
    }
  }
  return [...map.values()].sort((a,b) => b.timestamp - a.timestamp);
}

export function parseRSS(xmlText, src) {
  // DOMParser is native to Safari and has no external dependency.
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('Ungültiges RSS-/Atom-Format');
  const entries = [...doc.getElementsByTagName('item')];
  if (!entries.length) entries.push(...doc.getElementsByTagName('entry'));
  if (!entries.length && !doc.querySelector('rss,feed,RDF')) throw new Error('Kein RSS-/Atom-Feed');
  const getText = (entry,names) => {
    for (const name of names) {
      const e = [...entry.children].find(child => child.localName?.toLowerCase() === name.toLowerCase() || child.tagName.toLowerCase() === name.toLowerCase());
      if (e?.textContent) return e.textContent.trim();
    }
    return '';
  };
  const clean = text => {
    // Parsing inside a separate inert HTML document prevents feed markup from
    // becoming active in the app; the UI also escapes all resulting text.
    const inert = new DOMParser().parseFromString(String(text), 'text/html');
    return (inert.body?.textContent ?? '').replace(/\s+/g,' ').slice(0,1600).trim();
  };
  return entries.slice(0,100).flatMap(entry => {
    const linkEl = [...entry.children].find(el => el.localName === 'link' && (!el.getAttribute('rel') || el.getAttribute('rel') === 'alternate'));
    const link = linkEl?.getAttribute('href') ?? getText(entry,['link']);
    const linkURL = rssURL(link);
    const title = clean(getText(entry,['title']));
    if (!linkURL || !title) return [];
    const summary = clean(getText(entry,['description','summary','encoded','content']));
    const dateString = getText(entry,['pubDate','published','updated','date']);
    const date = Date.parse(dateString);
    const place = src.topic === 'regional' ? identifyPlace(`${title} ${summary}`,src.location) : '';
    return [{ id:`${src.id}-${getText(entry,['guid','id']) || linkURL}`, topic:src.topic, source:src.name,
              type:'rss', title, summary, url:linkURL, timestamp:Number.isFinite(date)?date:0,
              place, location:src.topic==='world'?src.location:'' }];
  });
}
