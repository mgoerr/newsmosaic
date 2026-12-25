import { DEFAULT_CATEGORIES, REGIONS, STORAGE_KEY, initialState, sanitizeState, getSuggestions, isSafeUrl, normalizeUrl, uniqueArticles, previewLabel, clip, xHandle } from './core.mjs';
import { parseFeed, safeArticleFragment } from './feed.mjs';
const $ = id => document.getElementById(id);
let state;
try { state = sanitizeState(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')); } catch { state = initialState(); }
let activeView = 'topics', activeRegion = '', articles = [], errors = [], loaded = false, loading = false, latestRequest = 0;
const node = (tag, cls, text) => { const n = document.createElement(tag); if(cls)n.className=cls; if (text!==undefined)n.textContent=text; return n; };
const save = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); };
function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('visible'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('visible'),3500); }
function showView(view) { activeView=view; document.querySelectorAll('.view').forEach(e => e.hidden = e.id !== view); document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active', b.dataset.view===view)); if(view==='sources') renderSources(); if(view==='suggestions') renderSuggestions(); if(view==='topics') renderTopics(); }
function elementButton(text, cls, click) { const b=node('button',cls,text); b.type='button';b.addEventListener('click',click); return b; }
function catName(id){ return state.categories.find(c=>c.id===id)?.name || id; }
function getCategory() { return state.categories.find(c=>c.id===state.activeCategory) || state.categories[0]; }
function renderTopics(){
  const cat=getCategory(); if(!cat)return;
  $('sectionTitle').textContent=cat.name; $('sectionSubtitle').textContent=cat.subtitle || 'Deine selbst ausgewählten Quellen';
  const chips=$('categories');chips.replaceChildren();
  state.categories.forEach(c=>{ chips.append(elementButton(`${c.icon || '◈'} ${c.name}`,'chip'+(c.id===cat.id?' selected':''),()=>{state.activeCategory=c.id;activeRegion='';save();renderTopics();loadFeeds();})); });
  const regs=$('regions');regs.replaceChildren();regs.hidden=cat.id!=='region';
  if(cat.id==='region')for(const place of ['',...REGIONS])regs.append(elementButton(place || 'Alle Orte','chip'+(activeRegion===place?' selected':''),()=>{activeRegion=place;renderTopics();}));
  renderFeed();
}
function renderFeed(){
  const q=$('search').value.toLocaleLowerCase('de').trim();
  let visible=articles.filter(a=>a.category===getCategory()?.id && (!activeRegion || a.region===activeRegion) && (!q || `${a.title} ${a.description} ${a.source}`.toLocaleLowerCase('de').includes(q)));
  const categoryX=state.sources.filter(s=>s.category===getCategory()?.id && s.type==='x');
  $('feedCount').textContent=`${visible.length} Artikel`;
  const feed=$('feed');feed.replaceChildren();
  // X widgets are kept separate. They do not provide RSS data or reliable per-post timestamps.
  for (const account of categoryX) {
    const card=node('article','source-card x-card');
    card.append(node('div','story-meta','𝕏 · X-ACCOUNT'));
    card.append(node('h3','', account.name));
    card.append(node('p','', 'Offizielle X-Vorschau direkt in NewsMosaic (bis zu 10 Beiträge angefragt). X entscheidet, ob und wie viele Posts tatsächlich erscheinen; keine garantierte Text-only-Darstellung. Beim Laden werden Daten an X übertragen.'));
    const preview=node('div','x-widget');preview.append(node('p','micro','Lade öffentliche Beiträge über X …'));card.append(preview);
    card.append(elementButton('Größer in NewsMosaic ansehen', 'read-btn',()=>openX(account)));
    feed.append(card);
    renderOfficialXPreview(account,preview);

  }
  for(const a of visible){
    const card=node('article','story');
    if(a.image && isSafeUrl(a.image)) {const img=node('img','story-image');img.alt=`Vorschaubild: ${a.title}`;img.src=a.image;img.loading='lazy';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.replaceWith(node('div','story-fallback','NEWSMOSAIC')));card.append(img);}
    else card.append(node('div','story-fallback','NEWSMOSAIC'));
    const body=node('div','story-body');
    const date=a.date ? new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short'}).format(a.date) : 'Datum unbekannt';
    body.append(node('div','story-meta',`${a.source}${a.region?' · '+a.region:''} · ${date}`),node('h3','',a.title),node('p','',clip(a.description || 'Keine Vorschau verfügbar.',220)));
    const foot=node('div','story-foot');foot.append(node('span','',previewLabel(a)));
    foot.append(elementButton('In der App lesen →','read-btn',()=>openReader(a)));
    body.append(foot);card.append(body);feed.append(card);
  }
  if(!visible.length && !categoryX.length) {
    const empty=node('div','empty'); empty.append(node('span','big','◉'));
    empty.append(node('h3','',loading?'Nachrichten werden geladen …':'Noch keine Nachrichten'));
    const count=state.sources.filter(s=>s.category===getCategory()?.id && s.type==='rss').length;
    empty.append(node('p','',loading?'Bitte warten.':count?'Prüfe deine Verbindung, den RSS-Worker und die Filter.':'Füge eine RSS-Quelle hinzu, um hier Nachrichten zu lesen.'));
    feed.append(empty);
  }
  const relevant=errors.filter(e=>e.category===getCategory()?.id);
  $('feedErrors').hidden=!relevant.length;
  $('feedErrors').textContent=relevant.length ? `${relevant.length} Quelle(n) nicht abrufbar: ${relevant.map(e=>`${e.name}: ${e.message}`).join(' · ')}` : '';
}
function openReader(a){
  const body=$('readerBody');body.replaceChildren();
  const wrap=node('article','reader-inner');
  wrap.append(node('div','story-meta',`${a.source}${a.region?' · '+a.region:''}`),node('h1','',a.title));
  wrap.append(node('p','byline',a.date?new Intl.DateTimeFormat('de-DE',{dateStyle:'full',timeStyle:'short'}).format(a.date):'Veröffentlichungszeit unbekannt'));
  if(a.image && isSafeUrl(a.image)){const img=node('img','hero-image');img.src=a.image;img.alt='Artikelbild';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove());wrap.append(img);}
  const content=node('div','article-content');content.append(safeArticleFragment(a.contentHtml));
  wrap.append(content);
  if((a.content || '').length<500){wrap.append(node('div','reader-note','Dieser RSS-Feed liefert nur eine Kurzfassung oder einen kurzen Beitrag. Ein vollständiger Artikeltext ist in der App nicht verfügbar, solange die Quelle ihn nicht im Feed bereitstellt.'));
  } else {wrap.append(node('p','micro','Text aus dem RSS-Feed. Der Originalartikel kann weitere Inhalte enthalten.'));}
  if(a.link && isSafeUrl(a.link)){const ext=node('a','reader-link','Original bei der Quelle öffnen ↗ (optional)');ext.href=a.link;ext.rel='noopener noreferrer';ext.target='_blank';wrap.append(ext);}
  body.append(wrap);$('reader').showModal();
}
let widgetPromise;
const renderedXPreviews = new WeakSet();
async function renderOfficialXPreview(account,host) {
  if(renderedXPreviews.has(host)) return;
  renderedXPreviews.add(host);
  const username=xHandle(account.url);
  if(!username){host.replaceChildren(node('p','micro','Ungültige X-Profiladresse.'));return;}
  try {
    const twttr=await loadOfficialXWidget();
    if(!host.isConnected) return;
    host.replaceChildren();
    const result=await twttr.widgets.createTimeline({sourceType:'profile',screenName:username},host,{theme:'dark',tweetLimit:10,chrome:'noheader nofooter noborders',dnt:true,height:570});
    if(!result) throw new Error('Keine Vorschau');
  } catch {
    if(host.isConnected)host.replaceChildren(node('p','reader-note','X-Vorschau derzeit nicht verfügbar. Es werden keine Posts ersetzt oder erfunden.'));
  }
}
function loadOfficialXWidget() {
  if(widgetPromise)return widgetPromise;
  widgetPromise=new Promise((resolve,reject)=>{
    if(window.twttr?.widgets){resolve(window.twttr);return;}
    const script=document.createElement('script');script.src='https://platform.twitter.com/widgets.js';script.async=true;script.referrerPolicy='no-referrer';script.onload=()=>{let attempts=0;const check=()=>{if(window.twttr?.widgets)resolve(window.twttr);else if(attempts++<30)setTimeout(check,100);else reject(new Error('Widget nicht verfügbar'));};check();};script.onerror=()=>reject(new Error('X-Widget konnte nicht geladen werden'));document.head.append(script);
  }); return widgetPromise;
}
async function openX(account){
  const username=xHandle(account.url);
  const body=$('readerBody');body.replaceChildren();
  const wrap=node('section','reader-inner');
  wrap.append(node('div','story-meta','OFFIZIELLE X-EINBETTUNG'),node('h1','',account.name));
  wrap.append(node('p','reader-note','Bis zu 10 aktuelle öffentliche Beiträge werden bei X angefragt. Ob sie als Text angezeigt werden und wie viele erscheinen, hängt von X, deinen Datenschutzeinstellungen und den Browserbeschränkungen ab. Es werden keine Posts erfunden, zwischengespeichert oder als aktuell ausgegeben. Beim Öffnen kontaktiert die App X direkt.'));
  const host=node('div','x-widget');host.append(node('p','micro','Offizielle X-Vorschau wird geladen …'));wrap.append(host);
  body.append(wrap);$('reader').showModal();
  if(!username){host.replaceChildren(node('p','reader-note','Bitte eine gültige X-Profiladresse verwenden.'));return;}
  try {
    const twttr=await loadOfficialXWidget();
    if(!$('reader').open || !host.isConnected)return;
    host.replaceChildren();
    // Official X embed only; no scraping, proxies or unsupported X APIs.
    const result=await twttr.widgets.createTimeline({sourceType:'profile',screenName:username},host,{theme:'dark',tweetLimit:10,chrome:'noheader nofooter noborders',dnt:true});
    if(!result) throw new Error('Kein eingebetteter Feed verfügbar');
  }catch(e){if(!host.isConnected)return;host.replaceChildren(node('p','reader-note','X konnte keine Vorschau anzeigen. Mögliche Ursachen: blockierte Drittanbieter-Inhalte, nicht öffentliches Konto oder Einschränkungen der X-Einbettung. Es werden keine angeblich aktuellen Posts als Ersatz angezeigt.'));}
}
async function fetchFeed(source,signal){
  if(!isSafeUrl(source.url))throw new Error('Ungültige URL');
  const worker=state.workerUrl.trim();
  const url=worker ? new URL(worker) : new URL(source.url);
  if(worker) url.searchParams.set('url',source.url);
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12500);
  const abort=()=>controller.abort();signal.addEventListener('abort',abort,{once:true});
  try {const r=await fetch(url.href,{signal:controller.signal,headers:{'Accept':'application/rss+xml, application/atom+xml, application/xml, text/xml, */*'}});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const text=await r.text();if(text.length>1_500_000)throw new Error('Feed zu groß');
    return parseFeed(text,source);
  } catch(e) {if(e.name==='AbortError')throw new Error('Zeitüberschreitung');if(e instanceof TypeError) throw new Error('Browserzugriff blockiert (möglicherweise CORS) – RSS-Worker einrichten');throw e;
  } finally {clearTimeout(timer);signal.removeEventListener('abort',abort);}
}
let currentController;
async function loadFeeds(){
  const req=++latestRequest;
  currentController?.abort();currentController=new AbortController();loading=true;errors=[];
  // Do not show stale feed results while different categories are loading.
  articles=[];renderFeed();
  const sources=state.sources.filter(s=>s.type==='rss' && s.category===getCategory()?.id);
  if(!sources.length){loading=false;renderFeed();return;}
  const results=await Promise.allSettled(sources.map(s=>fetchFeed(s,currentController.signal)));
  if(req!==latestRequest)return;
  results.forEach((r,i)=>{if(r.status==='fulfilled')articles.push(...r.value);else if(r.reason?.message!=='Zeitüberschreitung' || !currentController.signal.aborted)errors.push({name:sources[i].name,category:sources[i].category,message:r.reason?.message||'Abruf fehlgeschlagen'});});
  articles=uniqueArticles(articles);loading=false;loaded=true;renderFeed();
}
function renderSources(){const list=$('sourceList');list.replaceChildren();
  if(!state.sources.length){list.append(node('p','empty','Noch keine Quellen hinzugefügt.'));return;}
  for(const s of state.sources){const card=node('article','source-card');card.append(node('h3','',s.name),node('p','',`${s.type.toUpperCase()} · ${catName(s.category)}${s.region?' · '+s.region:''}`),node('p','',s.url));const actions=node('div','actions');
    actions.append(elementButton('Entfernen','danger',()=>{if(!confirm(`Quelle „${s.name}“ entfernen?`))return;state.sources=state.sources.filter(x=>x.id!==s.id);save();renderSources();loadFeeds();}));card.append(actions);list.append(card);}
}
function renderSuggestions(){const list=$('suggestionList');list.replaceChildren();for(const s of getSuggestions()){
  if(state.rejected.includes(s.id) || state.sources.some(x=>x.url===s.url))continue;
  const card=node('article','source-card');card.append(node('h3','',s.name),node('p','',`${catName(s.category)} · RSS · Bitte Quelle selbst prüfen.`),node('p','',s.url));const acts=node('div','actions');
  acts.append(elementButton('＋ Hinzufügen','',()=>{addSource(s);renderSuggestions();toast('Quelle hinzugefügt');}),elementButton('✕ Ablehnen','danger',()=>{state.rejected.push(s.id);save();renderSuggestions();}));card.append(acts);list.append(card);
  }if(!list.children.length)list.append(node('p','empty','Keine weiteren Vorschläge.'));
}
function addSource(s) {const source={id: s.id || globalThis.crypto?.randomUUID?.() || String(Date.now()),name:s.name.trim(),type:s.type,url:normalizeUrl(s.url),category:s.category,region:s.region||''};if(!source.url || state.sources.some(x=>x.url===source.url&&x.category===source.category))return false;state.sources.push(source);save();if(activeView==='topics' && source.category===getCategory()?.id)loadFeeds();return true;}
function openSourceDialog(){const options=$('sourceCategory');options.replaceChildren();for(const c of state.categories){const o=node('option','',c.name);o.value=c.id;options.append(o);}options.value=state.activeCategory;$('sourceError').textContent='';$('sourceForm').reset();options.value=state.activeCategory;$('sourceDialog').showModal();}
$('sourceForm').addEventListener('submit',e=>{e.preventDefault();const url=$('sourceUrl').value.trim(),type=$('sourceType').value;
  if(!isSafeUrl(url)){$('sourceError').textContent='Bitte eine gültige https://-Adresse verwenden.';return;}
  if(type==='x'&&!xHandle(url)){$('sourceError').textContent='Bitte eine Profiladresse wie https://x.com/Accountname eingeben (keinen einzelnen Post).';return;}
  const success=addSource({name:$('sourceName').value,type,url,category:$('sourceCategory').value,region:$('sourceRegion').value});
  if(!success){$('sourceError').textContent='Diese Quelle ist bereits vorhanden oder die Adresse ist ungültig.';return;}
  $('sourceDialog').close();toast('Quelle gespeichert');if(activeView==='sources')renderSources();if(activeView==='topics')renderTopics();});
