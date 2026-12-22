import csv,math,json,urllib.request,re,sys,time
def l93(x,y):
    n=.7256077650532670;C=11754255.4261;xs=700000;ys=12655612.0499;e=.08181919104281579
    R=math.hypot(x-xs,y-ys);g=math.atan((x-xs)/(ys-y));lon=math.radians(3)+g/n;L=-math.log(R/C)/n;p=2*math.atan(math.exp(L))-math.pi/2
    for _ in range(12):p=2*math.atan(((1+e*math.sin(p))/(1-e*math.sin(p)))**(e/2)*math.exp(L))-math.pi/2
    return math.degrees(lon),math.degrees(p)
G=[]
for r in csv.DictReader(open('gares.csv',encoding='utf-8-sig'),delimiter=';'):
    x,y=(float(r[k].replace(',','.')) for k in 'xy')
    if x<10000:continue
    G.append((*l93(x,y),r['nomGare'],r['typeGare'],r['route'],r['cote']))
def route(pts):
    u='https://router.project-osrm.org/route/v1/driving/'+';'.join(f'{x},{y}' for x,y in pts)+'?overview=full&geometries=geojson&steps=true'
    return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'planner'}),timeout=40))['routes'][0]
def proches(g,seuil):
    out=[]
    km=0;K=[0]
    for a,b in zip(g,g[1:]):
        km+=math.hypot((a[0]-b[0])*111.3*math.cos(math.radians(a[1])),(a[1]-b[1])*110.6);K.append(km)
    for q in G:
        f=111.3*math.cos(math.radians(q[1]));bd=9
        for i,(a,b) in enumerate(zip(g,g[1:])):
            if min(abs(a[0]-q[0]),abs(b[0]-q[0]))>.05 or min(abs(a[1]-q[1]),abs(b[1]-q[1]))>.05:continue
            ax,ay,bx,by=(a[0]-q[0])*f,(a[1]-q[1])*110.6,(b[0]-q[0])*f,(b[1]-q[1])*110.6;dx,dy=bx-ax,by-ay;n=dx*dx+dy*dy;t=max(0,min(1,-(ax*dx+ay*dy)/n)) if n else 0
            d=math.hypot(ax+t*dx,ay+t*dy)
            if d<bd:bd=d;k=K[i]
        if bd<seuil:out.append((round(k,1),round(bd*1000),q[2],q[3],q[4]))
    return sorted(out)
