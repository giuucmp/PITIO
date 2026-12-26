"""Piazza Brignone. Riferimento per sagoma del monumento, sedute e pavimento:
https://visit.lampedusa.today/fare/luoghi-dinteresse/fontana-cascella/
Le quote usano i metri locali del capolinea in src/piazza-map.js.
"""
from random import Random

marble='e6dac1'
stone='bcaa91'
snow='f7f1df'
shade='877766'


def cascella():
    # +Z verso la rosa dei venti. Il basamento è squadrato sui fianchi,
    # arrotondato davanti alla vasca e rientra ai lati del portello.
    avorio='eee9de'
    calcare='d6ccba'
    ombra='786554'
    def arco(r,y,taglio=0):
        return [(cos(i*pi/20)*r,y,.79+sin(i*pi/20)*r) for i in range(taglio,21-taglio)]
    def bordo(r,y):
        # I due risvolti proseguono fino a incontrare i fianchi del dado.
        z=-.246-r
        linea=[(1.067,z),(r,z),(r,-.952),(r,-.112)]
        return [(x,y,z) for x,z in linea]+arco(r,y)+[(-x,y,z) for x,z in reversed(linea)]
    def gradino(y,r):
        linea=[(1.075,-2.272),(1.235,-2.22),(1.35,-2.11),(1.406,-1.978),
               (1.42,-1.748),(r,-1.748),(r,-.937),(r,-.047),(r,.778),(r,1.598),
               (r*.916,1.598),(r*.878,1.598)]
        return ([(x,y,z) for x,z in linea]+arco(r,y,4)+
                [(-x,y,z) for x,z in reversed(linea)])
    rings([gradino(y,r) for y,r in [(.002,1.681),(.037,1.697),(.127,1.697),
          (.313,1.697),(.327,1.7),(.359,1.7),(.366,1.691)]],
          [ombra,'a69075','beab91','d4c7af','ab9e8a',calcare,avorio])
    # Giunti delle lastre, ossidazione alle basi e incrostazioni sui due risvolti.
    for i,(x,d,y) in enumerate(verts):
        val=.948+.044*cos(7*x+1.93*d)+.053*sin(14*d+5.25*x+17*y)
        if d>1.82 and y<.22:val*=.83
        colors[i]=tone(colors[i],val)
    for s in sides:
        for u in (-.937,-.047,.778):
            poly([(s*1.7,y,u+.005*k) for y,k in [(.004,-1),(.314,-1),(.314,1),(.004,1)]],ombra,s<0)
    for i in range(6,15,2):
        poly([(1.701*cos(a*pi/20),y,.79+1.701*sin(a*pi/20))
              for a,y in [(i-.021,.006),(i-.021,.314),(i+.021,.314),(i+.021,.006)]],ombra)
    rows=[bordo(r,y) for r,y in [(1.464,.365),(1.464,.416),(1.464,.559),
          (1.454,.577),(1.248,.577),(1.235,.565),(1.235,.443),(1.235,.382)]]
    first=len(verts)
    rings(rows,['ac9373','c7b59c',calcare,avorio,'e5ded2',calcare,'b4a58c',ombra],False,False)
    for i in range(first,len(verts)):
        x,d,y=verts[i]
        colors[i]=tone(colors[i],.965+.054*cos(11.9*x+7.13*d+13.71*y)-.13*(d>1.68))
    poly(bordo(1.236,.384)[1:-1],'afa38a',True)
    for s in sides:
        for u in (-.952,-.112,.79):
            poly([(s*1.467,y,u+.005*k) for y,k in [(.37,-1),(.561,-1),(.561,1),(.37,1)]],stone,s<0)
    # Dado rivestito in lastre. Lo sportello al capolinea ha una griglia
    # di fori, un piccolo chiavistello e ruggine al bordo inferiore.
    loft([(0,.001,-1.679,2.185,1.594,.025,'93816d'),(0,.121,-1.653,2.177,1.542,.025,stone),
          (0,.366,-1.596,2.154,1.447,.018,calcare)])
    # L'acqua ha lasciato colature verticali sotto gli ugelli, più calde
    # e scure lungo la linea di contatto con la vasca.
    def lastra(y,w,d):
        slab=rectangle(0,y,-1.562,w,d,.014)
        slab[5:5]=[(k*.098,y,-1.562+d/2) for k in range(10,-11,-1)]
        return slab
    first=len(verts)
    rings([lastra(*s) for s in [(.365,2.144,1.438),(.431,2.15,1.447),
           (.621,2.15,1.447),(1.054,2.15,1.447),(1.263,2.15,1.447)]],
          ['94826d','bead91','d4cbbd',calcare,'e1dace'],False,False)
    for i in range(first,len(verts)):
        x,d,y=verts[i]
        if d<.843 and abs(x)<.866:
            stain=.5+.24*sin(x*27)+.26*sin(x*52+1.8)
            colors[i]=tone(colors[i],1.-(.219-.104*y)*stain)
    box(0,1.268,-1.562,2.144,.016,1.439,stone)
    box(0,1.29,-1.562,2.156,.031,1.451,avorio,.014,base=.92)
    box(0,.814,-2.291,.836,.898,.014,'574b43')
    box(0,.824,-2.302,.804,.861,.012,'c6c2b9',base=.73)
    for k in range(17):
        x=.047*(k-8)
        h=.005+.027*cos(1.471+k*2.39)**8
        poly([(x-.024,.397,-2.311),(x-.013*sin(k),.397+h,-2.311),(x+.024,.397,-2.311)],'855838')
    box(.371,.779,-2.325,.042,.137,.039,'564631')
    box(.318,.821,-2.34,.101,.027,.039,'917347')
    for k in range(-4,5):
        for j in range(4):
            x=.084*k
            y=.492+.083*j
            poly([(x-.009,y-.011,-2.311),(x-.009,y+.011,-2.311),
                  (x+.009,y+.011,-2.311),(x+.009,y-.011,-2.311)],'47362b')
    for s in sides:
        for z in (-1.865,-1.375):
            poly([(s*1.078,y,z+.004*k) for y,k in [(.37,-1),(1.263,-1),(1.263,1),(.37,1)]],'897563',s<0)
        box(s*.754,.817,-2.287,.008,.892,.006,'907c6a')
    # La fessura è appena sotto la lastra di copertura.
    box(0,1.151,-.834,1.598,.141,.024,'231f1c')
    box(0,1.239,-.798,1.645,.044,.18,avorio)
    box(0,1.069,-.801,1.609,.032,.105,calcare)
    for k in range(-7,8):
        x=k*.102
        poly([(x-.014,1.134,-.816),(x+.007,1.134,-.816),(x+.017,1.172,-.797),(x-.004,1.172,-.797)],'9a9384')
    # Davanti il piede è un unico tamburo, dietro emergono due spalle
    # ricurve separate dal contrafforte rastremato verso il collare.
    sculpture=len(verts)
    def piede(y,r,retro):
        return [(-r,y,retro),(r,y,retro)]+[(r*cos(i*pi/18),y,-1.501+.557*sin(i*pi/18)) for i in range(19)]
    rings([piede(y,r,z) for y,r,z in [(1.304,.735,-1.963),(1.333,.738,-1.96),
          (1.409,.738,-1.951),(1.494,.737,-1.926),(1.574,.733,-1.879),
          (1.649,.721,-1.799),(1.696,.695,-1.696),(1.71,.653,-1.602)]],
          [ombra,calcare,avorio,avorio,avorio,avorio,avorio,'ded5c4'])
    loft([(0,1.304,-1.672,.818,1.078,.216,ombra),(0,1.328,-1.674,.819,1.08,.214,calcare),
          (0,1.483,-1.664,.818,1.057,.211,avorio),(0,1.562,-1.642,.816,1.014,.204,avorio),
          (0,1.698,-1.543,.791,.837,.151,avorio),(0,1.797,-1.47,.771,.739,.125,avorio),
          (0,1.845,-1.427,.753,.651,.105,calcare)])
    # La rampa piana arretrata scava una V nelle spalle del basamento.
    loft([(0,1.428,-1.803,.598,.724,.045,calcare),(0,1.535,-1.801,.494,.765,.037,avorio),
          (0,1.673,-1.785,.395,.695,.034,avorio),(0,1.798,-1.746,.355,.633,.032,avorio),(0,1.963,-1.701,.316,.584,.028,avorio),
          (0,2.162,-1.647,.291,.492,.022,'dbd2c4'),(0,2.272,-1.628,.281,.456,.016,'b8aa94'),
          (0,2.298,-1.626,.271,.451,.023,ombra)])
    loft([(0,2.295,-1.718,.283,.439,.061,'695342'),(0,2.324,-1.735,.309,.497,.084,stone),
          (0,2.401,-1.765,.341,.569,.139,calcare),(0,2.504,-1.775,.342,.567,.141,ombra)])
    # Traverso di pietra arretrato fra i due gusci. Sostiene il blocco
    # anteriore e forma la fascia d'ombra dietro il piccolo tamburo.
    box(0,2.737,-1.548,.761,.736,.4,'817971')
    # Ogni calotta ha sezione a quarto d'ellisse, con due tagli piani
    # perpendicolari fra loro, uno verso l'asse e uno verso il bus.
    for s in sides:
        curve=[]
        shades=[]
        start=len(verts)
        for j in range(17):
            a=pi*(j/16-.5)
            y=2.833+.883*sin(a)
            radius=.016+.984*cos(a)
            x=.316-.042*sin(a)
            section=[(s*x,y,-1.611)]+[(s*(x+.548*radius*cos(k*pi/16)),y,
                      -1.611+.716*radius*sin(k*pi/16)) for k in range(9)]
            curve.append(section[::s])
            shades.append(tone('fcf9f1',.889+.115*sin(a)))
        rings(curve,shades)
        for i in range(start,len(verts)):
            x,d,y=verts[i]
            if d>1.609 and abs(x)<.398:colors[i]=tone(colors[i],.58)
        # I due pendenti hanno il fondo curvo e una fuga verticale
        # nettamente incassata rispetto al profilo luminoso dei gusci.
        loft([(s*.234,1.929,-1.226,.172,.181,.019,ombra),
              (s*.225,1.971,-1.312,.188,.359,.019,calcare),
              (s*.215,2.073,-1.353,.211,.427,.019,avorio),
              (s*.215,2.238,-1.372,.201,.461,.014,calcare),
              (s*.207,2.493,-1.384,.186,.477,.014,ombra)])
    # Piccolo risalto sotto la prua e tamburo orizzontale in ombra fra
    # le due calotte. La fenditura superiore deve rimanere ben leggibile.
    loft([(0,2.071,-1.051,.146,.149,.053,ombra),(0,2.123,-1.026,.218,.221,.067,calcare),
          (0,2.187,-1.016,.246,.239,.067,avorio),(0,2.433,-1.071,.243,.342,.034,ombra)])
    loft([(0,2.862,-1.282,.497,.508,.046,ombra),(0,3.011,-1.287,.453,.483,.042,'cbbda9'),
          (0,3.121,-1.305,.439,.427,.048,avorio),(0,3.189,-1.352,.428,.341,.041,avorio),
          (0,3.218,-1.427,.413,.215,.026,'a19481')])
    # Prua con spigolo verticale e sottosquadro a V. Le due facce sono
    # inclinate in pianta, il taglio inferiore sale verso il centro.
    prow=[(-.292,2.29,-1.375),(.292,2.29,-1.375),(.332,2.293,-.993),
          (.037,2.481,-.753),(-.037,2.481,-.753),(-.332,2.293,-.993)]
    upper=[(x,2.974,z) for x,y,z in prow]
    for j,c in enumerate([ombra,'776b61','ae9f8d','ddd3bf','ece7df','857a6c']):
        k=(j+1)%6
        poly([prow[j],upper[j],upper[k],prow[k]],c)
    poly(upper,avorio,True)
    for j in range(6):
        poly([prow[j],prow[(j+1)%6],(0,2.281,-1.312)],'876d56')
    # Dal capolinea si vede una lunetta a sezione costante. Solo la parte
    # inferiore si arrotola in avanti, lasciando un'ombra continua sotto.
    def arcata(y,z,r):
        return [(r*k,y,z) for k in (-1,-.38,-.16,0,.16,.38,1)]+[(r,y,-1.619),(-r,y,-1.619)]
    hood=[]
    values=[]
    start=len(verts)
    for y,z,r,c in [(2.465,-1.893,.739,'897258'),(2.478,-1.977,.751,'b59776'),
                    (2.516,-2.05,.765,'d2bc9e'),(2.579,-2.097,.775,'e3d6c3'),
                    (2.654,-2.118,.778,avorio)]:
        hood.append(arcata(y,z,r))
        values.append(c)
    for j in range(1,13):
        a=j*pi/24
        r=.01+.768*cos(a)
        hood.append(arcata(2.654+.907*sin(a),-2.118,r))
        values.append('f3f0e8')
    rings(hood,values)
    for i in range(start,len(verts)):
        x,d,y=verts[i]
        if d<1.63:colors[i]=tone(colors[i],.619+.452*max(0,y-3.18))
        elif abs(x)<.128 and y>2.936:colors[i]=tone(colors[i],.679)
    loft([(0,3.017,-2.165,.126,.112,.014,'876845'),(0,3.043,-2.176,.154,.167,.019,stone),
          (0,3.106,-2.186,.165,.196,.019,avorio),(0,3.517,-2.106,.215,.366,.021,avorio),
          (0,3.581,-2.106,.21,.362,.019,avorio),(0,3.601,-2.105,.195,.346,.012,avorio)])
    # Occlusione calcolata qui, senza costi di illuminazione sul telefono.
    # Stessi campioni in ogni direzione per evitare macchie fra le sezioni.
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import normal
    bvh=BVHTree.FromPolygons(verts,faces)
    normals=[Vector() for _ in verts]
    for f in faces:
        direction=normal([verts[i] for i in f])
        for i in f:normals[i]+=direction
    samples=[]
    count=80
    for j in range(count):
        h=2*(j+.5)/count-1.
        r=(1-h*h)**.5
        a=j*2.39996323
        samples.append(Vector((r*cos(a),r*sin(a),h)))
    for i in range(sculpture,len(verts)):
        p=Vector(verts[i])
        axis=normals[i].normalized()
        amount=0
        origin=p+.004*axis
        for direction in samples:
            dot=direction.dot(axis)
            if dot<=0:continue
            hit=bvh.ray_cast(origin,direction,.59)[3]
            if hit is not None:amount+=dot*(1-hit/.59)
        x,d,y=p
        # Una venatura obliqua continua fra le facce e la patina ambrata
        # sotto i bordi a sbalzo seguono la pietra anche in controluce.
        vein=abs(sin(12*x+15*d+8.6*y+.59*sin(24*d-11*y)))**18
        patina=.997+.022*sin(17*x+8*d+16*y)-.058*vein
        occlusion=max(.458,1.-3.36*amount/count)
        ochre=.13*(1-occlusion)+.041*vein
        c=tone(colors[i],patina*occlusion)
        colors[i]=[c[0],c[1]*(1-.47*ochre),c[2]*(1-ochre)]
    finish('brignone',3980)