$('addSource').onclick=$('addSource2').onclick=openSourceDialog;
$('closeSource').onclick=()=>$('sourceDialog').close();$('closeReader').onclick=()=>$('reader').close();
$('refresh').onclick=$('reload').onclick=()=>loadFeeds();
$('search').addEventListener('input',renderFeed);
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
$('workerUrl').value=state.workerUrl;
$('saveWorker').onclick=()=>{const u=$('workerUrl').value.trim();if(u && (!isSafeUrl(u) || new URL(u).protocol!=='https:')){toast('Bitte eine HTTPS-Worker-Adresse eingeben');return;}state.workerUrl=u;save();toast('RSS-Einstellung gespeichert');loadFeeds();};
$('createCategory').onclick=()=>{const name=$('newCategory').value.trim();if(!name||name.length>45 || state.categories.length>=30){toast('Rubrikenname fehlt oder Limit erreicht');return;}if(state.categories.some(c=>c.name.toLowerCase()===name.toLowerCase())){toast('Diese Rubrik existiert bereits');return;}state.categories.push({id:`custom-${Date.now()}`,name,icon:'◈'});save();$('newCategory').value='';renderTopics();toast('Rubrik angelegt');};
$('exportSettings').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=node('a');a.href=url;a.download='newsmosaic-einstellungen.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('importSettings').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>250_000)throw new Error('Datei zu groß');const imported=sanitizeState(JSON.parse(await file.text()));if(!confirm('Aktuelle Einstellungen durch importierte Daten ersetzen?'))return;state=imported;save();$('workerUrl').value=state.workerUrl;activeRegion='';renderTopics();loadFeeds();toast('Einstellungen importiert');}catch(e){toast(`Import fehlgeschlagen: ${e.message}`);}finally{e.target.value='';}};
renderTopics();loadFeeds();
if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
