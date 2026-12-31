# Hoe werkt dat?

Elke dag een klein weetje: https://weetjes.wouterbrozius.nl

| Bestand | Wat het doet |
|---|---|
| `index.html` | De app zelf |
| `weetjes.json` | Alle weetjes, met bron en foto. Nederlands is de basis; `en`, `de`, `fr` en `es` zijn de vertalingen, met de antwoorden in dezelfde volgorde. Bij spreekwoorden heeft elke taal een eigen weetje, met eigen `ok` en `bron` |
| `sw.js` | Toont de dagelijkse melding |
| `manifest.json`, `icon-*.png` | Naam en icoon op je beginscherm |
| `worker.js` | De server op Cloudflare: levert de app en verstuurt de meldingen |

## Aanpassen

- **App en weetjes:** de server haalt deze bestanden uit de branch `weetjes-app`. Een push staat dus na ongeveer 5 minuten live.
- **`worker.js`:** dit is een kopie. Een wijziging werkt pas als je de Worker `weetjes` in Cloudflare ook bijwerkt.
- Voeg deze branch niet samen met `main`: daar staat een andere website.

## Instellingen van de Worker

- KV-opslag `SUBS`: de aanmeldingen voor meldingen
- `VAPID_PUBLIC` en het geheim `VAPID_JWK`: de sleutels voor meldingen (staan alleen in Cloudflare)
- Cron `0 6,7 * * *`: de code verstuurt alleen als het in Amsterdam 8 uur is
- Compatibility date `2026-12-01`

Foto's komen van Wikimedia Commons; maker en licentie staan bij elke foto.
