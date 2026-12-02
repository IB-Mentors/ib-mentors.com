#!/usr/bin/env python3
"""Inject the Microsoft Clarity tag into every mirrored page.

Runs from export.sh on every re-export, so a fresh Framer mirror can never
silently drop it. Same shape as scripts/inject-cf-beacon.py: a marker makes it
idempotent, and it walks the same mirrored pages with the same prune list.

Clarity project "IB Mentors" (zmkb6g5ftn), under the Kelin Studio Clarity login.
The Fifth Room Desk reads it daily through the project's Data Export token.

Gated on the hostname like the Cloudflare beacon: the same HTML is served by
every Vercel preview and by a local `python3 -m http.server`, and none of those
should report as the live site. The tag loads after the page's load event so it
never competes with first paint. Consent: this site loads its GA4 tag without a
consent banner, so Clarity follows the same rule.
"""

import os
import re
import sys

# --- configuration ---------------------------------------------------------
PROJECT_ID = "zmkb6g5ftn"
HOSTS = ("ib-mentors.com", "www.ib-mentors.com")
MARKER = "<!-- Microsoft Clarity (ib-mentors.com) -->"
PRUNE_DIRS = {".git", "node_modules", "scripts", ".github"}
# ---------------------------------------------------------------------------


def head_snippet() -> str:
    hosts = ",".join('"%s"' % h for h in HOSTS)
    return (
        MARKER + "\n"
        "<script>(function(){if([" + hosts + "].indexOf(location.hostname)<0)return;"
        "function go(){(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};"
        't=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;'
        "y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})"
        '(window,document,"clarity","script","' + PROJECT_ID + '");}'
        "if(document.readyState==='complete'){setTimeout(go,0);}"
        "else{window.addEventListener('load',function(){setTimeout(go,0);},{once:true});}"
        "})();</script>\n"
    )


def process(path: str) -> str:
    with open(path, encoding="utf-8") as fh:
        html = fh.read()

    if MARKER in html:
        return "already tagged"

    # Insert after the Cloudflare beacon block (the last measurement injector),
    # else straight after <head>.
    anchor = "<!-- Cloudflare Web Analytics (ib-mentors.com) -->"
    i = html.find(anchor)
    if i != -1:
        j = i + len(anchor)
        while True:
            k = j
            while k < len(html) and html[k] in " \t\r\n":
                k += 1
            if not html.startswith("<script", k):
                break
            end = html.find("</script>", k)
            if end == -1:
                break
            j = end + len("</script>")
        html = html[:j] + "\n" + head_snippet().rstrip("\n") + html[j:]
    else:
        html, n = re.subn(
            r"(<head[^>]*>)", r"\1\n" + head_snippet(), html, count=1, flags=re.IGNORECASE
        )
        if n != 1:
            return "no <head>"

    with open(path, "w", encoding="utf-8") as fh:
        fh.write(html)
    return "tagged"


def iter_html(root="."):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in PRUNE_DIRS]
        for fn in filenames:
            if fn.endswith(".html"):
                yield os.path.join(dirpath, fn)


def main() -> int:
    tagged = skipped = 0
    for path in iter_html("."):
        status = process(path)
        if status == "no <head>":
            skipped += 1
        elif status == "tagged":
            tagged += 1

    print("  Microsoft Clarity (%s) ensured on all pages." % PROJECT_ID)
    if tagged:
        print("    %d page(s) newly tagged." % tagged)
    if skipped:
        print("    %d file(s) skipped (no <head>)." % skipped)
    return 0


if __name__ == "__main__":
    sys.exit(main())
