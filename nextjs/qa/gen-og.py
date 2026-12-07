#!/usr/bin/env python3
"""Link-preview images (1200x630 JPEG) for every page and blog post, in the shared Kelin library layout.

One command, from the repo's nextjs/ folder:    python3 qa/gen-og.py      (add "pages" or "blogs" to redo only that family)

Needs the Kelin logo library on this machine (~/Images/Logos, tools in _tools/) and local Chrome: it only
renders images, nothing here builds or serves the site. Output:
  public/og/<key>.jpg      key = the route with "/" turned into "-" ("/courses/ib-weekly-mentoring" -> courses-ib-weekly-mentoring)
  public/og/default.jpg    fallback page card (404 and any route without its own card)
  src/lib/og-manifest.ts   the list of keys that exist, read by src/lib/meta.ts

Pages (/blogs, /courses, /courses/<slug>, /faq, /contact, /teams, /teams/<slug>, /become-mentor) get the page card: logo, the
page's own short title, a short description, the URL. Blog posts (/blogs/<slug>) get the blog card: the post's photo full bleed
with the white logo. The photo per post is in qa/og-photos.json (the post's own cover when it is a photo, otherwise a photo
already used on the site). The home page keeps public/SocialPreview.png and is not made here.

Titles and descriptions come from src/lib/seo-data.ts (and src/content/*.ts for entries newer than that snapshot).
A new blog post needs one line in qa/og-photos.json, a new page needs nothing: run this script and commit public/og/.
The layouts themselves are the library's og_page.py and og_blog.py, imported, not copied. This script only sets lang="ja"
so Chrome picks Japanese glyph shapes, and passes the real route as the URL line.
Override the library location with LOGOS_DIR=/path/to/Logos.
"""
import html, json, os, re, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                      # nextjs/
SLUG = 'ib-mentors'
LOGOS = os.environ.get('LOGOS_DIR', os.path.expanduser('~/Images/Logos'))
sys.path.insert(0, os.path.join(LOGOS, '_tools'))
import og_page, og_blog                          # noqa: E402  (the shared library tools)
from PIL import Image                            # noqa: E402

OUT = os.path.join(ROOT, 'public', 'og')
SUFFIX = re.compile(r'\s*\|\s*IBメンター(\s*(ブログ|コース))?\s*$')
DESC_MAX = 90   # Japanese at 28px is about 32 characters a line: three lines at most


def load_seo():
    s = open(os.path.join(ROOT, 'src/lib/seo-data.ts'), encoding='utf-8').read()
    i = s.index('= {', s.index('export const SEO')) + 2
    return json.loads(s[i:s.rindex('};') + 1])


def short_title(t):
    return SUFFIX.sub('', t or '').strip()


def short_desc(d):
    """Whole sentences up to DESC_MAX characters; if the first one is longer, cut at the last comma that fits."""
    d = (d or '').strip()
    if not d:
        return ''
    out = ''
    for part in re.findall(r'[^。]+。?', d):
        if len(out) + len(part) <= DESC_MAX:
            out += part
        else:
            break
    if out:
        return out
    cut = d[:DESC_MAX]
    k = max(cut.rfind('、'), cut.rfind('，'))
    return (cut[:k] if k > 20 else cut) + '…'


def key_for(path):
    return path.strip('/').replace('/', '-')


def ja(h):
    return h.replace('<!doctype html><html>', '<!doctype html><html lang="ja">', 1)


def render_page(title, desc, path, out):
    b = og_page.BRANDS[SLUG]; esc = html.escape
    url = esc(b['domain'] + ('' if path in ('', '/') else path))
    t = esc(title)
    if '（' in title and len(title) > 14:      # 72px titles hold 14 characters a line: break before the bracket, never inside it
        t = t.replace('（', '<br>（', 1)
    d = re.sub(r'[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+', lambda m: f'<span style="white-space:nowrap">{m.group(0)}</span>', esc(desc))   # keep IB-Mentors on one line
    h = og_page.page(SLUG, t, d, url, 'file://' + og_page.logo_file(SLUG, b), os.path.join(LOGOS, '_tools', 'og', 'fonts'))
    og_page.render(ja(h), out)


def photo_for_card(spec, tmp):
    src = os.path.join(ROOT, 'public', spec['file'])
    crop = spec.get('crop')
    if not crop:
        return src
    im = Image.open(src).convert('RGB'); w, h = im.size
    x, y, cw, ch = crop
    im = im.crop((int(x * w), int(y * h), int((x + cw) * w), int((y + ch) * h)))
    p = os.path.join(tmp, spec['file'].replace('/', '_') + '.jpg'); im.save(p, quality=95); return p


def render_blog(photo, out):
    h = og_blog.page(SLUG, 'file://' + os.path.abspath(photo), 'file://' + og_blog.logo(SLUG))
    og_page.render(ja(h), out)


def main(only=None):
    """only: "pages" or "blogs" renders just that family (the manifest is rebuilt from the files on disk either way)."""
    os.makedirs(OUT, exist_ok=True)
    seo = load_seo()
    photos = json.load(open(os.path.join(HERE, 'og-photos.json'), encoding='utf-8'))
    keys = []
    with tempfile.TemporaryDirectory() as tmp:
        for path, e in seo.items():
            if path in ('/', '/404') or path.startswith('/blogs/'):
                continue
            k = key_for(path)
            if only == 'blogs':
                keys.append(k); continue
            render_page(short_title(e['title']), short_desc(e['description']), path, os.path.join(OUT, k + '.jpg')); keys.append(k); print(k, flush=True)
        for path in [p for p in seo if p.startswith('/blogs/')]:
            slug = path.split('/')[-1]
            if slug not in photos:
                print('NO PHOTO in og-photos.json for', slug, '(falls back to the default page card)'); continue
            k = key_for(path)
            if only != 'pages':
                render_blog(photo_for_card(photos[slug], tmp), os.path.join(OUT, k + '.jpg')); print(k, flush=True)
            keys.append(k)
        if only is None:
            render_page('IBメンター', 'IBを勝ち抜くためのオンラインサービス', '/', os.path.join(OUT, 'default.jpg'))
    keys.sort()
    open(os.path.join(ROOT, 'src/lib/og-manifest.ts'), 'w', encoding='utf-8').write(
        '// Generated by qa/gen-og.py. Do not edit by hand. Keys of the cards that exist in public/og/ (default.jpg is the fallback).\n'
        'export const OG_CARDS: ReadonlySet<string> = new Set([\n' + ''.join(f'  "{k}",\n' for k in keys) + ']);\n')
    print(len(keys), 'cards + default')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