def seat():
    # Due tipi di seduta. Al capolinea lo schienale è un unico arco di marmo.
    for s in sides:
        x=.651*s
        loft([(x,0,0,.409,.614,.021,shade),(x,.038,0,.399,.599,.027,stone),
              (x,.298,0,.319,.433,.029,marble),(x,.387,0,.289,.389,.036,stone)])
        bevel(x,.355,0,.441,.047,.546,stone,.032,.009)
    bevel(0,.398,0,2.118,.114,.611,marble,.047,.022)
    finish('panca',410)
    for s in sides:
        loft([(s*.777,.004,0,.377,.757,.021,stone),(s*.771,.424,0,.269,.648,.028,marble)])
    bevel(0,.413,0,2.094,.117,.779,marble,.052,.022)
    loft([(0,.503,-.189,2.088,.377,.033,marble),(0,.68,-.277,2.081,.285,.038,snow),
          (0,.786,-.318,2.082,.219,.039,marble),(0,.838,-.337,2.072,.128,.021,snow)])
    finish('sedile',280)


def palm():
    rand=Random(713)
    # Cicatrici delle vecchie foglie, a losanghe sfalsate. Il margine
    # inferiore sporge e ribatte la luce sopra la fibra scura del tronco.
    def scar(row,k,extra=0):
        k%=7
        t=row/23
        a=(k+.5*row)*tau/7+.069*sin(row*1.14)+.058*cos(3.3*k+row)
        r=.201-.04*sin(t*pi)+.058*t**4+extra+.018*cos(5.3*k+1.4*row)
        h=3.298*t+.047*sin(2.4*k+row)*sin(pi*t)
        return (.084*sin(2.93*t)+r*cos(a),h,r*sin(a)-.194*t)
    for k in range(7):
        poly([scar(0,k),scar(1,k),scar(0,k+1)],'3c332c')
        poly([scar(22,k),scar(23,k-1),scar(23,k)],'312d22')
        for i in range(22):
            p=scar(i,k)
            l=scar(i+1,k-1)
            r=scar(i+1,k)
            t=scar(i+2,k-1)
            edge=scar(i+rand.uniform(.815,1.037),k-.47,.024+rand.random()*.018)
            bark=rand.choice(['604d3b','594b3d','6b5b4b','4a4034'])
            light=tone(bark,1.18+.31*rand.random())
            dark=tone(bark,.516)
            poly([p,l,edge],[dark,rgb_of(bark),light])
            poly([p,edge,r],[dark,light,tone(bark,.73)])
            poly([l,t,r,edge],[dark,tone(bark,.71),dark,tone(bark,1.15)])
    poly([scar(23,k) for k in range(7)],'362d21',True)
    # Le fronde giovani restano erette al centro. Quelle più esterne
    # si aprono e ricadono ben oltre la corona di foglie secche.
    for j in range(39):
        rank=min(1.,j/36)
        angle=2.39996323*j+rand.uniform(-.127,.127)
        reach=.471+1.949*sin((.087+.89*rank)*pi)**.788+rand.uniform(-.112,.045)
        base=2.993+.292*rank
        tip=1.947+3.238*rank**1.25+rand.uniform(-.085,.042)
        bow=.534+.417*sin(rank*pi)-.322*rank**2+rand.uniform(-.088,.107)
        sweep=rand.uniform(-.287,.278)
        green=rand.choice(['343b24','3a4126','414f33','475336','303e2a','30422b'])
        tint=tone('57472c' if j in (0,3) else green,.822+.396*rank)
        # Due lance ancora ripiegate nel cuore della chioma.
        if j>=37:
            reach=.247 if j==37 else .36
            bow=.076
            tip=5.183 if j==37 else 5.079
        def point(u,lateral=0,hang=0):
            r=reach*u*(1+(.872-.408*rank)*u*(1-u))
            a=angle+sweep*u
            y=base+(tip-base)*u+4*bow*u*(1-u)-hang
            return (.077+r*cos(a)-lateral*sin(a),y,-.194+r*1.025*sin(a)+lateral*cos(a))
        # Rachide, nervatura chiara sotto le singole foglioline a punta.
        segments=6
        center=[Vector(point(k/segments)) for k in range(segments+1)]
        def stem(u):
            pos=u*segments
            k=min(int(pos),segments-1)
            return center[k].lerp(center[k+1],pos-k)
        for k in range(segments):
            u=k/segments
            v=(k+1)/segments
            w=.042-.038*u
            d=.042-.038*v
            spine='80613c' if k<2 else '666338'
            poly([point(u,-w),point(u,w),point(v,d),point(v,-d)],
                 [tone(spine,.72),tone(spine,.42),tone(spine,.71),tone(spine,.93)])
        pairs=21 if j<37 else 10
        for k in range(pairs):
            for s in sides:
                u=.071+(k+.217*s)*.9072/pairs
                length=sin(u*pi)**.765
                span=(.032+.387*length)*rand.uniform(.823,1.161)*(1-.579*rank**3)
                if j>=37:span*=.59
                lead=rand.uniform(.135,.211)+.051*rank**3
                v=u+min((1-u)*.92,lead)
                drop=span*(rand.uniform(.34,.96)*(1.16-.687*rank)-.482*rank**3)
                c=tone(tint,rand.uniform(.76,1.21)*(.92 if s>0 else 1.03))
                poly([stem(u),stem(min(1.,u+1.285/pairs)),point(v,s*span,drop)],
                     [tone(c,.58+.421*u),tone(c,.86+.271*u),tone(c,1.246+.34*u)],s>0)
    finish('dattilifera',2700)


