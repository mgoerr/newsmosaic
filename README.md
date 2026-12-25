# NewsMosaic – RSS-Bilder, In-App-Lesemodus & X-Einbettung

Dies ist eine neue, eigenständig erstellte kostenlose Version der NewsMosaic-PWA. Der Quellcode deiner bisherigen GitHub-Version lag bei der Erstellung **nicht vor**. Daher ist dies keine direkte Änderung des bisherigen Projekts; alte Einstellungen/Quellen werden möglicherweise nicht automatisch übernommen.

## Was funktioniert

- Vier Kategorien: Football/NFL, Welt, Deutschland, Region (Weilerswist, Euskirchen, Nettersheim, Brühl), dazu eigene Rubriken.
- Eigene RSS-/Atom-Feeds und X-Profile hinzufügen/entfernen. Quellenvorschläge sind immer optional.
- RSS-Nachrichten in NewsMosaic mit **Vorschaubild**, sofern das RSS/Atom-Feed eins liefert (media:thumbnail, media:content, enclosure oder img im HTML). Bei Feeds ohne Bild erscheint ein Platzhalter.
- **Lesen ohne Weiterleitung**: Schaltfläche „In der App lesen“ öffnet die enthaltene RSS-Beschreibung oder den vollständigen Feed-Text direkt innerhalb der App. **Nicht jeder Feed bietet den Volltext**. Kurze Auszüge werden als solche kenntlich gemacht. Eine optionale Originalquelle ist separat erreichbar; die App ruft absichtlich keine ggf. urheberrechtlich geschützten vollständigen Webseiten ab.
- X-Profile erhalten die Schaltfläche „Letzte Posts in der App ansehen“; in der App wird das **offizielle Widget von X** mit `tweetLimit: 10` angefragt. Es ist ein interaktives, fremdgesteuertes Widget, **keine garantierte Text-only-Liste**. Ob tatsächlich zehn aktuelle Beiträge angezeigt werden, kann die App ohne bezahlten Zugriff nicht prüfen. X kann Inhalte, Widgets oder den Zugriff einschränken. Es werden keine Posts aus erfundenen oder veralteten Daten ergänzt.
- Keine bezahlten APIs, keine verpflichtenden Abos; kostenloses GitHub Pages Hosting und optional ein kostenloser Cloudflare Worker möglich (Anbieter-Limits beachten).

## Veröffentlichung auf deiner GitHub-Pages-Seite

1. Entpacke die ZIP-Datei.
2. Lade die Dateien **aus dem Hauptordner** ins Wurzelverzeichnis des GitHub-Repositories `mgoerr/newsmosaic`. `index.html` muss direkt in der Dateiliste sichtbar sein. Überschreibe ggf. Dateien mit gleichem Namen.
3. GitHub: **Settings → Pages → Deploy from a branch → main → /(root)**. Das bleibt kostenlos, solange der gewählte Hosting-Tarif kostenlos bleibt.
4. Rufe `https://mgoerr.github.io/newsmosaic/` auf und aktualisiere die Seite nach dem Deployment (ggf. über Safari erneut öffnen). Auf dem iPhone kann die Seite per Safari → Teilen → „Zum Home-Bildschirm“ installiert werden.
5. **Wichtig:** Vor dem Überschreiben eine Kopie deiner alten App-Dateien und Einstellungen aufbewahren. Die neue Version verwendet den lokalen Datenspeicher `newsmosaic-v3`. Sofern deine bisherige App einen anderen Schlüssel verwendet, müssen deine bisherigen Quellen erneut hinzugefügt werden. Import/Export von neuen Einstellungen: **Optionen**.

## RSS-Feeds und CORS

Einige Feeds erlauben direkten Abruf im Browser; viele blockieren ihn wegen CORS. Bei Fehlermeldungen kann ein optionaler **Cloudflare Worker im Free-Tarif** helfen:

