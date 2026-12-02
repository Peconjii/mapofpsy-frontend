#!/usr/bin/env python3
"""Checks the galaxy's hand-written data against outside sources and writes a report. It changes nothing on the map.

  1. Tempo: the BPM of each style's key tracks on Deezer, against the style's BPM range
  2. Year: the earliest release MusicBrainz tags with the style, against the style's year
  3. Key tracks: does MusicBrainz know the track (artist + title), and in which year it first came out
  4. Links: the style's Wikipedia infobox (stylistic origins, derivative forms), against the lines on the galaxy

Writes src/map/data/checks.json (what the style cards show as "checked") and a readable report (Markdown).
Run: python3 scripts/check-galaxy.py [report.md]   (about 10 minutes: MusicBrainz allows one request a second)
"""
import datetime
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'src', 'map', 'data')
UA = 'MapOfPsyChecks/1.0 (+https://mapofpsy.com)'
BPM_SLACK = 3  # a track this many BPM outside the range still counts as in it (rounding, live versions)


CACHE = os.path.expanduser('~/.cache/mapofpsy-checks')


def get(url, pause=0.0):
    # Answers are kept for a week, so running it again the same week is quick
    import hashlib
    os.makedirs(CACHE, exist_ok=True)
    cached = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + '.json')
    if os.path.exists(cached) and time.time() - os.path.getmtime(cached) < 7 * 86400:
        with open(cached) as f:
            return json.load(f)
    body = fetch(url, pause)
    if body is not None:
        with open(cached, 'w') as f:
            json.dump(body, f)
    return body


def fetch(url, pause=0.0):
    time.sleep(pause)
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                body = json.load(r)
            # MusicBrainz answers "busy" as an error body: wait and ask again
            if isinstance(body, dict) and 'error' in body and 'busy' in str(body['error']).lower():
                raise RuntimeError('busy')
            return body
        except Exception:
            time.sleep(2 + attempt * 3)
    return None


def q(s):
    return urllib.parse.quote(s)


def clean(s):
    # "L.S.D." and "LSD" are the same title
    return re.sub(r'[^a-z0-9 ]+', '', re.sub(r'[\s_-]+', ' ', s.lower())).strip()


# --- 1. Deezer BPM -------------------------------------------------------------------------------------------------
def deezer_bpm(artist, title):
    found = get(f'https://api.deezer.com/search?q={q(artist + " " + title)}&limit=15', 0.15)
    want = clean(title)
    hits = [h for h in (found or {}).get('data', [])
            if clean(artist) in clean(h['artist']['name']) or clean(h['artist']['name']) in clean(artist)]
    # The track itself before remixes and edits of it
    hits.sort(key=lambda h: (clean(h['title']) != want, not clean(h['title']).startswith(want), 'remix' in h['title'].lower()))
    for hit in hits[:3]:
        if want not in clean(hit['title']):
            continue
        track = get(f'https://api.deezer.com/track/{hit["id"]}', 0.15)
        bpm = (track or {}).get('bpm') or 0
        if bpm > 40:
            return round(bpm), hit['link']
    return None, None


# --- 2. and 3. MusicBrainz ---------------------------------------------------------------------------------------
def mb(path):
    return get('https://musicbrainz.org/ws/2/' + path + ('&' if '?' in path else '?') + 'fmt=json', 1.1)


def mb_track(artist, title):
    found = mb(f'recording?query={q(f"recording:\"{title}\" AND artist:\"{artist}\"")}&limit=10')
    years = []
    for rec in (found or {}).get('recordings', []):
        if rec.get('score', 0) < 90:
            continue
        date = rec.get('first-release-date') or ''
        if date[:4].isdigit():
            years.append(int(date[:4]))
        elif not years:
            years.append(None)
    if not years:
        return False, None
    real = [y for y in years if y]
    return True, (min(real) if real else None)


# Styles whose own name is a much wider tag on MusicBrainz ("experimental" is all experimental music)
TAG_FOR = {'experimental': 'experimental psytrance'}


def mb_tag_name(genre):
    # "Psybient / Psychill" -> "psybient"; "Full-on" -> "full-on"
    return TAG_FOR.get(genre['id'], genre['name'].split('/')[0].strip().lower())


def mb_earliest(tag):
    found = mb(f'release-group?query={q(f"tag:\"{tag}\" AND primarytype:(album OR ep OR single)")}&limit=100')
    best = None
    for rg in (found or {}).get('release-groups', []):
        date = rg.get('first-release-date') or ''
        if date[:4].isdigit() and (best is None or date < best[0]):
            credit = ''.join(a.get('name', '') + a.get('joinphrase', '') for a in rg.get('artist-credit', []))
            best = (date, f'{credit} – {rg["title"]}', f'https://musicbrainz.org/release-group/{rg["id"]}')
    total = (found or {}).get('count', 0)
    return best, total


# --- 4. Wikipedia infobox ------------------------------------------------------------------------------------------
def wiki_infobox(name):
    hit = get(f'https://en.wikipedia.org/w/api.php?action=opensearch&search={q(name)}&limit=1&namespace=0&format=json', 0.2)
    if not hit or not hit[1]:
        return None
    title = hit[1][0]
    page = get(f'https://en.wikipedia.org/w/api.php?action=parse&page={q(title)}&prop=wikitext&section=0&format=json&redirects=1', 0.2)
    parsed = (page or {}).get('parse') or {}
    text = parsed.get('wikitext', {}).get('*', '')
    # Wikipedia sends some styles to a bigger article (Dark psy -> Psychedelic trance): that box is not about this style
    final = parsed.get('title', title)
    if clean(name) not in clean(final) and clean(final) not in clean(name):
        return None
    title = final
    if 'music genre' not in text.lower():
        return None
    fields = {}
    for key in ('stylistic_origins', 'derivatives', 'subgenres', 'fusiongenres'):
        m = re.search(r'\|\s*' + key + r'\s*=(.*?)(?=\n\s*\|\s*\w+\s*=|\n\}\})', text, re.S)
        if m:
            # Citations inside the box ("Routledge") are not genres
            body = re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', m.group(1), flags=re.S)
            fields[key] = [link.split('|')[-1].strip() for link in re.findall(r'\[\[([^\]]+)\]\]', body)]
    return {'title': title, 'url': 'https://en.wikipedia.org/wiki/' + q(title.replace(' ', '_')), **fields}


