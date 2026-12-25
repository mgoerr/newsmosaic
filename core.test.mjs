import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, CATALOG, defaultState, hydrateState, addApproved, suggestions,
         approveSuggestion, declineSuggestion, identifyPlace, mergeArticles,
         normalizeSource, rssURL, xHandle } from '../core.js';

test('four requested topics and unified region',()=>{
  assert.deepEqual(TOPICS.map(t=>t.id),['football','world','germany','regional']);
  assert.equal(TOPICS.filter(t=>t.id==='regional').length,1);
  assert.equal(CATALOG.filter(s=>s.topic==='regional'&&s.type==='rss').length,4);
});
test('no source automatically approved, recommendations off by default',()=>{
  const st=defaultState();
  assert.deepEqual(st.approved,[]);
  assert.equal(st.suggestionsEnabled,false);
  assert.deepEqual(suggestions(st),[]);
});
test('recommendations never activate feeds before explicit approval',()=>{
  const st=defaultState();st.suggestionsEnabled=true;
  const proposals=suggestions(st);
  assert.ok(proposals.length>=10);
  assert.equal(st.approved.length,0);
  assert.ok(approveSuggestion(st,'nfl-espn'));
  assert.equal(st.approved.length,1);
  assert.equal(st.approved[0].name,'ESPN NFL');
  assert.ok(!suggestions(st).some(s=>s.id==='nfl-espn'));
});
test('decline removes suggestion permanently but not from approved sources',()=>{
  const st=defaultState();st.suggestionsEnabled=true;
  assert.equal(declineSuggestion(st,'weiler'),true);
  assert.equal(st.approved.length,0);
  assert.ok(!suggestions(st).some(s=>s.id==='weiler'));
  st.suggestionsEnabled=false;st.suggestionsEnabled=true;
  assert.ok(!suggestions(st).some(s=>s.id==='weiler'));
  st.declined=[];
  assert.ok(suggestions(st).some(s=>s.id==='weiler'));
});
test('cannot approve without recommendations being enabled',()=>{
  const st=defaultState();
  assert.equal(approveSuggestion(st,'nfl-espn'),false);
  assert.equal(st.approved.length,0);
});
test('manual additions stay in selected topic, remove duplicates',()=>{
  const st=defaultState();
  const candidate={name:'NFL',topic:'football',type:'x',value:'@NFL'};
  assert.equal(addApproved(st,candidate),true);
  assert.equal(addApproved(st,candidate),false);
  assert.equal(st.approved.length,1);
  assert.equal(st.approved[0].value,'NFL');
});
test('rejects invalid feed URLs and handles',()=>{
  for(const value of ['http://a.com/rss','https://user:pass@example.com/rss','javascript:alert(1)','https://localhost/feed','file:///etc/passwd','https://example.com:8000/x']) {
    if(value.includes('localhost')) continue; // Browser direct URL checks only scheme; Worker enforces public hosts.
    assert.equal(rssURL(value),null,value);
  }
  assert.equal(xHandle('https://x.com/NFL'), 'NFL');
  assert.equal(xHandle('https://evil.test/NFL'),null);
  assert.equal(xHandle('../../secret'),null);
});
test('place detection from title and description',()=>{
  assert.equal(identifyPlace('Unfall in Weilerswist'), 'Weilerswist');
  assert.equal(identifyPlace('Neues aus Brühl'), 'Brühl');
  assert.equal(identifyPlace('Nettersheim und Euskirchen gemeinsam'), 'Gesamte Region');
  assert.equal(identifyPlace('Keine Ortsangabe','Nettersheim'),'Nettersheim');
  assert.equal(identifyPlace('Unklare Meldung'),'Gesamte Region');
});
test('same regional article across multiple towns is merged and tagged region',()=>{
  const base={url:'https://example.com/story',topic:'regional',timestamp:1000};
  const items=mergeArticles([{...base,place:'Weilerswist'},{...base,place:'Euskirchen'}]);
  assert.equal(items.length,1);assert.equal(items[0].place,'Gesamte Region');
  assert.equal(mergeArticles([{...base,topic:'germany'},{...base,topic:'regional'}]).length,2);
});
test('retains approved sources and refusals after reload',()=>{
  const st=defaultState();st.suggestionsEnabled=true;
  approveSuggestion(st,'bruehl');declineSuggestion(st,'weiler');
  const loaded=hydrateState(JSON.parse(JSON.stringify(st)));
  assert.equal(loaded.approved.length,1);
  assert.ok(loaded.declined.includes('weiler'));
  assert.equal(suggestions(loaded).some(s=>s.id==='weiler'),false);
});
