"""Construit zones.json a partir de la liste officielle des radars fixes de vitesse (ministere de l'Interieur, Licence Ouverte).
La page n'affiche que des zones de danger, jamais la position. Usage : python3 -I outil/zones.py DOSSIER [fichier.csv]
Si les donnees semblent incompletes : code 2 et rien n'est ecrit."""
import sys,json,os,csv,io,urllib.request
JEU='https://www.data.gouv.fr/api/1/datasets/6712583387af110196942793/'
lire=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'planner'}),timeout=60).read()
def stop(m):print("ARRET, rien n'est ecrit :",m);sys.exit(2)
if len(sys.argv)>2:brut=open(sys.argv[2],'rb').read();date='2025-12-30'
else:
    r=max((r for r in json.loads(lire(JEU))['resources'] if (r['format'] or '').lower()=='csv'),key=lambda r:r['last_modified'])
    if not r['url'].startswith('https://static.data.gouv.fr/'):stop('adresse inattendue')
    brut=lire(r['url']);date=r['last_modified'][:10]
try:t=brut.decode('utf-8-sig')
except UnicodeDecodeError:t=brut.decode('cp1252')
Z=set()
for l in list(csv.reader(io.StringIO(t),delimiter=';'))[1:]:
    # ETFR (feux rouges) et ETPN (passages a niveau) ne controlent pas la vitesse
    if len(l)<6 or l[1].strip() not in('ETF','ETD','ETT','ETU','ETVM'):continue
    try:y,x=float(l[4]),float(l[5])
    except ValueError:continue
    if not(-5.5<x<9.8 and 41<y<51.3):continue
    flou=min(len(l[4].strip().split('.')[-1]),len(l[5].strip().split('.')[-1]))<4
    Z.add((round(x,5),round(y,5),int(l[3]) if l[3].strip().isdigit() else 0,int(flou)))
if len(Z)<2000:stop(f'{len(Z)} lignes seulement')
json.dump({'date':date,'z':sorted(Z)},open(os.path.join(sys.argv[1],'zones.json'),'w'),separators=(',',':'))
print('OK',len(Z),'zones, liste du',date)
