"""Write dist-artifact/page.html: the page published as the claude.ai artifact.

Run after `vite build --config vite.artifact.config.ts` (npm run build:artifact does both).
The artifact host wraps the page in its own <!doctype>/<head>/<body>, so this file only holds
the title, the font links, the root element and the scripts: React, ReactDOM and React Router
from pinned CDN builds, then the app bundle as a classic script (it finds its images relative
to its own URL through document.currentScript, which module scripts don't have).
Also writes dist-artifact/test.html, the same page as a full document, for a local check.
"""
import re
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / 'dist-artifact'
built = (DIST / 'index.html').read_text(encoding='utf-8')
app_js = re.search(r'src="\./(assets/index-[^"]+\.js)"', built).group(1)

CDN = [
    'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
    'https://cdn.jsdelivr.net/npm/@remix-run/router@1.23.4/dist/router.umd.min.js',
    'https://cdn.jsdelivr.net/npm/react-router@6.30.6/dist/umd/react-router.production.min.js',
    'https://cdn.jsdelivr.net/npm/react-router-dom@6.30.6/dist/umd/react-router-dom.production.min.js',
]

page = '\n'.join([
    '<title>Rika Stupido</title>',
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..900&family=Inter:wght@400;500;600;700&display=swap">',
    '<style>html, body { background: #f1e9da; color: #2a170c; }</style>',
    '<div id="root"></div>',
    *[f'<script src="{u}"></script>' for u in CDN],
    f'<script src="{app_js}"></script>',
    '',
])
(DIST / 'page.html').write_text(page, encoding='utf-8')
(DIST / 'test.html').write_text(
    '<!doctype html>\n<html lang="hu">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body>\n'
    + page + '</body>\n</html>\n', encoding='utf-8')
print('page.html ->', app_js)
