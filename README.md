# Hoe werkt dat?

Elke dag een klein weetje, in vijf talen: https://weetjes.wouterbrozius.nl

De app draait zonder onderhoud. Zijn alle weetjes geweest, dan begint de rij opnieuw.

## Een weetje toevoegen

Open `weetjes.json` op GitHub (branch `weetjes-app`), klik op het potlood en zet dit onderaan, vóór de laatste `]`. Vergeet de komma na het vorige weetje niet.

```json
{
 "id": "d-egel",
 "t": "Dieren",
 "sinds": "2027-03-15",
 "q": "De vraag?",
 "opts": ["Antwoord A", "Antwoord B", "Antwoord C"],
 "ok": 1,
 "info": "Het antwoord in één zin.",
 "more": "Waarom of hoe, in één of twee zinnen.",
 "bron": { "naam": "Naam van de bron", "url": "https://..." }
}
```

- `ok` telt vanaf 0: `1` is dus het tweede antwoord.
- `sinds` is de datum van vandaag. Het weetje is dan de volgende dag het weetje van de dag.
- `t` is een van: Dieren, Natuur, Lichaam, Techniek, Muziek, Water en kaarten, Geschiedenis, Taal en gewoontes.
- Vertalingen mogen erbij als `en`, `de`, `fr` en `es` (met `q`, `opts`, `info`, `more`, antwoorden in dezelfde volgorde). Zonder vertaling ziet iedereen het Nederlands. Een spreekwoord mag per taal anders zijn, met eigen `ok` en `bron`.

Na het opslaan staat het binnen ongeveer 5 minuten live. GitHub controleert het en mailt je als er iets niet klopt. Is `weetjes.json` kapot, dan blijft de laatste goede versie gewoon werken.

## Bestanden

| Bestand | Wat het doet |
|---|---|
| `index.html` | De app zelf |
| `weetjes.json` | Alle weetjes |
| `sw.js` | De dagelijkse melding, en de app zonder internet |
| `manifest.json`, `icon-*.png` | Naam en icoon op je beginscherm |
| `controle.mjs` | Controleert alles |
| `worker.js`, `wrangler.jsonc` | De server op Cloudflare: levert de app en verstuurt de meldingen |

Een wijziging in `worker.js` werkt pas na `npx wrangler deploy`. De rest gaat vanzelf live.

## Wat moet blijven bestaan

- het domein `wouterbrozius.nl` en het Cloudflare-account
- deze openbare repo en de branch `weetjes-app` (niet samenvoegen met `main`: daar staat een andere website)
- het geheim `VAPID_JWK` in Cloudflare: zonder die sleutel moet iedereen de melding opnieuw aanzetten

## Grenzen

Op het gratis Cloudflare-plan passen 1000 toestellen met meldingen (40 per minuut vanaf 8:00, de laatste om 8:24) en 100.000 verzoeken per dag, samen met je andere sites op dat account.

Foto's komen van Wikimedia Commons; maker en licentie staan bij elke foto.