def main():
    G = json.load(open(os.path.join(DATA, 'genres.json')))
    by_id = {g['id']: g for g in G['genres']}
    neighbours = {g['id']: set() for g in G['genres']}
    for a, b in G['links']:
        neighbours[a].add(b)
        neighbours[b].add(a)

    out = {'checkedAt': datetime.date.today().isoformat(), 'genres': {}}
    report = [f'# Provera galaksije · {out["checkedAt"]}', '',
              'Automatska provera ručno napisanih podataka galaksije. Ništa nije menjano; odstupanja su za tvoju odluku.', '']
    for g in G['genres']:
        print('·', g['name'], flush=True)
        lo, hi = g['bpm']
        res = {}
        lines = [f'## {g["name"]} (`{g["id"]}`)', '']

        # 1. tempo
        bpms = []
        for t in g['tracks']:
            bpm, link = deezer_bpm(t['artist'], t['title'])
            if bpm:
                bpms.append((t, bpm, link))
        # Deezer's BPM is detected by software, and half or double the real tempo is its usual miss
        def fits(bpm):
            return any(lo - BPM_SLACK <= b <= hi + BPM_SLACK for b in (bpm, bpm * 2, bpm / 2))
        inside = [x for x in bpms if fits(x[1])]
        res['bpm'] = {'checked': len(bpms), 'inRange': len(inside), 'source': 'Deezer'}
        lines.append(f'**Tempo** ({lo}–{hi} BPM na kartici): Deezer zna BPM za {len(bpms)} od {len(g["tracks"])} ključnih pesama, '
                     f'{len(inside)} u opsegu (±{BPM_SLACK}, računajući i pola/duplo tempo koji Deezer često prijavi).')
        for t, bpm, link in bpms:
            if not fits(bpm):
                lines.append(f'- ⚠️ {t["artist"]} – {t["title"]}: {bpm} BPM ([Deezer]({link}))')
        # Deezer's BPM is detected by software: half or double tempo is a common miss, so it is noted, not trusted
        lines.append('')

        # 3. key tracks
        known, year_off = 0, []
        for t in g['tracks']:
            ok, year = mb_track(t['artist'], t['title'])
            known += ok
            if ok and year and t.get('year') and abs(year - t['year']) > 1:
                year_off.append((t, year))
        res['tracks'] = {'checked': len(g['tracks']), 'found': known, 'source': 'MusicBrainz'}
        lines.append(f'**Ključne pesme**: MusicBrainz zna {known} od {len(g["tracks"])}.')
        for t, year in year_off:
            lines.append(f'- ⚠️ {t["artist"]} – {t["title"]}: na kartici {t["year"]}, MusicBrainz prvo izdanje {year}')
        lines.append('')

        # 2. year
        best, total = mb_earliest(mb_tag_name(g))
        if best:
            first = int(best[0][:4])
            res['year'] = {'card': g['year'], 'earliestTagged': first, 'tagged': total, 'source': 'MusicBrainz'}
            mark = '⚠️ ' if first < g['year'] - 2 else ''
            lines.append(f'**Godina** (na kartici {g["year"]}): {mark}najranije izdanje sa tagom „{mb_tag_name(g)}” '
                         f'na MusicBrainz-u: {best[0]} · {best[1]} ([link]({best[2]})); ukupno {total} izdanja sa tim tagom.')
            if mark:
                lines.append('  Tagovi su od zajednice, a stara izdanja se često taguju kasnijim imenom: proveriti, ne menjati odmah.')
        else:
            lines.append(f'**Godina** (na kartici {g["year"]}): MusicBrainz nema izdanja sa tagom „{mb_tag_name(g)}”.')
        lines.append('')

        # 4. links
        box = wiki_infobox(g['name'].split('/')[0].strip())
        if box:
            named = {clean(x) for k in ('stylistic_origins', 'derivatives', 'subgenres', 'fusiongenres') for x in box.get(k, [])}
            ours = {clean(by_id[n]['name'].split('/')[0]) for n in neighbours[g['id']]}
            match = sorted(n for n in ours if any(n in w or w in n for w in named))
            res['links'] = {'onMap': len(ours), 'inWikipedia': len(match), 'source': 'Wikipedia'}
            lines.append(f'**Veze** ([Wikipedia: {box["title"]}]({box["url"]})): od {len(ours)} linija na galaksiji, '
                         f'{len(match)} se pominje u infobox-u ({", ".join(match) or "nijedna"}).')
            missing = sorted(w for w in named if w and not any(w in n or n in w for n in ours))
            if missing:
                lines.append(f'- Wikipedia pominje, a galaksija nema liniju: {", ".join(missing[:12])}')
        else:
            lines.append('**Veze**: Wikipedia nema članak sa infobox-om za ovaj stil.')
        lines.append('')

        out['genres'][g['id']] = res
        report += lines

    with open(os.path.join(DATA, 'checks.json'), 'w') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, f'provera-galaksije-{out["checkedAt"]}.md')
    with open(path, 'w') as f:
        f.write('\n'.join(report) + '\n')
    print('Report:', path)


if __name__ == '__main__':
    main()