def yucca():
    rand=Random(620)
    for k in range(3):
        x,z=.246*cos(k*tau/3),.309*sin(k*tau/3)
        height=.738+rand.random()*.839
        pipe((x*.632,0,z*.673),(x,height,z),.052,'79624a',.038,n=6)
        for j in range(31):
            a=j*2.39996
            d=rand.random()*.566
            y=height+.529*sin(a*1.275)+.171
            col=['304724','487436','6c9444','8b943e'][j%4]
            u=.066*cos(a+pi/2);v=.066*sin(a+pi/2)
            X=x+cos(a)*d;Z=z+sin(a)*d
            poly([(x+u,height,z+v),(X,y,Z),(x-u,height,z-v)],col,j%2==1)
    finish('yucca',196)


def bushes():
    rand=Random(620)
    # Foglie raccolte in ciuffi irregolari anziché un piano rivolto alla camera.
    for j in range(10):
        theta=j*2.39996323
        x=cos(theta)*.261
        z=sin(theta)*.257
        h=1.156+rand.random()*.607
        pipe((.133*x,0,.133*z),(x,h,z),.015,'5e4d32',.008,n=5)
        for k in range(8):
            a=k*2.39996323
            y=h*(.284+.092*k)
            u=.183*cos(a);v=.183*sin(a)
            poly([(x*.8,y-.134,z*.8),(x+v*.317,y+.068,z-u*.317),
                  (x+u,y+.223,z+v),(x-v*.521,y+.024,z+u*.521)],
                  [rgb_of(c) for c in ['28402e','395b32','869947','3c703a']],k%2==0)
            if k>=5:
                cyl(x+u,y+.215,z+v,.082,.084,'c54c59' if k%2 else 'ed9b8f',.036,5)
    finish('oleandro',922)
    # Cipresso italiano in filare.
    cyl(0,0,0,.118,1.772,'6c4a34',.058,7)
    for j in range(6):
        x=.177*cos(j*2.3999);z=.186*sin(j*2.3999)
        h=4.26+rand.random()*1.123
        loft([(x,.991+rand.random()*.332,z,.174,.234,.071,'27372d'),
              (x*1.21,1.997,z*1.205,.563,.611,.182,'253b2d'),
              (x*1.227,h*.646,z*1.269,.67,.645,.137,'2c502f'),
              (x*.876,h*.853,z*.813,.49,.465,.139,'4d693a'),
              (x*.435,h,z*.536,.035,.038,.006,'627f49')])
    for n in range(38):
        y=1.38+rand.random()*3.365
        angle=2.39996*n
        r=(.283+sin((y-1.3)*.756)*.241)*(.72+rand.random()*.44)
        x,z=cos(angle)*r,sin(angle)*r
        a,b=-sin(angle)*.188,cos(angle)*.188
        poly([(x+a,y,z+b),(x*.763,y+.605,z*.807),(x-a,y+.19,z-b),(x*1.24,y-.196,z*1.22)],
              ['28412a','2e5033','415831','22402c'][n%4])
    finish('cipresso',757)


