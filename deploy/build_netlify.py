"""Export a shareable design preview; never publish the local database or source assets."""
from pathlib import Path
import json
import os
from urllib.parse import urlparse
import hashlib
from html import escape
import re
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.server import Store, BUNDLES


def api_target(mode, origin):
    if mode not in ('static', 'connected'):
        raise ValueError('BCC_HOSTED_MODE must be static or connected.')
    if mode == 'static':
        return None
    parsed = urlparse(origin or '')
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password
            or parsed.query or parsed.fragment or parsed.port is not None
            or parsed.path != '/functions/v1/operations'
            or not parsed.hostname.endswith('.supabase.co')):
        raise ValueError('Set BCC_API_ORIGIN to the HTTPS operations Edge Function URL.')
    return origin.rstrip('/')


OTHER_DIRECTIONS = ['site-b', 'pdp-b', 'editorial-b', 'variant-b', 'pdp-hero-b', 'pages-b', 'signature-b', 'cafe', 'cafe-f', 'cafe-g', 'cafe-pages', 'cafe-f-pages', 'cafe-g-pages', 'cafe-soon', 'cafe-h', 'cafe-i', 'cafe-j']


def release_target(release, site_url):
    """Preview (the default) stays noindex with design tooling. Production is an explicit, deliberate opt-in."""
    if release not in ('preview', 'production'):
        raise ValueError('BCC_RELEASE must be preview or production.')
    if release == 'preview':
        return None
    parsed = urlparse(site_url or '')
    if parsed.scheme != 'https' or not parsed.hostname or parsed.path not in ('', '/') or parsed.query or parsed.fragment:
        raise ValueError('Set BCC_SITE_URL to the production https:// origin before a production release.')
    return site_url.rstrip('/')


# Share previews (owner, 28 Nov 2026). WhatsApp, Instagram and other link previews read the page as it is served and never
# run its scripts, so a product URL that should preview well gets its own copy of the page with the tags written in.
# Each route also needs a rewrite in vercel.json (written to _redirects here). Words: the Content Focus SEO lines.
SHARE = {
    '/omega3-fishoil': {
        'title': 'Omega-3 Fish Oil · 800 mg omega-3 — Body Café Co.',
        'description': '800 mg omega-3 per softgel as triglycerides, with 400 mg EPA and 300 mg DHA, from 1,000 mg anchovy oil. One softgel each morning with food.',
        'image': '/web/media/og/omega-3-fish-oil.jpg', 'width': 1200, 'height': 1200,
        'alt': 'Omega-3 Fish Oil bottle, 60 softgels',
    },
}


def share_page(html, origin, route, s):
    e = lambda t: escape(str(t), quote=True)
    url = origin + route
    tags = ''.join([
        '<meta property="og:type" content="product">\n',
        '<meta property="og:site_name" content="Body Café Co.">\n',
        '<meta property="og:title" content="' + e(s['title']) + '">\n',
        '<meta property="og:description" content="' + e(s['description']) + '">\n',
        '<meta property="og:url" content="' + e(url) + '">\n',
        '<meta property="og:image" content="' + e(origin + s['image']) + '">\n',
        '<meta property="og:image:width" content="' + str(s['width']) + '">\n',
        '<meta property="og:image:height" content="' + str(s['height']) + '">\n',
        '<meta property="og:image:alt" content="' + e(s['alt']) + '">\n',
        '<meta name="twitter:card" content="summary_large_image">\n',
    ])
    page = re.sub(r'<title>[^<]*</title>', lambda m: '<title>' + e(s['title']) + '</title>\n' + tags.rstrip('\n'), html, count=1)
    page = re.sub(r'<meta name="description" content="[^"]*">', lambda m: '<meta name="description" content="' + e(s['description']) + '">', page, count=1)
    if page.count('og:title') != 1:
        raise ValueError('Share tags for ' + route + ' could not be placed.')
    return page


STYLE = re.compile(r'<link rel="stylesheet" href="/web/([\w.-]+\.css)">')
SCRIPT = re.compile(r'<script src="/web/([\w.-]+\.js)"></script>')


