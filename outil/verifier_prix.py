"""Controle prix.json avant de l'enregistrer. Usage : python3 -I outil/verifier_prix.py ANCIEN NOUVEAU
Refuse (code 1) : prix hors 0,20-0,95, variation de plus de 30 %, date absente, future ou plus ancienne, source vide, reseau supprime."""
import json,sys,datetime as dt
a,b=(json.load(open(f,encoding='utf-8')) for f in sys.argv[1:3]);E=[];auj=dt.date.today()
for n in a:
    if n not in b:E.append(f'{n} : supprime')
for n,p in b.items():
    try:e=p['eur'];d=dt.date.fromisoformat(p['date']);s=p['src'].strip()
    except (KeyError,TypeError,ValueError,AttributeError):E.append(f'{n} : champ manquant ou illisible');continue
    if isinstance(e,bool) or not isinstance(e,(int,float)) or not .2<=e<=.95:E.append(f'{n} : prix {e} hors limites');continue
    if d>auj:E.append(f'{n} : date future')
    if not s or len(s)>90:E.append(f'{n} : source vide ou trop longue')
    o=a.get(n)
    if o and o!=p:
        if d<dt.date.fromisoformat(o['date']):E.append(f'{n} : source plus ancienne que la precedente')
        if abs(e/o['eur']-1)>.3:E.append(f"{n} : variation de plus de 30 % ({o['eur']} -> {e})")
    if o is None or o!=p:print('change :',n,o and o['eur'],'->',e,p['date'],s)
print('REFUSE\n'+'\n'.join(E) if E else 'OK');sys.exit(bool(E))
