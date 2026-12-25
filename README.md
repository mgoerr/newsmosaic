# NewsMosaic – kostenloser iPhone-Newsfeed als PWA

**Keine Abonnements, keine kostenpflichtigen APIs, keine In-App-Käufe, keine laufenden Pflichtkosten.** NewsMosaic besteht aus statischem HTML/CSS/JavaScript. Es werden keine Pakete oder API-Schlüssel für die App benötigt. Die App lässt sich über Safari auf dem iPhone zum Home-Bildschirm hinzufügen.

## Rubriken

1. Football / NFL
2. Weltnachrichten (optional nach Regionen filtern)
3. Deutschland-Nachrichten
4. Regionalnachrichten – **ein gemeinsamer Feed** für Weilerswist, Euskirchen, Nettersheim und Brühl, mit Ortsetikett auf jeder Meldung (und optionalem Ortsfilter). Nicht eindeutig zuordenbare bzw. ortsübergreifende Meldungen tragen „Gesamte Region“.

RSS-Artikel verschiedener **freigegebener** Quellen erscheinen zusammen nach Datum, mit Original-Link. Pro Rubrik kannst du RSS-Quellen oder X-Profile selbst hinzufügen und entfernen. Die lokale Vorschlagsliste wird **erst nach Aktivierung** sichtbar; jeder Vorschlag braucht eine eigene Entscheidung **Hinzufügen** oder **Ablehnen**. Die Ablehnung wird gespeichert. **Anfangs ist keine Quelle aktiv.** Vorschläge stammen aus einem eingebauten Katalog; es gibt keine bezahlte Empfehlungs-KI.

## X/Twitter: bewusst kostenlos, ohne versteckte Gebühr

Ein automatischer, verlässlicher Abruf einzelner X-Posts ist ohne kostenpflichtige bzw. eingeschränkte X-API nicht zugesichert. Darum **gibt es keinen X-Scraper, X-Proxy, kostenpflichtigen X-API-Zugang oder automatisches Einlesen**. Stattdessen kannst du X-Profile in einer Rubrik freigeben und ihre aktuellen Posts über einen kostenlosen Profil-Link im Browser öffnen. **Sie sind keine Einzelpost-Karten im RSS-Newsfeed.** Das ist eine absichtliche, deutlich sichtbare funktionale Einschränkung zugunsten der Kostenfreiheit.

## Kostenlos veröffentlichen und aufs iPhone legen

### Schritt 1: PWA kostenlos hosten (GitHub Pages)

1. Auf GitHub ein kostenloses Konto und ein **öffentliches** Repository, z. B. `newsmosaic`, erstellen.
2. Den **Inhalt dieses Projektordners** (insbesondere `index.html`, `app.js`, `core.js`, `styles.css`, `sw.js`, `manifest.webmanifest` und `assets/`) direkt ins Repository-Stammverzeichnis hochladen.
3. Auf GitHub unter `Settings → Pages → Build and deployment` als Quelle `Deploy from a branch`, Branch `main`, Ordner `/(root)` auswählen und speichern.
4. Die veröffentlichte Seite anschließend über `https://DEIN-NAME.github.io/newsmosaic/` öffnen (Adresse hängt von GitHub-Benutzername und Repository ab). GitHub Pages unterstützt öffentliche Repositorys mit GitHub Free. Kein eigener Domainname nötig.

Quelle: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages

### Schritt 2: RSS-Zugriff (optional, aber empfohlen)

Viele RSS-Websites erlauben keinen Abruf direkt durch fremde Browser (CORS). Für **zuverlässigeren RSS-Abruf**, ohne Geld auszugeben, kann der mitgelieferte Cloudflare Worker als kleiner RSS-Vermittler im **Workers Free**-Tarif installiert werden. Ohne Worker funktioniert die PWA ebenfalls, aber nur RSS-Quellen mit entsprechendem Browserzugriff. Es wird **kein kostenpflichtiger Ersatzdienst** verwendet und eine Überschreitung des Freikontingents kann zur Drosselung bzw. zu Fehlern führen statt kostenlos mehr Leistung zu garantieren.