# Joined files are kept by browsers for a year under their name. If a browser was ever handed something else under one of
# those names (22 Dec 2026: while a deployment was switching over, a request for a new style sheet was answered with the
# home page, and the browser kept that as the style sheet, so the site showed with no styles), two things put it right:
# NAMES is part of every joined file's name, so raising it gives every file a new address that nobody has a bad copy of;
# and HEAL, placed in the page before the joined files, fetches a file that failed to load afresh (which replaces the
# browser's kept copy) and reloads the page once.
NAMES = '2:'
HEAL = ('<script>function bccHeal(e){try{var u=e.href||e.src,k="bcc-heal:"+u;if(sessionStorage.getItem(k))return;'
        'fetch(u,{cache:"reload"}).then(function(r){var t=r.headers.get("content-type")||"";'
        'if(r.ok&&t.indexOf("text/html")<0){sessionStorage.setItem(k,"1");location.reload()}})}catch(x){}}</script>')


def bundle(html, out):
    """One request instead of many (13 Nov 2026): each run of neighbouring style sheets, and each run of neighbouring
    classic scripts, becomes a single file in web/b/ named by its content, so it can be cached for good. The files, their
    order and what they do are unchanged; the originals stay in web/ for the local preview. A script that opens with
    "use strict" stays on its own, because joined to others it would lose that mode or give it to them."""
    (out / 'web/b').mkdir()

    def write(parts, ext, joiner):
        text = joiner.join(parts)
        name = 'site-' + hashlib.sha256((NAMES + text).encode('utf-8')).hexdigest()[:12] + ext
        (out / 'web/b' / name).write_text(text, encoding='utf-8')
        return '/web/b/' + name

    lines, done, run, kind = html.split('\n'), [], [], None

    def flush():
        nonlocal run, kind
        if len(run) > 1:
            parts = [(out / 'web' / n).read_text(encoding='utf-8') for n in run]
            if kind == 'css':
                for n, t in zip(run, parts):
                    bare = re.sub(r'/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', '', t, flags=re.S)
                    if bare.count('{') != bare.count('}') or '@import' in bare or '@charset' in bare:
                        raise ValueError(n + ' cannot be joined to the other style sheets (unbalanced braces, @import or @charset).')
                done.append('<link rel="stylesheet" href="' + write(parts, '.css', '\n') + '" onerror="bccHeal(this)">')
            else:
                done.append('<script src="' + write(parts, '.js', '\n;\n') + '" onerror="bccHeal(this)"></script>')
        elif run:
            done.append(('<link rel="stylesheet" href="/web/%s">' if kind == 'css' else '<script src="/web/%s"></script>') % run[0])
        run, kind = [], None

    for line in lines:
        css, js = STYLE.fullmatch(line.strip()), SCRIPT.fullmatch(line.strip())
        strict = bool(js) and re.match(r'\s*(?:/\*.*?\*/\s*|//[^\n]*\n\s*)*["\']use strict["\']', (out / 'web' / js.group(1)).read_text(encoding='utf-8'), re.S)
        if css or (js and not strict):
            k = 'css' if css else 'js'
            if kind != k:
                flush()
            kind = k
            run.append((css or js).group(1))
        else:
            flush()
            done.append(line)
    flush()
    first = next((i for i, line in enumerate(done) if 'bccHeal(this)' in line), None)
    if first is not None:
        done.insert(first, HEAL)
    return '\n'.join(done)