def albero_viale():
    # Due fusti e ciuffi di foglie, visibili accanto al cartello su via
    # Vittorio Emanuele. Colori per vertice, nessuna trasparenza da ordinare.
    rand=Random(31186)
    for k in range(2):
        a=(-.085+.135*k,0,.042-.04*k)
        b=(-.193+.418*k,1.862+k*.317,-.238+.27*k)
        pipe(a,b,.102,'654834',.052,n=6)
        for j in range(6):
            theta=j*2.39996323+1.36*k
            r=.66+.28*rand.random()
            start=Vector(a).lerp(Vector(b),.47+.086*j)
            tip=Vector(b)+Vector((r*cos(theta),.283+.923*rand.random(),r*sin(theta)))
            pipe(start,tip,.05,'775638',.013,n=4,capped=False)
            # Volumi opachi irregolari, con il fondo in ombra e l'apice
            # illuminato. Le fronde sporgono dalla silhouette a bassa densità.
            crown=[]
            for row,(y,radius) in enumerate([(-.491,.202),(-.088,.577),(.391,.543),(.821,.174)]):
                crown.append([tip+Vector((cos(i*tau/5+.281*row)*radius*(.86+.25*rand.random()),
                              y+rand.random()*.253,
                              sin(i*tau/5+.281*row)*radius*(.78+.335*rand.random()))) for i in range(5)])
            rings(crown,['203729','365639','4c693b','82914f'])
            for n in range(9):
                t=n*2.39996323
                off=Vector((cos(t),.67*rand.random()-.33,sin(t)))
                u=Vector((-.131*sin(t),0,.131*cos(t)))
                p=tip+.417*off+Vector((0,.086+.54*rand.random(),0))
                poly([p-u,p+off*.363-Vector((0,.178,0)),p+u,p+off*.16+Vector((0,.288,0))],
                      ['395a36','4e733f','677e4b','667b37'][n%4],n%2==0)
    finish('alberoViale',816)


