#!/usr/bin/env python3
"""Restaurants a pied des bornes (OpenStreetMap, par Overpass) -> repas.json. Refait seulement si le fichier a plus de 6 jours.
repas.json : {maj, r:[[lat, lon, nom, 0 restaurant | 1 restauration rapide | 2 boulangerie, horaires OSM ou "", cuisine ou ""]]}"""
import datetime, json, math, os, sys, time, urllib.parse, urllib.request
D = sys.argv[1] if len(sys.argv) > 1 else '.'
F = os.path.join(D, 'repas.json')
RAYON = .4  # km a vol d'oiseau
SERVEURS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
now = datetime.datetime.now(datetime.timezone.utc)
if os.path.exists(F) and '--force' not in sys.argv:
    try:
        if (now - datetime.datetime.fromisoformat(json.load(open(F))['maj'])).days < 6: print('repas : recent'); sys.exit()
    except (KeyError, ValueError): pass
B = json.load(open(os.path.join(D, 'bornes.json')))['s']
fini = time.time() + 1500

def lire(s, o, n, e):
    q = f'[out:json][timeout:120][bbox:{s},{o},{n},{e}];(nwr[amenity~"^(restaurant|fast_food|food_court)$"][name];nwr[shop=bakery][name];);out center tags;'
    for t in range(6):
        if time.time() > fini: raise SystemExit('repas : trop long, ancien fichier garde')
        u = SERVEURS[t % len(SERVEURS)]
        try:
            r = urllib.request.Request(u, urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'ev-route-planner'})
            j = json.load(urllib.request.urlopen(r, timeout=150))
            if j.get('remark'): raise ValueError(j['remark'][:80])
            return j['elements']
        except Exception as x:
            print(u.split('/')[2], type(x).__name__, str(x)[:80]); time.sleep(8 + 8 * t)
    raise SystemExit('repas : serveurs indisponibles, ancien fichier garde')

grille = {}
for i, s in enumerate(B): grille.setdefault((math.floor(s[2]), math.floor(s[3])), []).append(i)
R = {}
# carres de 2 degres
for ca in sorted({(a // 2 * 2, b // 2 * 2) for a, b in grille}):
    st = [i for a in (0, 1) for b in (0, 1) for i in grille.get((ca[0] + a, ca[1] + b), [])]
    E = lire(ca[1] - .01, ca[0] - .01, ca[1] + 2.01, ca[0] + 2.01); G = {}
    for e in E:
        p = e.get('center') or e
        if 'lat' in p: G.setdefault((int(p['lon'] * 100), int(p['lat'] * 100)), []).append((p['lat'], p['lon'], e))
    for i in st:
        x, y = B[i][2], B[i][3]; L = []
        for a in range(-1, 2):
            for b in range(-1, 2):
                for la, lo, e in G.get((int(x * 100) + a, int(y * 100) + b), []):
                    d = math.hypot((lo - x) * math.cos(math.radians(y)) * 111.32, (la - y) * 110.57)
                    if d <= RAYON: L.append((d - (.15 if e['tags'].get('opening_hours') else 0), la, lo, e))
        L.sort(key=lambda z: z[0]); resto = lambda z: z[3]['tags'].get('amenity') == 'restaurant'
        for _, la, lo, e in [z for z in L if resto(z)][:4] + [z for z in L if not resto(z)][:4]:
            t = e['tags']; h = t.get('opening_hours', '')
            R[e['type'], e['id']] = [round(la, 5), round(lo, 5), t['name'][:40], {'restaurant': 0}.get(t.get('amenity'), 1 if 'amenity' in t else 2), h if len(h) <= 160 else '', t.get('cuisine', '').split(';')[0][:20]]
    print(ca, len(E), 'lus,', len(R), 'gardes', flush=True); time.sleep(3)
if len(R) < 3000: raise SystemExit(f'repas : seulement {len(R)}, ancien fichier garde')
json.dump({'maj': now.isoformat(timespec='seconds'), 'r': [R[k] for k in sorted(R)]}, open(F, 'w'), ensure_ascii=False, separators=(',', ':'))
print('repas :', len(R), 'dont horaires', sum(1 for r in R.values() if r[4]), os.path.getsize(F) // 1000, 'Ko')
