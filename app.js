import { TOPICS, PLACES, REGIONS, CATALOG, defaultState, hydrateState, normalizeSource, addApproved,
  suggestions, approveSuggestion, declineSuggestion, mergeArticles, parseRSS, rssURL, xHandle } from './core.js';

const STORAGE_KEY = 'newsmosaic.pwa.v2';
const root = document.querySelector('#app-content');
const dialog = document.querySelector('#dialog');
const form = document.querySelector('#dialog-form');
const buttons = document.querySelectorAll('.nav-item');
const refreshButton = document.querySelector('#refresh');
const toast = document.querySelector('#toast');
const state = (() => {
  try { return hydrateState(JSON.parse(localStorage.getItem(STORAGE_KEY))); }
  catch { return defaultState(); }
})();
let view = 'topics';
let currentTopic = 'football';
let selectedType = 'all';
let selectedPlace = '';
let search = '';
let allItems = [];
let sourceErrors = new Map();
let loading = false;
let lastUpdate = null;
let refreshID = 0;

const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const nameOf = id => TOPICS.find(t => t.id === id)?.title ?? id;
const persist = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { notify('Speichern im Browser fehlgeschlagen. Bitte Speicherzugriff prüfen.'); return false; } };
const notify = text => {
  toast.textContent = text; toast.classList.add('show');
  clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.remove('show'), 3200);
};
const tag = (text,selected,action,attr='') => `<button class="pill${selected?' active':''}" data-action="${action}" ${attr}>${safe(text)}</button>`;
const backBtn = () => '<button class="mini-button" data-action="back">← Alle Rubriken</button>';
const empty = (title,text,icon='◈') => `<div class="empty"><span class="empty-icon">${icon}</span><h3>${safe(title)}</h3><p>${safe(text)}</p></div>`;
const navTo = (which,topic) => {
  view = which; if (topic) currentTopic = topic;
  selectedType='all'; selectedPlace=''; search='';
  buttons.forEach(b => b.classList.toggle('active', b.dataset.view === (view==='feed'?'topics':view)));
  render(); window.scrollTo({top:0,behavior:'instant'});
};
const count = id => allItems.filter(item=>item.topic===id).length;