1. Kostenloses Cloudflare-Konto anlegen und im Dashboard **Workers & Pages → Create Worker** öffnen.
2. Einen Worker namens z. B. `newsmosaic-rss` erstellen und seinen Code durch den gesamten Inhalt von `worker/worker.js` ersetzen.
3. Unter Worker → `Settings → Variables and Secrets` eine **Textvariable** `ALLOWED_ORIGIN` anlegen: `https://DEIN-NAME.github.io` (ohne `/newsmosaic` und ohne `/` am Schluss). Diese Variable muss zur Domain der PWA passen. Alternativ lässt sich mit Wrangler und `worker/wrangler.toml` bereitstellen; auch dort `ALLOWED_ORIGIN` anpassen.
4. Worker bereitstellen, die öffentliche URL kopieren (z. B. `https://newsmosaic-rss.DEIN-NAME.workers.dev`).
5. In der PWA unter `Optionen → Eigener kostenloser RSS-Worker` diese HTTPS-URL eintragen und speichern.
6. In `Vorschläge` die Empfehlungen einschalten, Quellen **einzeln hinzufügen** (oder ablehnen) und im jeweiligen Themenfeed `Aktualisieren` nutzen.

Es ist **kein eigenes kostenpflichtiges Hosting** nötig. Der Worker akzeptiert Browseraufrufe nur von deiner eingetragenen PWA-Origin, prüft die Form der HTTPS-Zieladresse und limitiert XML-Antworten. Die Origin-Prüfung allein ist keine Authentifizierung; technisch versierte Dritte können Browser-Header nachahmen. Der Worker ist daher kein vollständig abgesicherter Proxy: Es können weiterhin Anbieter-/DNS-Risiken bestehen. Für strengere Absicherung wäre eine feste Allowlist von RSS-Hostnamen sinnvoll. Kostenlose Quoten und Produktbedingungen können sich ändern. **Bei Erreichen eines Limits wird nicht auf einen Bezahltarif gewechselt.** Für die zugesagte Kostenfreiheit nur Gratispläne nutzen und niemals kostenpflichtige Angebote aktivieren.

Cloudflare-Preisübersicht: https://developers.cloudflare.com/workers/platform/pricing/

### Schritt 3: PWA zum iPhone-Home-Bildschirm hinzufügen

1. Veröffentlichte HTTPS-Adresse in **Safari auf dem iPhone** öffnen.
2. **Teilen → Zum Home-Bildschirm** auswählen und bestätigen.
3. Das NewsMosaic-Symbol startet die PWA wie eine App. Startoberfläche funktioniert offline, aktuelle Nachrichten benötigen Netz.

Weder der App Store noch eine bezahlte Apple-Developer-Mitgliedschaft sind erforderlich. Der Upload auf die kostenlosen Dienste und die iPhone-Installation werden vom Nutzer einmalig selbst durchgeführt. Es ist derzeit keine öffentliche App-Adresse eingerichtet und keine installierbare App im App Store veröffentlicht.

## Hinweise

- Der Browser speichert die Freigaben, Ablehnungen und Einstellungen lokal (`localStorage`). Wird der Website-Speicher gelöscht, gehen sie verloren. Es gibt kein Konto und keine Synchronisation zwischen Geräten.
- RSS-Artikel erscheinen nur dann, wenn die jeweilige RSS-Quelle erreichbar ist; Google-News-Suchfeeds für lokale Ortsnamen sind von Suchergebnissen abhängig. Regionaletiketten werden aus Überschriften und Beschreibungen und sonst aus dem vom Nutzer angegebenen Ort abgeleitet. Eine falsche Ortszuordnung ist möglich.
- Beim Öffnen von Artikeln oder X-Profilen gelten die Datenschutz- und ggf. Anmeldebedingungen der jeweiligen externen Websites.
- Die App zeigt Artikelüberschriften, Textauszüge und Links; die Nutzung externer RSS-Feeds kann jeweiligen Lizenzbedingungen unterliegen.
- Keine Tracking-Skripte, keine Werbeskripte, keine kostenpflichtigen Webdienste und keine externen JavaScript-Bibliotheken.

## Tests lokal ausführen (optional)

```sh
node --version    # >= 20
npm test
python3 -m http.server 8080
# Browser: http://localhost:8080
```

Das Projekt enthält 16 automatische Tests für Freigaben, Ablehnungen, die vier Rubriken, Ortszuordnung, XML-Worker-Zugriff und Sicherheitsregeln. Die PWA-Dateien sind ohne Build-Prozess direkt unter GitHub Pages verwendbar. Ein tatsächlicher iPhone-Safari-Test war in der Entwicklungsumgebung nicht möglich.
