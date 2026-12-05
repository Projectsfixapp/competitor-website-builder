#!/usr/bin/env python3
"""cwb-motor Sammler: holt fuer Jobs mit status=neu die alte Kundenseite (Seiten, CSS, alle Bilder in
Originalgroesse) und die Mitbewerber-Seiten (Text) nach __JOB__/quellen und setzt status=wartet.
Hat Internet, aber keine Zugangsdaten. Nur oeffentliche Adressen (SSRF-Schutz)."""
import hashlib, html, io, ipaddress, json, os, re, socket, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    Image = None

JOBS = os.environ.get("JOBS", "/jobs")
UA = "Mozilla/5.0 (compatible; cwb-sammler/1.0)"
MAX_SEITEN_EIGEN, MAX_SEITEN_MB, MAX_BILDER = 40, 6, 200
MAX_BYTES = 15 * 1024 * 1024


def log(*a):
    print(time.strftime("[%Y-%m-%dT%H:%M:%SZ]", time.gmtime()), *a, flush=True)


def oeffentlich(url):
    p = urllib.parse.urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        return False
    if p.port not in (None, 80, 443):
        return False
    try:
        for info in socket.getaddrinfo(p.hostname, None):
            ip = ipaddress.ip_address(info[4][0])
            if not ip.is_global:
                return False
    except OSError:
        return False
    return True


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def holen(url, max_bytes=MAX_BYTES):
    """GET mit einzeln geprueften Weiterleitungen. Liefert (endurl, content_type, bytes) oder None."""
    for _ in range(6):
        if not oeffentlich(url):
            return None
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
        try:
            with OPENER.open(req, timeout=25) as r:
                data = r.read(max_bytes + 1)
                if len(data) > max_bytes:
                    return None
                return r.geturl(), r.headers.get("Content-Type", ""), data
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308) and e.headers.get("Location"):
                url = urllib.parse.urljoin(url, e.headers["Location"])
                continue
            return None
        except Exception:
            return None
    return None


class Sammel(HTMLParser):
    def __init__(self, basis):
        super().__init__(convert_charrefs=True)
        self.basis, self.links, self.bilder, self.css, self.text = basis, [], [], [], []
        self._skip = 0

    def _abs(self, u):
        return urllib.parse.urljoin(self.basis, html.unescape(u.strip())) if u else None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style", "noscript"):
            self._skip += 1
        if tag == "a" and a.get("href"):
            self.links.append(self._abs(a["href"]))
        if tag == "link":
            rel = (a.get("rel") or "").lower()
            if "stylesheet" in rel and a.get("href"):
                self.css.append(self._abs(a["href"]))
            if "icon" in rel and a.get("href"):
                self.bilder.append((self._abs(a["href"]), "icon"))
        if tag == "meta" and (a.get("property") or a.get("name") or "").lower() in ("og:image", "twitter:image"):
            if a.get("content"):
                self.bilder.append((self._abs(a["content"]), "og"))
        if tag in ("img", "source"):
            alt = a.get("alt") or ""
            for k in ("src", "data-src", "data-lazy-src", "data-original"):
                if a.get(k):
                    self.bilder.append((self._abs(a[k]), alt))
            for k in ("srcset", "data-srcset"):
                if a.get(k):
                    for teil in a[k].split(","):
                        u = teil.strip().split(" ")[0]
                        if u:
                            self.bilder.append((self._abs(u), alt))
        stil = a.get("style") or ""
        for u in re.findall(r"url\(['\"]?([^'\")]+)", stil):
            self.bilder.append((self._abs(u), "css-inline"))

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self._skip:
            self._skip -= 1

    def handle_data(self, d):
        if not self._skip and d.strip():
            self.text.append(d.strip())


def crawlen(start, max_seiten, ziel, mit_bildern):
    os.makedirs(ziel, exist_ok=True)
    host = urllib.parse.urlparse(start).hostname
    offen, gesehen, seiten, bilder, css_urls = [start], set(), [], {}, set()
    while offen and len(seiten) < max_seiten:
        url = urllib.parse.urldefrag(offen.pop(0))[0]
        if url in gesehen:
            continue
        gesehen.add(url)
        r = holen(url, 5 * 1024 * 1024)
        if not r or "html" not in r[1]:
            continue
        end, _, data = r
        if urllib.parse.urlparse(end).hostname != host:
            continue
        roh = data.decode("utf-8", "replace")
        p = Sammel(end)
        try:
            p.feed(roh)
        except Exception:
            pass
        n = len(seiten) + 1
        with open(f"{ziel}/seite-{n:02d}.html", "w", encoding="utf-8") as f:
            f.write(roh)
        with open(f"{ziel}/seite-{n:02d}.txt", "w", encoding="utf-8") as f:
            f.write(f"URL: {end}\n\n" + "\n".join(p.text))
        seiten.append({"nr": n, "url": end})
        for l in p.links:
            if l and urllib.parse.urlparse(l).hostname == host and not re.search(r"\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?)$", l, re.I):
                offen.append(l)
        if mit_bildern:
            for u, alt in p.bilder:
                if u and u.startswith("http"):
                    bilder.setdefault(u, {"alt": set(), "seiten": set()})
                    bilder[u]["alt"].add(alt)
                    bilder[u]["seiten"].add(end)
            css_urls.update(c for c in p.css if c)
    return seiten, bilder, css_urls