function home() {
  return `<section class="content">
  <div class="eyebrow">DEIN PERSÖNLICHER ÜBERBLICK</div>
  <h1 class="headline">Was die Welt<br>bewegt.</h1>
  <p class="lede">NFL, Welt, Deutschland und deine Heimat. Kostenlos, übersichtlich und nur mit Quellen, die du freigibst.</p>
  <div class="section-head"><strong>DEINE RUBRIKEN</strong><small>4 Bereiche</small></div>
  ${TOPICS.map((t,i) => `<button class="topic-card" data-action="open-topic" data-topic="${t.id}">
  <span class="topic-icon${i%2?' aqua':''}">${t.icon}</span>
  <span class="topic-copy"><strong>${safe(t.title)}</strong><small>${safe(t.subtitle)}</small><small> · ${count(t.id)} Beiträge</small></span>
  <span class="chevron">›</span></button>`).join('')}
  <div class="notice">✧ <b>Du hast die Kontrolle:</b> Am Anfang ist keine Quelle aktiv. Unter „Quellen“ fügst du eigene RSS-Feeds hinzu. Empfehlungen sind optional und werden niemals automatisch abonniert.</div>
  </section>`;
}
function articleCard(item) {
  return `<a class="news-card" href="${safe(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Originalartikel öffnen: ${safe(item.title)}">
  ${item.topic==='regional'?`<span class="place-tag">⌖ ${safe(item.place||'Gesamte Region')}</span>`:''}
  <div class="news-head"><span class="rss-dot">◉</span><strong>${safe(item.source)}</strong>
  <time>${item.timestamp?relativeTime(item.timestamp):'ohne Datum'}</time></div>
  <h2 class="news-title">${safe(item.title)}</h2>${item.summary?`<p class="news-summary">${safe(item.summary)}</p>`:''}
  <div class="news-footer"><span>RSS · NACHRICHT</span><span>ORIGINAL ↗</span></div></a>`;
}
function relativeTime(time) {
  const diff = Date.now()-time;
  if (!Number.isFinite(diff)) return 'unbekannt';
  if (diff<0) return new Date(time).toLocaleDateString('de-DE');
  if (diff<3600000) return `${Math.max(1,Math.floor(diff/60000))} Min.`;
  if (diff<86400000) return `${Math.floor(diff/3600000)} Std.`;
  return new Date(time).toLocaleDateString('de-DE',{day:'2-digit',month:'short'});
}
function feed() {
  const topic=TOPICS.find(t=>t.id===currentTopic)??TOPICS[0];
  const sources=state.approved.filter(s=>s.topic===topic.id);
  const xProfiles=sources.filter(s=>s.type==='x');
  const items=allItems.filter(item=>item.topic===topic.id &&
    (!selectedPlace||item.place===selectedPlace) && (selectedType==='all'||item.type===selectedType) &&
    (!search || `${item.title} ${item.summary} ${item.source}`.toLowerCase().includes(search.toLowerCase())) &&
    (topic.id!=='world'||!selectedPlace||item.location===selectedPlace));
  const errors=sources.filter(s=>sourceErrors.has(s.id));
  return `<section class="content">
    ${backBtn()}
    <div class="eyebrow" style="margin-top:24px">${safe(topic.icon)} DEINE NACHRICHTEN</div>
    <h1 class="headline">${safe(topic.title)}</h1><p class="lede">${safe(topic.subtitle)} · ausschließlich freigegebene Quellen</p>
    <div class="button-row"><button class="action" data-action="add-source" data-topic="${topic.id}">+ Quelle hinzufügen</button>
      <button class="action secondary" data-action="reload">↻ Aktualisieren</button></div>
    ${topic.id==='regional'?`<div class="pill-row">${tag('Alle Orte',!selectedPlace,'select-place','data-place=""')}${[...PLACES,'Gesamte Region'].map(p=>tag(p,selectedPlace===p,'select-place',`data-place="${safe(p)}"`)).join('')}</div>`:''}
    ${topic.id==='world'?`<div class="pill-row">${REGIONS.map(p=>tag(p,selectedPlace===(p==='Alle Regionen'?'':p),'select-place',`data-place="${p==='Alle Regionen'?'':safe(p)}"`)).join('')}</div>`:''}
    <div class="pill-row">${tag('Alle Nachrichten',selectedType==='all','select-type','data-type="all"')}${tag('Nur RSS',selectedType==='rss','select-type','data-type="rss"')}</div>
    <input class="text-input" id="feed-search" placeholder="Nachrichten durchsuchen" value="${safe(search)}" aria-label="Nachrichten durchsuchen">
    ${xProfiles.length?`<div class="panel"><div class="label">X / TWITTER · KOSTENLOSE PROFIL-LINKS</div>
      <p class="muted small">X-Posts werden ohne kostenpflichtige API nicht zuverlässig automatisch geladen. Du kannst diese freigegebenen Profile kostenlos direkt öffnen:</p>
      <div class="button-row" style="flex-wrap:wrap">${xProfiles.map(s=>`<a class="action secondary" href="https://x.com/${safe(s.value)}" target="_blank" rel="noopener noreferrer">@${safe(s.value)} ↗</a>`).join('')}</div></div>`:''}
    <div class="section-head"><strong>NEUESTE MELDUNGEN</strong><small>${loading?'Lade …':`${items.length} Artikel${lastUpdate?' · '+relativeTime(lastUpdate):''}`}</small></div>
    ${items.map(articleCard).join('')}
    ${!items.length?empty(loading?'Nachrichten werden geladen …':'Noch keine Nachrichten',
      sources.some(s=>s.type==='rss')?'Prüfe deinen RSS-Abruf, die Verbindung oder die Filter.':'Füge eine RSS-Quelle hinzu oder aktiviere einen vorgeschlagenen RSS-Feed.','◉'):''}
    ${errors.length?`<div class="notice warn"><b>${errors.length} Quelle(n) nicht abrufbar:</b><br>${errors.map(s=>`${safe(s.name)}: ${safe(sourceErrors.get(s.id))}`).join('<br>')}</div>`:''}
  </section>`;
}
function sourcesPage() {
  return `<section class="content"><div class="eyebrow">DEINE AUSWAHL</div><h1 class="headline">Meine Quellen.</h1>
  <p class="lede">Hier stehen nur Quellen, die du persönlich hinzugefügt oder bestätigt hast. Du kannst sie jederzeit wieder entfernen.</p>
  <button class="action full" data-action="add-source">+ Neue RSS- oder X-Quelle</button>
  ${TOPICS.map(t=>`<div class="section-head"><strong>${safe(t.title).toUpperCase()}</strong><small>${state.approved.filter(s=>s.topic===t.id).length} Quellen</small></div>
    <div class="panel">${state.approved.filter(s=>s.topic===t.id).map(s=>`<div class="source-row"><div class="source-main">
       <span class="label">${s.type==='rss'?'RSS':'X · PROFIL-LINK'}${s.location?' · '+safe(s.location):''}</span>
       <strong>${safe(s.name)}</strong><small>${safe(s.type==='x'?'@'+s.value:s.value)}</small>
       </div><div class="source-actions">${s.type==='x'?`<a class="mini-button" href="https://x.com/${safe(s.value)}" target="_blank" rel="noopener noreferrer">Öffnen ↗</a>`:''}
       <button class="mini-button danger" data-action="remove-source" data-id="${safe(s.id)}">Entfernen</button></div></div>`).join('')||'<span class="muted small">Keine Quelle freigegeben</span>'}</div>`).join('')}
    <div class="notice">Es gibt <b>keine kostenpflichtigen X-Integrationen</b>. Du kannst X-Profile speichern und kostenfrei im Browser öffnen; automatisch kommen nur frei zugängliche RSS-Artikel in den Nachrichtenfeed.</div>
  </section>`;
}
function suggestionsPage() {
  const options=suggestions(state);
  return `<section class="content"><div class="eyebrow">FREIWILLIG · OHNE ABONNEMENT</div><h1 class="headline">Du entscheidest.</h1>
  <p class="lede">Passende RSS- und X-Quellen für deine vier Rubriken. Keine neue Quelle wird automatisch aktiviert.</p>
  <div class="panel toggle-line"><label for="suggestions-on"><b>Empfehlungen anzeigen</b><br><small class="muted">Standardmäßig ausgeschaltet</small></label>
     <input type="checkbox" id="suggestions-on" ${state.suggestionsEnabled?'checked':''} aria-label="Quellenempfehlungen aktivieren"></div>
  ${!state.suggestionsEnabled?empty('Empfehlungen ausgeschaltet','Aktiviere die Funktion, wenn du Quellen einzeln prüfen möchtest.','✧'):
    options.length?options.map(s=>`<div class="panel"><span class="label">${safe(nameOf(s.topic))} · ${s.type==='rss'?'RSS':'X-LINK'}${s.location?' · '+safe(s.location):''}</span>
    <h2 class="panel-title">${safe(s.name)}</h2><p class="muted small">${safe(s.reason)}</p>
    <p class="footer-note" style="overflow-wrap:anywhere">${safe(s.type==='x'?'@'+s.value:s.value)}</p>
    <div class="button-row"><button class="action aqua" data-action="approve" data-id="${safe(s.id)}">✓ Hinzufügen</button>
    <button class="action secondary" data-action="decline" data-id="${safe(s.id)}">✕ Ablehnen</button></div></div>`).join(''):
    empty('Keine offenen Vorschläge','Alle passenden Vorschläge sind angenommen oder abgelehnt.','✓')}
  <p class="footer-note">Abgelehnte Vorschläge bleiben ausgeblendet, bis du sie in den Optionen zurücksetzt. Der Vorschlagskatalog wird lokal bereitgestellt; keine persönliche Datenauswertung und keine Gebühren.</p>
  </section>`;
}
function settings() {
  return `<section class="content"><div class="eyebrow">KOSTENFREI · PRIVAT</div><h1 class="headline">Einstellungen.</h1>
   <div class="panel"><h2 class="panel-title">RSS-Abruf</h2><p class="muted small">Einige RSS-Anbieter sperren direkte Browserabrufe (CORS). Optional kannst du dafür einen Cloudflare Worker im kostenlosen Tarif nutzen. Ohne Worker werden Feeds direkt ausprobiert; manche können fehlschlagen.</p>
    <label class="caption" for="worker-url">Eigener kostenloser RSS-Worker (HTTPS)</label>
    <input id="worker-url" class="text-input" value="${safe(state.workerURL)}" placeholder="https://mein-rss.workers.dev" autocapitalize="off" spellcheck="false">
    <button class="action" style="margin-top:12px" data-action="save-worker">Speichern</button>
    <p class="footer-note">Leeres Feld = direkter RSS-Abruf. Der Worker wird separat kostenlos eingerichtet. Freikontingente und Verfügbarkeit können sich ändern. Es werden keine Kosten automatisch ausgelöst.</p></div>
   <div class="panel"><h2 class="panel-title">Quellenempfehlungen</h2><div class="toggle-line"><label for="settings-suggestions">Empfehlungen anzeigen</label><input type="checkbox" id="settings-suggestions" ${state.suggestionsEnabled?'checked':''}></div>
    <button class="action secondary full" style="margin-top:16px" data-action="reset-declined">Abgelehnte Vorschläge zurücksetzen</button></div>
   <div class="panel"><h2 class="panel-title">Kostenloses X/Twitter</h2><p class="muted small">Keine X-API, kein Abo, kein kostenpflichtiges Hosting. In jeder Rubrik kannst du X-Profile freigeben und ihre aktuellen Posts über einen direkten Link kostenlos auf X ansehen. Einzelposts werden aus technischen und lizenzbezogenen Gründen nicht automatisch in den RSS-Feed eingemischt.</p></div>
   <div class="panel"><h2 class="panel-title">Auf dem iPhone installieren</h2><p class="muted small">In Safari die veröffentlichte Seite öffnen, auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen. Die App kostet nichts. Die Oberfläche funktioniert auch offline; aktuelle Meldungen benötigen Internet.</p></div>
   <p class="footer-note">Keine Analysen, Werbetracker, In-App-Käufe oder kostenpflichtigen API-Schlüssel. Quellen und Einstellungen werden nur in diesem Browser gespeichert. NewsMosaic · PWA 1.0</p>
  </section>`;
}
function render() {
  root.innerHTML = view==='topics'?home():view==='feed'?feed():view==='sources'?sourcesPage():view==='suggestions'?suggestionsPage():settings();
  refreshButton.disabled=loading;
}

