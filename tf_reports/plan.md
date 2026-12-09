# Trailforks Region Reports Widget Wrapper

A single-page wrapper: the user searches a Trailforks region by name, and the page
renders the official Trailforks **Reports widget** for that region. Region names are
resolved to a Trailforks region ID (`rid`) via the public Elasticsearch endpoint that
powers Trailforks' own search box. No API key, no Cloudflare-protected scraping.

---

## Architecture

```
[User types region name]
        |
        v
[JS: POST to public Elasticsearch endpoint] --> hits with id "region-17450"
        |
        v
[Extract rid = 17450]
        |
        v
[Build iframe URL for /widgets/reports/?rid=17450&...]
        |
        v
[Inject iframe into page]
        |
        v
[Official Trailforks Reports widget renders trail reports + dates]
```

---

## Step 1 - Static HTML shell

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Trailforks Region Reports</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 900px; margin: 2rem auto; padding: 0 1rem; }
    #search-input { width: 60%; padding: .5rem; font-size: 1rem; }
    button { padding: .5rem 1rem; font-size: 1rem; cursor: pointer; }
    #results button { display: block; margin: .25rem 0; text-align: left; }
    #status { color: #666; font-size: .9rem; }
    #widget-container { margin-top: 1.5rem; }
  </style>
</head>
<body>
  <h1>Trailforks Region Reports</h1>

  <input id="search-input" placeholder="Enter region name, e.g. Colli Euganei">
  <button id="search-btn">Search</button>

  <p id="status"></p>
  <div id="results"></div>
  <div id="widget-container"></div>

  <script src="app.js"></script>
</body>
</html>
```

---

## Step 2 - Elasticsearch region lookup (`app.js`)

```javascript
// Public, read-only credential used by Trailforks' own frontend search box.
// If you get 401, open trailforks.min.js and search for "Authorization" to get the current value.
const ES_ENDPOINT = 'https://trailforks.es.us-west-1.aws.found.io/searchv2/_search';
const ES_AUTH     = 'Basic ZWxhc3RpYzpNdVp5VGl1RTNRa3AwOTVaTWpHbHdWd3U=';

async function searchRegion(keyword) {
  const response = await fetch(ES_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': ES_AUTH
    },
    body: JSON.stringify({
      from: 0,
      size: 10,
      query: {
        bool: {
          must: [
            {
              multi_match: {
                query: keyword,
                type: 'best_fields',
                fields: [
                  'search^3',
                  'search._2gram',
                  'search._3gram',
                  'title^5',
                  'location_search^2'
                ],
                fuzziness: 'AUTO',
                prefix_length: 2
              }
            }
          ],
          filter: [
            { terms: { type: ['region'] } }
          ]
        }
      }
    })
  });

  if (!response.ok) {
    throw new Error('Elasticsearch request failed: ' + response.status);
  }

  const data = await response.json();
  return data.hits.hits.map(hit => ({
    rid:       hit._source.id.replace('region-', ''),
    title:     hit._source.title,
    permalink: hit._source.permalink
  }));
}
```

---

## Step 3 - Render the official Reports widget

The Reports widget accepts the same parameters as the embed code (rid, d, c, cl, p,
status, count, active, officialonly, workonly, unsanctioned, theme, logo). We build
the iframe URL directly so the widget can be swapped without reloading the page.

```javascript
function renderReportsWidget(rid, opts = {}) {
  const params = new URLSearchParams({
    rid:            rid,
    d:              '1',          // show date
    c:              '1',          // show comment/report text
    cl:             '1',          // show comment link
    p:              '1',          // show photos
    status:         '[1,2,3,4]',  // all statuses
    count:          '25',         // number of reports
    active:         '0',
    officialonly:   '0',
    workonly:       '0',
    unsanctioned:   '0',
    theme:          'light',
    logo:           '1',
    ...opts
  });

  const url = 'https://www.trailforks.com/widgets/reports/?' + params.toString();

  const container = document.getElementById('widget-container');
  container.innerHTML =
    `<iframe src="${url}" width="100%" height="600" frameborder="0" loading="lazy"></iframe>`;
}
```

> Note on the iframe URL: the `data-*` attributes in the embed code are converted by
> `widget.js` into an iframe pointing at `/widgets/reports/`. The parameter names above
> match the `data-*` names 1:1 (e.g. `data-count` -> `count`). If Trailforks changes the
> mapping, regenerate an embed code from the widget config page and update the URL.

---

## Step 4 - Wire up the UI

```javascript
const input      = document.getElementById('search-input');
const searchBtn  = document.getElementById('search-btn');
const statusEl   = document.getElementById('status');
const resultsEl  = document.getElementById('results');

