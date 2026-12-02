#!/usr/bin/env python3
"""Suggests artists who aren't on the galaxy yet, for the styles that need them most. It changes nothing on the map.

  1. Which styles need artists: few artists orbiting, few key tracks, or a weak result in the last check
     (checks.json, from check-galaxy.py)
  2. Candidates: artists MusicBrainz tags with the style (community tags, so a lead, not proof)
  3. Not on the map yet: names compared without case, accents and punctuation
  4. Ranked by fans on Deezer, with their best-known track there, so the list starts with names people know

Writes a readable report (Markdown) for Petar to check by ear and by the artist's own pages before adding anyone.
Run: python3 scripts/find-artists.py [report.md] [--per-genre 8] [--genres 10]
"""
import argparse
import datetime
import json
import os
import re
import unicodedata
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'src', 'map', 'data')

# check-galaxy.py's requests (polite User-Agent, retries, a week's cache)
import importlib.util
_spec = importlib.util.spec_from_file_location('check_galaxy', os.path.join(HERE, 'check-galaxy.py'))
_check = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_check)
get, mb = _check.get, _check.mb

# MusicBrainz tags people use for each style, when the style's own name isn't the usual tag
TAGS = {
    'goa': ['goa trance', 'goa'], 'psy': ['psytrance', 'psychedelic trance'], 'fullon': ['full on', 'full-on'],
    'night': ['night full-on', 'full on'], 'prog': ['progressive psytrance', 'progressive psy'],
    'dark': ['dark psytrance', 'darkpsy', 'dark psy'], 'forest': ['forest psytrance', 'forest'],
    'hitech': ['hi-tech', 'hitech'], 'psycore': ['psycore'], 'psybient': ['psybient', 'psychill'],
    'suomi': ['suomisaundi'], 'zenon': ['zenonesque'], 'twilight': ['twilight psytrance'],
    'oldschool': ['uk psytrance', 'old school psytrance'], 'experimental': ['experimental psytrance'],
    'psydub': ['psydub', 'psy dub'], 'darkprog': ['dark progressive'], 'nitzhonot': ['nitzhonot'],
}


def norm(name):
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '', plain.lower())


def deezer(name):
    found = get(f'https://api.deezer.com/search/artist?q={urllib.parse.quote(name)}&limit=5', 0.15)
    for a in (found or {}).get('data', []):
        if norm(a['name']) == norm(name):
            top = get(f'https://api.deezer.com/artist/{a["id"]}/top?limit=1', 0.15)
            track = ((top or {}).get('data') or [{}])[0]
            return a.get('nb_fan', 0), a['link'], track.get('title'), track.get('link')
    return 0, None, None, None


def candidates(tags, on_map, limit=40):
    seen = {}
    for tag in tags:
        found = mb(f'artist?query={urllib.parse.quote(f"tag:\"{tag}\"")}&limit={limit}')
        for a in (found or {}).get('artists', []):
            if norm(a['name']) in on_map or a['id'] in seen:
                continue
            weight = max((t.get('count', 0) for t in a.get('tags', []) if t['name'] in tags), default=0)
            if weight < 1:
                continue
            seen[a['id']] = {'name': a['name'], 'mb': f'https://musicbrainz.org/artist/{a["id"]}', 'tagged': weight,
                             'country': a.get('country') or a.get('area', {}).get('name', '')}
    return list(seen.values())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('report', nargs='?')
    ap.add_argument('--per-genre', type=int, default=8)
    ap.add_argument('--genres', type=int, default=10, help='how many of the neediest styles')
    args = ap.parse_args()

    G = json.load(open(os.path.join(DATA, 'genres.json')))
    try:
        checks = json.load(open(os.path.join(DATA, 'checks.json'))).get('genres', {})
    except OSError:
        checks = {}
    artists_file = json.load(open(os.path.join(DATA, 'artists.json')))
    on_map = {norm(n) for g in G['genres'] for n in g['artists']} | {norm(n) for n in artists_file}
    # Artists placed in Admin live in the site's database, not in these files
    live = get('https://psytrance-tracker-backend.onrender.com/api/map/placements') or {}
    on_map |= {norm(n) for names in live.values() for n in names}

    # The neediest first: fewer artists and tracks, and a weaker check, give a higher score
    def need(g):
        c = checks.get(g['id'], {})
        bpm = c.get('bpm', {}); tr = c.get('tracks', {})
        weak = (1 - bpm['inRange'] / bpm['checked'] if bpm.get('checked') else 0.5) + \
               (1 - tr['found'] / tr['checked'] if tr.get('checked') else 0.5)
        return 3 / (1 + len(g['artists'])) + 2 / (1 + len(g['tracks'])) + weak
    psy = [g for g in G['genres'] if g['family'] != 'roots']
    ranked = sorted(psy, key=need, reverse=True)[:args.genres]

    today = datetime.date.today().isoformat()
    out = [f'# Artisti koji fale na mapi · {today}', '',
           'Predlozi, ne činjenice: MusicBrainz tagove dodaje zajednica. Pre dodavanja preslušaj i proveri artistov '
           'Bandcamp/SoundCloud/label. Redosled stilova: kome najviše fali (malo artista, malo pesama, slabija provera).', '']
    for g in ranked:
        print('·', g['name'], flush=True)
        tags = TAGS.get(g['id'], [g['name'].split('/')[0].strip().lower()])
        found = candidates(tags, on_map)
        for c in found:
            c['fans'], c['deezer'], c['track'], c['trackLink'] = deezer(c['name'])
        found = [c for c in found if c['deezer']]  # an artist with nothing out on Deezer is hard to check
        found.sort(key=lambda c: (c['fans'], c['tagged']), reverse=True)
        out += [f'## {g["name"]} (`{g["id"]}`)', '',
                f'Sada: {len(g["artists"])} artista, {len(g["tracks"])} pesama. Tagovi: {", ".join(tags)}.', '']
        if not found:
            out += ['Nema kandidata sa ovim tagovima (ili su svi već na mapi).', '']
            continue
        out += ['| Artist | Zemlja | Deezer fanova | Poznata pesma | MusicBrainz tag |', '|---|---|---|---|---|']
        for c in found[:args.per_genre]:
            song = f'[{c["track"]}]({c["trackLink"]})' if c['track'] else '–'
            out.append(f'| [{c["name"]}]({c["deezer"]}) | {c["country"] or "–"} | {c["fans"]:,} | {song} | '
                       f'[{c["tagged"]}×]({c["mb"]}) |')
        out.append('')
    path = args.report or os.path.join(HERE, f'artisti-koji-fale-{today}.md')
    with open(path, 'w') as f:
        f.write('\n'.join(out) + '\n')
    print('Report:', path)


if __name__ == '__main__':
    main()