1. Erstelle bei Cloudflare ein kostenloses Konto und einen Worker.
2. Kopiere den Inhalt von `worker.js` in den Worker und veröffentliche ihn. Der erlaubte Seiten-Ursprung ist auf `https://mgoerr.github.io` begrenzt.
3. Kopiere die HTTPS-Workeradresse aus Cloudflare.
4. Öffne NewsMosaic → Optionen → RSS-Abruf, füge die Workeradresse ein und speichere.

Wichtig: Der Worker liest öffentliche RSS-/Atom-Feeds, keine Bezahlinhalte und keine Artikelwebseiten. Er erlaubt nur HTTPS-Domains, verhindert Weiterleitungen und limitiert die Dateigröße. Ein öffentlich erreichbarer Worker ist trotzdem nicht gleichbedeutend mit garantiertem Abruf aller Quellen; Provider können weiter blockieren. Den Worker nicht als universellen Proxy verwenden.

## X/Twitter: technische und rechtliche Grenzen

- Die offizielle X-Web-Einbettung (`https://platform.twitter.com/widgets.js`) ist eine mögliche **kostenlose** Einbindung öffentlicher X-Timelines. Die Daten kommen dabei direkt von X. Das Widget zeigt Beiträge normalerweise samt X-Bedienelementen/Branding; es gibt keine freie Textdaten-API für eine garantierte reine Textdarstellung mit genau den letzten zehn Posts.
- Ohne kostenpflichtige X-API und ohne vereinbarte andere Datenlizenz kann die App **keine verlässliche Abfrage der letzten zehn öffentlichen Posts als selbst gestaltete Textkarten mit überprüften Zeitstempeln** bieten. Das Widget versucht, bis zu zehn anzuzeigen; es kann leer bleiben, anders sortieren, Werbung anzeigen oder weniger als zehn Posts liefern. Das Widget ist nicht dasselbe wie eine garantierte X-API-Antwort.
- Laut der X-Entwicklerdokumentation erfolgt API-Lesezugriff im Pay-per-Use-Modell mit vorab gekauften Credits. Temporäre „Free credits“ sind an qualifizierende Käufe oder Aufladungen gebunden und daher **kein dauerhaft kostenfreier API-Zugang**. Quellen: https://github.com/xdevplatform/docs/blob/main/x-api/getting-started/pricing.mdx und https://github.com/xdevplatform/docs/blob/main/x-api/getting-started/free-credits.mdx.
- Die App führt bewusst **kein Scraping oder inoffizielles API-Umgehen** durch, da automatisiertes Abrufen ohne Erlaubnis gegen Plattformregeln verstoßen kann; zudem bestehen Fragen zu Nutzungs- und Urheberrechten. Ein offizielles Widget respektiert die vorgegebene Darstellung und Bedingungen von X, ist aber weiterhin Drittanbietercode. Beim Öffnen der X-Vorschau erfolgt eine Verbindung zu X; dabei können Daten wie IP-Adresse übermittelt werden. Browser-Tracking-Blocker können das Widget verhindern.
- Posts werden weder künstlich erzeugt noch als „aktuell“ gekennzeichnet, wenn das Widget nicht geladen wird.

## Teststatus

34 automatisierte Logik-, Parser- und Worker-Tests wurden ausgeführt. **Kein Live-Test des X-Widgets, der Cloudflare-Ausführung, realer RSS-Endpunkte oder eines echten iPhones** war in der Erstellungsumgebung möglich. Ergebnisse hängen von aktuellen Browser- und Anbieterbedingungen ab.

## Dateiliste

- `index.html`, `style.css`, `app.mjs`, `core.mjs`, `feed.mjs`: PWA-Oberfläche und RSS-/X-Anzeige.
- `manifest.webmanifest`, `sw.js`, `icon.svg`: Installation als Web-App.
- `worker.js`: optionaler Cloudflare-RSS-Worker; **nicht** notwendig für GitHub Pages selbst.
- `core.test.mjs`, `feed.test.mjs`: automatisierte Tests (werden nicht für den Live-Betrieb benötigt).
