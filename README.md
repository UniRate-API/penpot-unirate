# UniRate currency converter for Penpot

A [Penpot](https://penpot.app) plugin that converts the prices in your selected
text layers to another currency, using live exchange rates from
[UniRate API](https://unirateapi.com).

Handy for pricing pages, app store mockups and checkout screens that you need
to show in several currencies: select the text layers, pick `USD EUR`, click
**Convert selected prices**.

## Install

1. In Penpot press `Ctrl + Alt + P` (Plugin Manager).
2. Paste the manifest URL and install:
   `https://unirate-api.github.io/penpot/manifest.json`
3. Get a free API key at [unirateapi.com](https://unirateapi.com) and paste it
   into the plugin panel. The key is kept in your browser's local storage for
   the plugin page only.

## What it does

- Finds amounts like `1,299.00`, `49`, `0.5` in the selected **text** layers.
- Multiplies them by the current rate and keeps the number of decimals.
- Swaps unambiguous currency symbols (`$`, `€`, `£`, `¥`, `₹`, …) and ISO codes
  written next to amounts (`120 USD` → `110.40 EUR`).
- Other layer types are left alone. Text without numbers is left alone.

## Permissions

Only `content:write` (to rewrite the text of selected layers). The panel calls
`https://api.unirateapi.com/api/rates` directly from your browser; nothing else
is sent anywhere.

## Development

No build step and no dependencies: `plugin/` is served as is.

```sh
node test/test.js                       # offline unit + sandbox tests
LIVE=1 UNIRATE_API_KEY=... node test/test.js   # plus one live rate lookup
```

## License

MIT. Exchange rate data by [UniRate API](https://unirateapi.com).
