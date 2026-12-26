"""Porcellana e ferramenta della cabina di servizio.
Tutti i punti sono locali alla soglia, lungo l'asse -Z.
"""

def oval(rows, n=20):
    curve=[]
    for x,y,z,a,b,c in rows:
        curve.append([(x+a*cos(j*tau/n),y,z+b*sin(j*tau/n)) for j in range(n)])
    rings(curve,[r[-1] for r in rows],False,False)


def wc():
    frost='e6f4f2'
    # Smalto del wc, piede, labbro, incavo e acqua.
    oval([(0,.041,-1.98,.253,.299,steel),(0,.065,-1.98,.247,.291,fog),
          (0,.125,-1.98,.221,.264,linen),(0,.263,-1.97,.167,.197,fog),
          (0,.368,-1.91,.261,.337,frost),(0,.435,-1.91,.277,.373,frost),
          (0,.455,-1.91,.251,.341,linen),(0,.421,-1.91,.19,.272,steel),
          (0,.266,-1.966,.106,.161,sea)])
    poly([(cos(j*tau/20)*.141,.292,-1.96+sin(j*tau/20)*.192) for j in range(20)],'72bccc',True)
    oval([(0,.449,-1.912,.281,.369,navy),(0,.483,-1.912,.284,.370,blue),
          (0,.49,-1.912,.271,.355,sea),(0,.491,-1.91,.193,.273,sea),
          (0,.452,-1.91,.188,.268,navy)])
    bevel(0,.26,-2.36,.448,.776,.24,frost,.05,.024)
    bevel(0,1.03,-2.36,.478,.071,.275,fog,.043,.012)
    cyl(0,1.1,-2.35,.052,.022,steel,n=12)
    pipe((0,.184,-2.139),(0,.184,-2.832),.084,linen,n=12)
    for x in [-.193,.193]:
        cyl(x,.054,-2.042,.022,.035,steel)
    # Il segno è una pennellata di colore sullo smalto, visibile nella gag finale.
    last=None
    for i,(x,y,z,rad) in enumerate([(-.095,.473,-1.673,.014),(-.082,.503,-1.613,.03),
                (-.041,.499,-1.549,.036),(-.044,.44,-1.53,.031),(-.068,.398,-1.551,.022),
                (-.035,.358,-1.58,.018),(-.019,.337,-1.588,.006)]):
        if last:pipe(last,(x,y,z),prev,'7c3919',rad,n=6)
        last=(x,y,z)
        prev=rad
    # Seduta a quota 39,1 cm dal pavimento e gradino di 4,1 cm.
    for i,(x,y,z) in enumerate(verts):verts[i]=(x,y,.041+(z-.041)*.391/.45)
    # Lavabo su staffe, specchiera con applique, rubinetteria.
    sx=1.156
    bevel(sx,.05,-2.69,.67,.752,.394,sea,.037)
    for s in sides:
        box(sx+.15*s,.42,-2.49,.288,.64,.035,'32838a')
        box(sx+.058*s,.625,-2.448,.04,.113,.044,silver)
    bevel(sx,.769,-2.568,.846,.1,.572,frost,.051,.023)
    oval([(sx,.859,-2.519,.344,.192,silver),(sx,.944,-2.519,.384,.215,frost),
          (sx,.952,-2.519,.329,.174,frost),(sx,.878,-2.519,.266,.137,steel)],14)
    cyl(sx,.865,-2.512,.036,.009,steel)
    cyl(sx,.864,-2.784,.033,.266,silver)
    pipe((sx,1.116,-2.784),(sx,1.116,-2.577),.024,silver)
    cyl(sx,1.055,-2.577,.026,.067,steel)
    for s in sides:
        cyl(sx+s*.104,.864,-2.784,.024,.094,steel)
        cyl(sx+s*.104,.947,-2.784,.028,.02,red if s==1 else blue)
    bevel(sx-.348,.868,-2.728,.097,.164,.073,gold,.013,.012)
    cyl(sx-.348,1.025,-2.728,.017,.041,ivory)
    box(sx,1.74,-2.809,.716,.954,.083,navy)
    box(sx,1.74,-2.76,.66,.907,.028,'97c1d1',base=.46)
    for k in [0,.119]:
        poly([(sx-.314+k,1.52,-2.743),(sx-.251+k,1.52,-2.743),
              (sx+.187+k,2.139,-2.743),(sx+.124+k,2.139,-2.743)],'b3d2d7')
    # Dispenser, rotolo e spazzolone.
    x=-1.074
    pipe((x,.052,-2.524),(x,.434,-2.524),.076,'f7e6bf',.091,n=10)
    pipe((x,.375,-2.524),(x+.071,.831,-2.643),.014,'94472f')
    pipe((x+.056,.74,-2.621),(x+.071,.831,-2.643),.024,red)
    x=-.695
    for s in sides:
        box(x+s*.128,1.08,-2.682,.023,.083,.237,steel)
    # Tubi, valvole e sifone.
    for x in [-1.34,-1.61]:
        cyl(x,0,-2.705,.055,3.2,silver,n=10)
        for y in [.11,.75,1.89,2.83]:cyl(x,y,-2.705,.076,.067,steel,n=10)
        pipe((x,1.333,-2.735),(x,1.333,-2.53),.051,steel)
        pipe((x,1.333,-2.559),(x,1.333,-2.507),.111,rust,n=10)
        pipe((x,1.333,-2.532),(x,1.333,-2.501),.041,brass)
    # Ventola a griglia leggermente decentrata per lasciare libero il primo piano.
    box(-.681,2.475,-2.802,.659,.492,.081,steel)
    box(-.681,2.476,-2.754,.611,.444,.016,navy)
    for j in range(6):box(-.681,2.312+j*.068,-2.722,.585,.031,.067,fog)
    finish('sanitari')


def tissue():
    # Il rullo si sgancia dalle staffe. L'asse è X.
    pipe((-.1,0,0),(.1,0,0),.123,paper,n=14)
    for s in sides:
        pipe((s*.099,0,0),(s*.102,0,0),.071,'eee4cc',n=12)
        pipe((s*.102,0,0),(s*.106,0,0),.048,brass,n=10)
        pipe((s*.106,0,0),(s*.109,0,0),.032,walnut,n=10)
        pipe((s*.109,0,0),(s*.134,0,0),.023,steel,n=8)
    finish('rotolo',380)


wc()
tissue()