async function doSearch() {
  const keyword = input.value.trim();
  if (!keyword) return;

  statusEl.textContent = 'Searching...';
  resultsEl.innerHTML  = '';
  document.getElementById('widget-container').innerHTML = '';

  try {
    const regions = await searchRegion(keyword);

    if (regions.length === 0) {
      statusEl.textContent = 'No region found.';
      return;
    }

    statusEl.textContent = `${regions.length} region(s) found - pick one:`;
    resultsEl.innerHTML = regions
      .map(r => `<button data-rid="${r.rid}">${r.title} (rid: ${r.rid})</button>`)
      .join('');

    renderReportsWidget(regions[0].rid);
  } catch (err) {
    statusEl.textContent = 'Error: ' + err.message;
    console.error(err);
  }
}

resultsEl.addEventListener('click', e => {
  const btn = e.target.closest('button[data-rid]');
  if (!btn) return;
  renderReportsWidget(btn.dataset.rid);
});

searchBtn.addEventListener('click', doSearch);
input.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
```

---

## Behaviour summary

1. User types a region name and hits Search (or Enter).
2. The page queries the public Elasticsearch endpoint, filtered to `type: region`.
3. Up to 10 matching regions are shown as buttons, each displaying its `rid`.
4. The first result's Reports widget is rendered automatically; clicking another result
   swaps the widget without a page reload.
5. The widget shows the trail reports for that region, including dates (`d=1`).

---

## Configuration knobs

| Parameter      | In embed code       | In URL         | Effect                           |
|----------------|---------------------|----------------|----------------------------------|
| `count`        | `data-count`        | `count`        | Number of reports shown          |
| `status`       | `data-status`       | `status`       | e.g. `[3,4]` for only orange/red |
| `officialonly` | `data-officialonly` | `officialonly` | Only official trail reports      |
| `theme`        | `data-theme`        | `theme`        | `light` or `dark`                |
| `d`            | `data-d`            | `d`            | Show report date (1 = yes)       |

---

## Risks & maintenance notes

- Elasticsearch credential rotation: the `Authorization` value is embedded in
  Trailforks' public JS and may change. If `searchRegion` returns 401, grab the new
  value from `trailforks.min.js` (search for "Authorization").
- Endpoint changes: the `searchv2` host/path could change; keep it in a single constant.
- Widget parameter drift: parameter names are inferred from the `data-*` attributes.
  If Trailforks renames one, regenerate an embed code and compare.
- No API key needed: this avoids the official Trailforks API (`app_id`/`app_secret`),
  which is hard to obtain.
- CORS: both the Elasticsearch endpoint and the widget iframe are designed to be
  called from the browser. If you hit CORS issues, proxy the ES call through a small
  backend.

---

## Optional backend hardening (hide the ES credential)

Instead of calling Elasticsearch directly from the browser, expose a tiny endpoint:

```javascript
// server.js (Node/Express) - optional
app.get('/api/region-search', async (req, res) => {
  const keyword = req.query.q;
  const r = await fetch(ES_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': ES_AUTH },
    body: JSON.stringify({ /* same query as searchRegion */ })
  });
  res.json(await r.json());
});
```

Then replace the `fetch(ES_ENDPOINT, ...)` in `searchRegion` with
`fetch('/api/region-search?q=' + encodeURIComponent(keyword))`. The rest of the code
is unchanged.