def bilder_laden(bilder, css_urls, ziel):
    os.makedirs(f"{ziel}/css", exist_ok=True)
    for i, u in enumerate(sorted(css_urls)[:30]):
        r = holen(u, 3 * 1024 * 1024)
        if not r:
            continue
        txt = r[2].decode("utf-8", "replace")
        with open(f"{ziel}/css/{i:02d}.css", "w", encoding="utf-8") as f:
            f.write(f"/* {r[0]} */\n" + txt)
        for b in re.findall(r"url\(['\"]?([^'\")]+)", txt):
            if not b.startswith("data:"):
                bilder.setdefault(urllib.parse.urljoin(r[0], b), {"alt": {"css"}, "seiten": {r[0]}})
    os.makedirs(f"{ziel}/bilder", exist_ok=True)
    index = []
    for u, meta in list(bilder.items())[:MAX_BILDER]:
        r = holen(u)
        if not r:
            continue
        data = r[2]
        name = os.path.basename(urllib.parse.urlparse(r[0]).path) or "bild"
        name = re.sub(r"[^A-Za-z0-9._-]", "_", name)[-80:]
        datei = f"{hashlib.sha1(u.encode()).hexdigest()[:8]}-{name}"
        eintrag = {"url": u, "datei": f"bilder/{datei}", "bytes": len(data),
                   "alt": sorted(a for a in meta["alt"] if a), "seiten": sorted(meta["seiten"])[:5]}
        if Image is not None and not name.lower().endswith(".svg"):
            try:
                im = Image.open(io.BytesIO(data))
                eintrag.update(breite=im.width, hoehe=im.height, format=im.format,
                               transparenz=("A" in im.getbands()) or ("transparency" in im.info))
            except Exception:
                continue  # kein Bild
        with open(f"{ziel}/{eintrag['datei']}", "wb") as f:
            f.write(data)
        index.append(eintrag)
    index.sort(key=lambda e: -(e.get("breite", 0) * e.get("hoehe", 0)))
    with open(f"{ziel}/bilder.json", "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    return index


def job(d):
    ein = json.load(open(f"{d}/eingabe.json", encoding="utf-8"))
    q = f"{d}/quellen"
    os.makedirs(q, exist_ok=True)
    bericht = {}
    eigen = ein.get("eigene_url")
    if eigen:
        seiten, bilder, css = crawlen(eigen, MAX_SEITEN_EIGEN, f"{q}/alt", True)
        idx = bilder_laden(bilder, css, q)
        bericht["alt"] = {"seiten": len(seiten), "bilder": len(idx)}
        json.dump(seiten, open(f"{q}/alt/seiten.json", "w"), ensure_ascii=False, indent=1)
    mb = []
    for u in ein.get("mitbewerber_urls", [])[:8]:
        host = urllib.parse.urlparse(u).hostname or "x"
        seiten, _, _ = crawlen(u, MAX_SEITEN_MB, f"{q}/mitbewerber/{host}", False)
        mb.append({"url": u, "seiten": len(seiten)})
    bericht["mitbewerber"] = mb
    json.dump(bericht, open(f"{q}/sammelbericht.json", "w"), ensure_ascii=False, indent=1)
    return bericht


def main():
    log("Sammler bereit")
    while True:
        for name in sorted(os.listdir(JOBS)):
            d = f"{JOBS}/{name}"
            try:
                if open(f"{d}/status").read().strip() != "neu":
                    continue
            except OSError:
                continue
            open(f"{d}/status", "w").write("sammelt")
            try:
                log("Job", name, job(d))
                open(f"{d}/status", "w").write("wartet")
            except Exception as e:  # Job nicht haengen lassen
                log("Job", name, "Fehler", repr(e))
                open(f"{d}/status", "w").write("fehler")
        if "--einmal" in sys.argv:
            return
        time.sleep(5)


if __name__ == "__main__":
    main()