def scooter():
    # Motorino parcheggiato lungo via Vittorio Emanuele, fuori dal cammino.
    for x in [-.586,.622]:
        pipe((x,.249,-.063),(x,.249,.063),.249,'22282b',n=12)
        for s in sides:
            pipe((x,.249,s*.059),(x,.249,s*.072),.165,steel,n=8)
            pipe((x,.249,s*.064),(x,.249,s*.081),.083,ink,n=6)
    loft([(-.44,.221,0,.546,.312,.066,ink),(-.376,.397,0,.982,.47,.134,'6f1d21'),
          (-.426,.628,0,.887,.44,.112,'a9362e'),(-.394,.704,0,.781,.385,.134,rust)])
    bevel(-.38,.683,0,.877,.122,.425,rubber,.133,.029)
    box(-.843,.588,0,.049,.091,.245,'ee5d41')
    box(.11,.33,0,.785,.082,.336,ink,.053)
    loft([(.374,.363,0,.138,.379,.052,'7a2724'),(.467,.628,0,.197,.438,.074,rust),
          (.551,.926,0,.162,.302,.044,red)])
    for s in sides:
        pipe((.591,.252,s*.095),(.522,.649,s*.095),.037,silver,n=6)
        pipe((.46,.92,s*.075),(.402,1.055,s*.33),.023,steel,n=5)
        pipe((.402,1.055,s*.32),(.387,1.053,s*.428),.035,rubber,n=5)
        pipe((.402,1.055,s*.33),(.467,1.291,s*.331),.009,silver,n=4)
        pipe((.456,1.284,s*.336),(.486,1.284,s*.336),.058,rubber,n=6)
    box(.559,.998,0,.198,.187,.307,red,.062)
    pipe((.636,.997,0),(.683,.997,0),.084,snow,n=9)
    box(.633,.542,0,.439,.059,.203,rust,.068)
    pipe((-.161,.331,.174),(-.281,.007,.35),.017,steel,n=4)
    finish('motorino',760)


cascella()
seat()
scooter()
palm()
yucca()
bushes()
albero_viale()