function showForm(title,fields,onSubmit,information='') {
  form.innerHTML=`<h2>${safe(title)}</h2>${information?`<p class="muted small">${safe(information)}</p>`:''}
   ${fields.map(f=>`<label class="caption" for="dlg-${safe(f.name)}">${safe(f.label)}</label>${f.choices?
      `<select class="text-input" id="dlg-${safe(f.name)}" name="${safe(f.name)}">${f.choices.map(c=>`<option value="${safe(c.value)}" ${c.value===f.value?'selected':''}>${safe(c.label)}</option>`).join('')}</select>`:
      `<input class="text-input" id="dlg-${safe(f.name)}" name="${safe(f.name)}" value="${safe(f.value??'')}" placeholder="${safe(f.placeholder??'')}" ${f.required?'required':''} autocomplete="off" spellcheck="false">`}`).join('')}
   <div class="dialog-buttons"><button class="action secondary" type="button" data-action="cancel-dialog">Abbrechen</button><button type="submit" class="action">Hinzufügen</button></div>`;
  form.onsubmit=e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(form));
    const result=onSubmit(values);
    if (result === true) { dialog.close(); render(); }
  };
  dialog.showModal();
}
function sourceForm(topic='football') {
  showForm('Neue Quelle',[
    {name:'name',label:'Anzeigename',required:true,placeholder:'z. B. Tagesschau'},
    {name:'type',label:'Quellentyp',choices:[{value:'rss',label:'RSS – aktuelle Artikel im Feed'},{value:'x',label:'X – kostenloser Link zum Profil'}]},
    {name:'value',label:'RSS-Adresse (HTTPS) oder X-Benutzername',required:true,placeholder:'https://… oder @NFL'},
    {name:'topic',label:'Rubrik',value:topic,choices:TOPICS.map(t=>({value:t.id,label:t.title}))},
    {name:'location',label:'Ort (nur Regional) bzw. Weltregion',choices:[{value:'',label:'Gesamte Region / nicht zugeordnet'},...PLACES.map(p=>({value:p,label:p})),...REGIONS.slice(1).map(p=>({value:p,label:p}))]}
  ], values=>{
    const source=normalizeSource({...values,id:crypto.randomUUID()});
    if (!source) { notify('Bitte Name, Rubrik und gültige HTTPS-RSS-URL bzw. X-Handle prüfen.'); return false; }
    if (!addApproved(state,source)) { notify('Diese Quelle ist bereits freigegeben oder ungültig.'); return false; }
    persist(); notify(`${source.name} hinzugefügt`); void loadFeeds(); return true;
  },'RSS-Artikel werden automatisch geladen. X-Profile werden kostenlos als Link geöffnet (keine kostenpflichtige X-API).');
}

