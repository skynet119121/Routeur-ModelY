import pdfplumber,re,json,collections,glob,sys
TAILLE=5.6
def grappes(v,tol):
    v=sorted(v);o=[[v[0]]]
    for a in v[1:]:
        if a-o[-1][-1]<=tol:o[-1].append(a)
        else:o.append([a])
    return [sum(q)/len(q) for q in o]
def page(pg,haut=0,bas=9999,gauche=0,droite=9999):
    H=pg.height
    ch=[c for c in pg.chars if haut<=c['top']<=bas and gauche<=c['x0']<=droite]
    # nombres : caracteres droits de petite taille, regroupes en mots
    dr=[c for c in ch if abs(c['matrix'][1])<.1 and re.match(r'[\d,.]',c['text']) and c['size']<TAILLE]
    L=collections.defaultdict(list)
    for c in dr:L[round((c['top']+c['bottom'])/2*2)/2].append(c)
    N=[]
    for y,cs in L.items():
        cs.sort(key=lambda c:c['x0']);m=None
        for c in cs:
            if m and c['x0']-m['x1']<.55:m['t']+=c['text'];m['x1']=c['x1']
            else:
                m={'t':c['text'],'x0':c['x0'],'x1':c['x1'],'y':y};N.append(m)
    # libelles en biais : meme valeur de (x+y)
    di=[c for c in pg.chars if c['matrix'][1]>1 and haut-90<=c['top']<=bas and gauche-5<=c['x0']<=droite+90]
    D=[]
    for c in di:
        x,y=c['matrix'][4],H-c['matrix'][5];a,b=c['matrix'][0],c['matrix'][1];k=(x*b+y*a)/(a+b)*2
        D.append((k,x-y,c['text'],c['size'],c['non_stroking_color'],x,y))
    D.sort();E=[]
    for d in D:
        if E and d[0]-E[-1][-1][0]<=1.6:E[-1].append(d)
        else:E.append([d])
    lab=[]
    for e in E:
        e.sort(key=lambda d:d[1]);lab.append((sum(d[0] for d in e)/len(e),''.join(d[2] for d in e),e[0][5],e[0][6]))
    return N,lab
if __name__=='__main__':
    p=pdfplumber.open(glob.glob('C1*.pdf')[0])
    for i in map(int,sys.argv[1:]):
        N,lab=page(p.pages[i]);xs=grappes([(n['x0']+n['x1'])/2 for n in N],1.5);ys=grappes([n['y'] for n in N],1.5)
        print('page',i,'nombres',len(N),'colonnes',len(xs),'lignes',len(ys),'libelles',len(lab));print([round(b-a,1) for a,b in zip(xs,xs[1:])][:60]);print([round(b-a,1) for a,b in zip(ys,ys[1:])][:60])
        for l in lab:print('  ',round(l[0],1),l[1],round(l[2]),round(l[3]))
