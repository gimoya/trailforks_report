'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

// Browser preflight to this host returns 403 with no CORS headers, so the
// page calls this process and the query runs here.
const ES_ENDPOINT = 'https://trailforks.es.us-west-1.aws.found.io/searchv2/_search';
const ES_AUTH = 'Basic ZWxhc3RpYzpNdVp5VGl1RTNRa3AwOTVaTWpHbHdWd3U=';
const PORT = Number(process.env.PORT) || 8765;

const STATIC = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/trailforks-logo-vert_RGB_Dark.png': { file: 'trailforks-logo-vert_RGB_Dark.png', type: 'image/png' },
  '/icons/trail_status_green.svg': { file: 'icons/trail_status_green.svg', type: 'image/svg+xml' },
  '/icons/trail_status_issue.svg': { file: 'icons/trail_status_issue.svg', type: 'image/svg+xml' },
  '/icons/trail_status_issue2.svg': { file: 'icons/trail_status_issue2.svg', type: 'image/svg+xml' },
  '/icons/trail_status_red.svg': { file: 'icons/trail_status_red.svg', type: 'image/svg+xml' },
  '/icons/Trailforks_Icon.svg': { file: 'icons/Trailforks_Icon.svg', type: 'image/svg+xml' },
  '/demo_gif/mobile.gif': { file: 'demo_gif/mobile.gif', type: 'image/gif' },
};

function regionQuery(keyword) {
  return {
    from: 0,
    size: 10,
    query: {
      bool: {
        filter: [{ terms: { type: ['region'] } }],
        should: [
          {
            match: {
              title: { query: keyword, boost: 5 },
            },
          },
          {
            multi_match: {
              query: keyword,
              type: 'bool_prefix',
              fields: ['search', 'search._2gram', 'search._3gram'],
            },
          },
          {
            multi_match: {
              query: keyword,
              type: 'best_fields',
              fields: ['title^4', 'search^2', 'location_search'],
              fuzziness: 'AUTO',
              prefix_length: 1,
              max_expansions: 50,
            },
          },
        ],
        minimum_should_match: 1,
      },
    },
  };
}

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}

async function regionSearch(keyword) {
  const response = await fetch(ES_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: ES_AUTH,
    },
    body: JSON.stringify(regionQuery(keyword)),
  });
  return { status: response.status, text: await response.text() };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (url.pathname === '/api/region-search') {
    const keyword = (url.searchParams.get('q') || '').trim();
    if (!keyword) {
      send(res, 400, JSON.stringify({ error: 'missing q' }), 'application/json; charset=utf-8');
      return;
    }
    try {
      const result = await regionSearch(keyword);
      send(res, result.status, result.text, 'application/json; charset=utf-8');
    } catch (err) {
      send(res, 502, JSON.stringify({ error: err.message }), 'application/json; charset=utf-8');
    }
    return;
  }

  const asset = STATIC[url.pathname];
  if (!asset) {
    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    return;
  }

  fs.readFile(path.join(__dirname, asset.file), (err, data) => {
    if (err) {
      send(res, 500, 'Failed to read ' + asset.file, 'text/plain; charset=utf-8');
      return;
    }
    send(res, 200, data, asset.type);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${PORT}`);
});
