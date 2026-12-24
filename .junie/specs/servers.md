# Spec: sw.js and serve.js

Written by Claude Code from the first version of the game. Junie writes the files from this page.

## sw.js: the service worker
A classic script (no import or export). Network first, so updates appear at once; the cached copy keeps the booth running with no Wi-Fi.

- Cache name: `event-horizon-5`.
- Files to keep, in this order: `./`, `index.html`, `crowd.html`, `style.css`, `icon.svg`, then `src/<name>.js` for the names main, crowd, game, physics, render, shaders, figures, glass, light, play, cards, title, end, font, lines, particles, cine, scene, hud, audio, board (21 names, 26 entries together).
- `install`: waitUntil a promise that opens the cache, then addAll of the list in one call, then calls skipWaiting(). Nothing is caught: a failed addAll rejects and skipWaiting is not called.
- `activate`: waitUntil a promise that reads caches.keys(), deletes at the same time every cache whose name starts with `event-horizon` and is not the present name (others are left alone), and after all deletions calls clients.claim().
- `fetch`: return without respondWith when the method is not GET, or when the origin of the request's URL is not location.origin. Otherwise respondWith a promise:
  - fetch(e.request), passing the request object itself and nothing else.
  - When the response is ok: clone it at once, then, without waiting, open the cache and put the request object and the clone. The put is not awaited, and is not wrapped in waitUntil or a catch. A response that is not ok is not stored. Either way return the original response.
  - When the fetch chain rejects: caches.match(e.request, { ignoreSearch: true }) (the global caches.match, over all caches). Its result is returned as it is, even undefined.
- Register the three listeners with the global addEventListener, in the order install, activate, fetch.

## serve.js: a tiny static server
ES module, Node built-ins only. Usage: `node serve.js [port]`; the port is the first argument as a number, or 8777 when it is missing or empty.

- Root: the folder of serve.js itself, as a path that ends with the separator (from the URL `.` relative to import.meta.url).
- Listens on 127.0.0.1 only. When listening, logs one message of two lines:
  - `Game:         http://localhost:<port>/` (nine spaces after "Game:")
  - `Crowd screen: http://localhost:<port>/crowd.html`
- For every request, whatever its method (GET, HEAD, POST are treated alike), inside one try:
  1. path = decodeURIComponent of the pathname of new URL(request.url, 'http://x'). A path that ends with `/` gets `index.html` added.
  2. file = normalize(join(root, path)).
  3. Refuse (go to the 404) when file does not start with root, or when any part of the rest of file after root, split at the platform's separator, starts with a dot.
  4. Read the whole file. No streaming, ranges, etags or content-length of its own.
  5. writeHead 200 with exactly two headers: content-type by extension, and cache-control `no-cache`. Then end with the bytes.
- Types, exactly these and without a charset: .html text/html · .js text/javascript · .css text/css · .json application/json · .svg image/svg+xml · anything else (also upper-case extensions) application/octet-stream.
- Whatever fails in that try (bad escapes, missing file, a folder, a refusal): writeHead 404 with no headers, and the body `Not found`.
