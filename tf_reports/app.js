function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

async function searchRegion(keyword) {
  const response = await fetch('/api/region-search?q=' + encodeURIComponent(keyword));
  if (!response.ok) {
    throw new Error('Region search failed: ' + response.status);
  }

  const data = await response.json();
  return data.hits.hits.map((hit) => ({
    rid: String(hit._source.id).replace('region-', ''),
    title: hit._source.title,
    permalink: hit._source.permalink,
  }));
}

function renderReportsWidget(rid, opts = {}) {
  currentRid = String(rid);
  // Parameter names and path come from Trailforks widget.js check_widget_reports.
  // /widgets/reports/ is not a view and returns "Invalid widget view!".
  const params = new URLSearchParams({
    rid: rid, // region id
    w: '100%', // px, or 100%
    h: '600', // px
    activitytype: '1', // 0 all, 1 mtb, 2 ebike, 19 gravel, 18 adaptive, 17 fat, 9 horse, 6 hike, 5 trail running, 7 dirtbike, 14 trials, 8 atv, 15 snowmobile, 10 snowshoe, 11 dh ski, 12 bc ski, 13 nordic
    d: '1', // 0 | 1 report description
    c: '1', // 0 | 1 condition
    cl: '1', // 0 | 1 condition label
    p: '1', // 0 | 1 photos
    active: '0', // 1 = each trail's latest report only
    status: selectedStatusParam(), // 1 clear, 2 minor, 3 significant, 4 closed
    count: '25', // 3 | 5 | 10 | 15 | 25
    officialonly: '0', // 1 = official reporters only
    workonly: '0', // 1 = work reports only
    unsanctioned: '0', // 1 = hide unsanctioned trails
    theme: 'light', // light | dark | auto
    logo: '1', // 0 | 1 Trailforks logo
    noheader: '0', // 1 = bare fragment for ajax/curl, breaks this iframe
    // style: 'https://example.com/widget.css', // optional CSS file URL
    ...opts,
  });

  const iframe = document.createElement('iframe');
  iframe.src = 'https://www.trailforks.com/widgets/trailreports/?' + params.toString();
  iframe.width = '100%';
  iframe.height = String(params.get('h')).replace(/px$/i, '');
  iframe.setAttribute('frameborder', '0');
  iframe.title = 'Trailforks region reports';

  document.getElementById('widget-container').replaceChildren(iframe);
}

const input = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const statusEl = document.getElementById('status');
const resultsEl = document.getElementById('results');
const widgetEl = document.getElementById('widget-container');
const statusesEl = document.getElementById('statuses');
let currentRid = null;

function selectedStatusParam() {
  const ids = [...statusesEl.querySelectorAll('button[aria-pressed="true"]')].map((button) => button.dataset.status);
  return `[${ids.join(',')}]`;
}

function markActive(rid) {
  for (const btn of resultsEl.querySelectorAll('button[data-rid]')) {
    btn.classList.toggle('active', btn.dataset.rid === String(rid));
  }
}

async function doSearch() {
  const keyword = input.value.trim();
  if (!keyword) return;

  statusEl.textContent = 'Searching...';
  resultsEl.replaceChildren();
  widgetEl.replaceChildren();

  try {
    const regions = await searchRegion(keyword);

    if (regions.length === 0) {
      statusEl.textContent = 'No region found.';
      return;
    }

    resultsEl.innerHTML = regions
      .map((region) => {
        const rid = escapeHtml(region.rid);
        const title = escapeHtml(region.title);
        return `<button type="button" data-rid="${rid}">${title}</button>`;
      })
      .join('');


    if (regions.length === 1) {
      statusEl.textContent = '1 region found.';
      markActive(regions[0].rid);
      renderReportsWidget(regions[0].rid);
      return;
    }

    statusEl.textContent = `${regions.length} regions found - pick one:`;
  } catch (err) {
    statusEl.textContent = 'Error: ' + err.message;
    console.error(err);
  }
}

resultsEl.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-rid]');
  if (!btn) return;
  renderReportsWidget(btn.dataset.rid);
  resultsEl.replaceChildren();
  statusEl.textContent = '';
});

statusesEl.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-status]');
  if (!btn) return;
  btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
  if (currentRid) renderReportsWidget(currentRid);
});

searchBtn.addEventListener('click', doSearch);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') doSearch();
});