async function fetchFeed(src,workerURL) {
  const directURL=rssURL(src.value);
  if (!directURL) throw new Error('Ungültige RSS-URL');
  let target=directURL;
  if (workerURL) {
    const base=rssURL(workerURL);
    if (!base) throw new Error('Ungültige Worker-URL');
    const u=new URL(base); u.pathname=u.pathname.replace(/\/$/,'')+'/rss';
    u.search=new URLSearchParams({url:directURL}).toString(); target=u.href;
  }
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),14000);
  try {
    const response=await fetch(target,{signal:controller.signal,cache:'no-store'});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text=await response.text();
    if (text.length>5_000_000) throw new Error('RSS-Antwort zu groß');
    return parseRSS(text,src);
  } catch (error) {
    if (error.name==='AbortError') throw new Error('Zeitüberschreitung');
    if (error instanceof TypeError && !workerURL) throw new Error('RSS-Browserzugriff blockiert (CORS). Kostenlosen RSS-Worker einrichten.');
    throw error;
  } finally { clearTimeout(timer); }
}
async function loadFeeds() {
  const current=++refreshID;
  loading=true; sourceErrors=new Map(); render();
  const sources=state.approved.filter(s=>s.type==='rss');
  const worker=state.workerURL;
  const results=await Promise.all(sources.map(async src=>{
    try { return { src,items:await fetchFeed(src,worker) }; }
    catch (error) { return {src,error:error.message||String(error)}; }
  }));
  if (refreshID!==current) return;
  sourceErrors=new Map(results.filter(r=>r.error).map(r=>[r.src.id,r.error]));
  // Only sources still approved after the request was sent may enter the feed.
  const valid=new Set(state.approved.filter(s=>s.type==='rss').map(s=>s.id));
  allItems=mergeArticles(results.filter(r=>!r.error&&valid.has(r.src.id)).flatMap(r=>r.items));
  lastUpdate=Date.now(); loading=false; render();
}

