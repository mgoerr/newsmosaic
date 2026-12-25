// Pure helpers, also used by the automated tests.
export const DEFAULT_CATEGORIES = [
  { id: 'nfl', name: 'Football / NFL', icon: '🏈', subtitle: 'Dein Football-Newsfeed' },
  { id: 'welt', name: 'Weltnachrichten', icon: '🌍', subtitle: 'Nachrichten aus aller Welt' },
  { id: 'deutschland', name: 'Deutschland', icon: '🇩🇪', subtitle: 'Nachrichten aus Deutschland' },
  { id: 'region', name: 'Regionalnachrichten', icon: '📍', subtitle: 'Weilerswist · Euskirchen · Nettersheim · Brühl' }
];
export const REGIONS = ['Weilerswist', 'Euskirchen', 'Nettersheim', 'Brühl'];
export const STORAGE_KEY = 'newsmosaic-v3';
export function isSafeUrl(value) {
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password; }
  catch { return false; }
}
export function normalizeUrl(value) { return isSafeUrl(value) ? new URL(value).href : ''; }
export function cleanText(s = '') {
  return String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}
export function getContentLength(value) { return cleanText(value).length; }
export function getReadState(text, threshold = 500) { return getContentLength(text) >= threshold ? 'text' : 'preview'; }
export function newestFirst(a, b) { return (b.date || 0) - (a.date || 0); }
export function detectRegion(value = '') {
  const v = value.toLocaleLowerCase('de');
  return REGIONS.find(r => v.includes(r.toLocaleLowerCase('de'))) || '';
}
export function validSource(source) {
  return !!(source && source.name?.trim() && isSafeUrl(source.url) && source.category && ['rss', 'x'].includes(source.type));
}
export function allowArticleImage(u) { return isSafeUrl(u) && /^https?:$/.test(new URL(u).protocol); }
export function xHandle(url) {
  try {
    const u = new URL(url);
    if (!['x.com','www.x.com','twitter.com','www.twitter.com'].includes(u.hostname.toLowerCase()) || u.protocol !== 'https:') return '';
    const pieces = u.pathname.split('/').filter(Boolean);
    if (pieces.length !== 1 || !/^[A-Za-z0-9_]{1,15}$/.test(pieces[0])) return '';
    return pieces[0];
  } catch { return ''; }
}
export function initialState() { return { sources: [], rejected: [], categories: DEFAULT_CATEGORIES, workerUrl: '', activeCategory: 'region' }; }
export function sanitizeState(st) {
  const fresh = initialState();
  if (!st || typeof st !== 'object') return fresh;
  const categories = Array.isArray(st.categories) ? st.categories.filter(c => c && typeof c.id === 'string' && typeof c.name === 'string').slice(0, 30) : [];
  const sources = Array.isArray(st.sources) ? st.sources.filter(validSource).slice(0, 150) : [];
  return { categories: categories.length ? categories : fresh.categories, sources, rejected: Array.isArray(st.rejected) ? st.rejected.filter(x => typeof x === 'string').slice(0, 100) : [], workerUrl: isSafeUrl(st.workerUrl) ? st.workerUrl : '', activeCategory: typeof st.activeCategory === 'string' ? st.activeCategory : fresh.activeCategory };
}
export function getSuggestions() {
  return [
    { id: 'rss-tagesschau', type: 'rss', name: 'tagesschau.de', url: 'https://www.tagesschau.de/xml/rss2/', category: 'deutschland' },
    { id: 'rss-bbc', type: 'rss', name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'welt' },
    { id: 'rss-nfl', type: 'rss', name: 'ESPN NFL', url: 'https://www.espn.com/espn/rss/nfl/news', category: 'nfl' },
    { id: 'rss-bruehl', type: 'rss', name: 'Rheinische Anzeigenblätter: Brühl', url: 'https://www.rheinische-anzeigenblaetter.de/bruehl/rss', category: 'region', region: 'Brühl' },
    { id: 'rss-weilerswist', type: 'rss', name: 'Rheinische Anzeigenblätter: Weilerswist', url: 'https://www.rheinische-anzeigenblaetter.de/weilerswist/rss', category: 'region', region: 'Weilerswist' },
    { id: 'rss-euskirchen', type: 'rss', name: 'Rheinische Anzeigenblätter: Euskirchen', url: 'https://www.rheinische-anzeigenblaetter.de/euskirchen/rss', category: 'region', region: 'Euskirchen' },
    { id: 'rss-nettersheim', type: 'rss', name: 'Rheinische Anzeigenblätter: Nettersheim', url: 'https://www.rheinische-anzeigenblaetter.de/nettersheim/rss', category: 'region', region: 'Nettersheim' }
  ];
}
export function uniqueArticles(articles) {
  return [...new Map(articles.map(a => [a.link || `${a.source}-${a.title}`, a])).values()].sort(newestFirst);
}
export function previewLabel(article) { return getReadState(article.content) === 'text' ? 'Artikeltext verfügbar' : 'Vorschau – Volltext ggf. nicht verfügbar'; }
export function clip(s, max = 180) { const v = cleanText(s); return v.length <= max ? v : `${v.slice(0, max).trimEnd()}…`; }