def build():
    mode = os.getenv('BCC_HOSTED_MODE', 'static')
    target = api_target(mode, os.getenv('BCC_API_ORIGIN'))
    site = release_target(os.getenv('BCC_RELEASE', 'preview'), os.getenv('BCC_SITE_URL'))
    out = ROOT / 'dist'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir()
    for folder in ['web', 'concepts']:
        shutil.copytree(ROOT / folder, out / folder, ignore=shutil.ignore_patterns('qa', '.DS_Store', '__pycache__'))
    shutil.copytree(ROOT / 'assets/brand', out / 'assets/brand', ignore=shutil.ignore_patterns('.DS_Store'))
    html = (ROOT / 'web/index.html').read_text(encoding='utf-8')
    # Every build carries the static design preview (seed catalogue, never local customer records).
    with tempfile.TemporaryDirectory() as tmp:
        products = Store(Path(tmp) / 'seed.sqlite3').products()
    catalog = {'products': products, 'bundles': BUNDLES, 'flags': {'ingredient_library': True, 'referrals': False, 'amazon_sync': False}, 'preview': True}
    (out / 'web/catalog-preview.json').write_text(json.dumps(catalog), encoding='utf-8')
    shutil.copy2(ROOT / 'deploy/hosted-preview.js', out / 'web/hosted-preview.js')
    if target:
        # Connected: Variant E (Part 2 and its copies) and /ops use the API; connected-runtime.js decides before the preview loads.
        shutil.copy2(ROOT / 'deploy/connected-runtime.js', out / 'web/connected-runtime.js')
        html = html.replace('<script src="/web/homepage.js">', '<script src="/web/connected-runtime.js"></script>\n<script src="/web/hosted-preview.js"></script>\n<script src="/web/homepage.js">')
    else:
        html = html.replace('<script src="/web/homepage.js">', '<script src="/web/hosted-preview.js"></script>\n<script src="/web/homepage.js">')
    if site:
        # Variant E only, no fixtures or design switcher, indexable. Payments and providers are unaffected.
        html = html.replace('<meta name="robots" content="noindex,nofollow">', '<meta name="robots" content="index,follow">\n<meta name="bcc-release" content="production">')
        html = html.replace('<meta name="description" content="Explore seven everyday supplements from Body Café Co. Preview product information, ingredient guides and the lot-report experience.">',
                            '<meta name="description" content="Everyday supplements from Body Café Co., with ingredient guides, clear product details and a lot-record lookup.">')
        # E-only entry: keep the shared E engine (site-eh.js) and E templates/styles; drop variant B.
        # Shared modules (atelier/home-flow) stay loaded.
        html = '\n'.join(line for line in html.split('\n')
                          if not any('/web/' + name + ext + '"' in line for name in OTHER_DIRECTIONS for ext in ('.css', '.js')))
    html = bundle(html, out)
    (out / 'index.html').write_text(html, encoding='utf-8')
    (out / 'web/index.html').write_text(html, encoding='utf-8')
    # The share tags need the address this build is served from: the production URL when one is set, else the site's
    # own production address on Vercel. (bodycafeco.com serves a different site for now, so it is not the default:
    # a share picture pointed there would be a 404.)
    vercel = os.getenv('VERCEL_PROJECT_PRODUCTION_URL', '').strip()
    origin = (site or os.getenv('BCC_SHARE_ORIGIN') or ('https://' + vercel if re.fullmatch(r'[a-z0-9.-]+', vercel) else '')
              or 'https://body-cafe-co-website.vercel.app').rstrip('/')
    for route, s in SHARE.items():
        (out / route.strip('/')).mkdir(parents=True, exist_ok=True)
        (out / route.strip('/') / 'index.html').write_text(share_page(html, origin, route, s), encoding='utf-8')
    feedback = (ROOT / 'web/feedback.html').read_text(encoding='utf-8')
    feedback = feedback.replace('id="theme-feedback"', 'id="theme-feedback" data-submission-mode="netlify"')
    (out / 'feedback').mkdir()
    (out / 'feedback/index.html').write_text(feedback, encoding='utf-8')
    # Keep only one form definition for Netlify's static HTML detection.
    (out / 'web/feedback.html').unlink()
    redirects = ('/api/* ' + target + '/api/:splat 200!\n') if target else ''
    redirects += '/feedback /feedback/index.html 200\n/feedback/ /feedback/index.html 200\n'
    redirects += ''.join(r + ' ' + r + '/index.html 200\n' for r in SHARE)
    redirects += '/web/* /index.html 404\n/assets/* /index.html 404\n/* /index.html 200\n'
    (out / '_redirects').write_text(redirects, encoding='utf-8')
    (out / '_headers').write_text('/web/b/*\n  Cache-Control: public, max-age=31536000, immutable\n/api/*\n  Cache-Control: no-store\n/ops*\n  Cache-Control: no-store\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n  X-Frame-Options: DENY\n  Content-Security-Policy: frame-ancestors \'none\'; base-uri \'self\'; object-src \'none\'\n  Strict-Transport-Security: max-age=31536000\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self)\n', encoding='utf-8')
    if site:
        routes = ['/', '/shop', '/bundles', '/standards', '/about', '/story', '/learn', '/reports', '/help', '/contact',
                  '/policies/shipping', '/policies/returns', '/policies/cancellation', '/policies/privacy', '/policies/terms']
        # Product and guide URLs follow the live catalogue; add them here once the release catalogue is fixed.
        urls = ''.join('  <url><loc>' + site + r + '</loc></url>\n' for r in routes)
        (out / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '</urlset>\n', encoding='utf-8')
        (out / 'robots.txt').write_text('User-agent: *\nDisallow: /ops\nDisallow: /api/\nSitemap: ' + site + '/sitemap.xml\n', encoding='utf-8')
    else:
        (out / 'robots.txt').write_text('User-agent: *\nDisallow: /\n', encoding='utf-8')
    print('Netlify ' + mode + ' ' + ('production' if site else 'preview') + ' build in dist/ (no database, credentials or customer data exported).')


if __name__ == '__main__':
    build()