root.addEventListener('click', e=>{
  const btn=e.target.closest('[data-action]'); if(!btn) return;
  const {action,topic,id,place,type}=btn.dataset;
  if (action==='open-topic') navTo('feed',topic);
  if (action==='back') navTo('topics');
  if (action==='add-source') sourceForm(topic||currentTopic);
  if (action==='reload') void loadFeeds();
  if (action==='select-place'){selectedPlace=place||'';render();}
  if (action==='select-type'){selectedType=type;render();}
  if (action==='approve') {if(approveSuggestion(state,id)){persist();notify('Quelle ausdrücklich hinzugefügt');void loadFeeds();}render();}
  if (action==='decline') {if(declineSuggestion(state,id)){persist();notify('Quelle abgelehnt');}render();}
  if (action==='remove-source') {
    const src=state.approved.find(s=>s.id===id);
    if (src && confirm(`„${src.name}“ wirklich entfernen?`)){
      state.approved=state.approved.filter(s=>s.id!==id);persist();void loadFeeds();notify('Quelle entfernt');
    }
  }
  if (action==='save-worker') {
    const value=document.querySelector('#worker-url').value.trim();
    if (value && !rssURL(value)) {notify('Bitte gültige HTTPS-Worker-Adresse eingeben.');return;}
    state.workerURL=value;persist();notify('RSS-Einstellung gespeichert');void loadFeeds();
  }
  if (action==='reset-declined') {state.declined=[];persist();notify('Abgelehnte Vorschläge zurückgesetzt');render();}
});
root.addEventListener('change',e=>{
  if(e.target.id==='suggestions-on'||e.target.id==='settings-suggestions'){
    state.suggestionsEnabled=e.target.checked;persist();render();
  }
});
root.addEventListener('input',e=>{
  if(e.target.id==='feed-search'){
    search=e.target.value;
    const sel=e.target.selectionStart;
    render();
    const input=document.querySelector('#feed-search');input.focus();input.setSelectionRange(sel,sel);
  }
});
form.addEventListener('click',e=>{if(e.target.closest('[data-action="cancel-dialog"]'))dialog.close();});
buttons.forEach(b=>b.addEventListener('click',()=>navTo(b.dataset.view)));
refreshButton.addEventListener('click',()=>void loadFeeds());
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();void loadFeeds();
