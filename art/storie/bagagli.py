"""Guardaroba. Smalti da viaggio, stemmi e abito drappeggiato."""


def medallion(kind,x,y,z,r):
    # La toppa cucita sui due lati resta identificabile girando la valigia.
    color=('83212b','14386f','fff1c8')[kind]
    with frame(x,y,z):
        disk(0,0,0,r*1.04,walnut,20)
        disk(0,0,.0013,r,('ffbc50',bright,'efc16b')[kind],20)
        disk(0,0,.0027,r*.888,color,20)
        if kind==0:
            star=[(sin(i*pi/5)*r*(.825 if i%2==0 else .388),
                   cos(i*pi/5)*r*(.825 if i%2==0 else .388)) for i in range(10)]
            plate(star,.004,'ffdc65')
            for i in range(0,10,2):
                plate([star[i],star[(i+1)%10],(0,0)],.005,'fff1ae')
        elif kind==1:
            disk(0,r*.484,.004,r*.245,paper,12,r*.12)
            panel(0,-r*.085,.004,r*.15,r*.97,paper)
            panel(0,r*.175,.004,r*.861,r*.137,paper,.003)
            plate([(u*r,v*r) for u,v in [
                (-.74,-.146),(-.397,-.246),(-.513,-.313),(-.32,-.452),(0,-.496),
                (.32,-.452),(.513,-.313),(.397,-.246),(.74,-.146),(.68,-.52),
                (.609,-.425),(.376,-.62),(0,-.769),(-.376,-.62),(-.609,-.425),(-.68,-.52)]],.0042,paper)
        else:
            heart=[(0,.375),(.21,.56),(.43,.577),(.61,.49),(.696,.31),
                   (.691,.131),(.573,-.095),(0,-.676),(-.573,-.095),
                   (-.691,.131),(-.696,.31),(-.61,.49),(-.43,.577),(-.21,.56)]
            plate([(u*r*1.07,v*r*1.09) for u,v in heart],.004,'0b4e43')
            plate([(u*r,v*r) for u,v in heart],.005,'20ae67')
            plate([(-.55*r,.21*r),(-.498*r,.419*r),(-.303*r,.458*r),(-.46*r,.342*r)],.006,'9df1b9')


def strap(offset,length,d,w,c,b,diagonal=False):
    # Giro continuo da un dorso all'altro, con risvolti sui bordi bisellati.
    a=length*.5
    k=d*.5+.003
    h=a+.002
    rail=[(-h+b,k), (h-b,k), (h,k-b), (h,-k+b), (h-b,-k),
          (-h+b,-k),(-h,-k+b),(-h,k-b),(-h+b,k)]
    if diagonal:
        sections=[[(offset+q*w+max(-a+b,min(y,a-b))*.394,y,z) for q in (-.5,.5)]
                  for y,z in rail]
        loft(sections,[c]*len(rail),ends=None,closed=False)
        for side in S:
            for sign in S:
                tilt=(a-b)*.394
                with frame(ry=pi if side<0 else 0):
                    u=sign*.022
                    line((u-tilt*side,-a+b),(u+tilt*side,a-b),k+.001,.005,navy)
    else:
        sections=[[(offset+q*w,y,z) for q in (-.5,-.4,.4,.5)] for y,z in rail]
        loft(sections,[[tint(c,.66),tint(c,.92),tint(c,1.08),tint(c,.68)]]*len(rail),
             ends=None,closed=False)
        for i in range(6):
            panel(offset+w*.315,-a*.59+i*a*.232,k+.001,.0018,.018,tint(c,1.48))


def clasp(x,y,z,w,c,hardware):
    with frame(x,y,z):
        shell(0,0,.003,w+.014,.049,.008,hardware,.007,.002,ends='tip')
        panel(0,0,.008,w-.003,.032,tint(c,.65),.002)
        panel(0,.009,.009,.0054,.021,hardware)
        panel(0,.022,.009,w-.006,.003,butter)
        panel(0,-.045,.001,w*.91,.041,tint(c,.9),.005)
        for i in range(3):
            disk(0,-.04-.018*i,.003,.003,walnut,6)


def luggage_tag(kind,x,y,z):
    # Cartoncino con occhiello, sigla del porto e codice a barre.
    a=(-.28,.27,-.32)[kind]
    with frame(x,y,z,rz=a):
        eye=transform @ Vector((0,-.041,.003))
        card=[(-.043,-.159),(.043,-.159),(.043,-.055),(.022,-.024),
              (-.021,-.024),(-.043,-.055)]
        loft([[(u,v,w) for u,v in card] for w in (-.002,0)],
             [cork,('ffe2a6','ffefd3','ffd6ad')[kind]])
        panel(0,-.15,.001,.086,.016,('ca502a',red,sea)[kind])
        disk(0,-.041,.0017,.011,brass,8)
        disk(0,-.041,.0028,.006,walnut,6)
        medallion(kind,0,-.069,.0011,.0165)
        lettering(('LMP','LIN','PE')[kind],0,-.103,.0018,.021,ink)
        for i,w in enumerate((2,6,2,4,2,6,4,2,2,3)):
            panel(-.033+i*.0073,-.13,.001,w*.001,.015,slate)
    # Il laccio attraversa l'occhiello e abbraccia davvero la maniglia.
    grip=.058 if x>0 else -.058
    cable([eye,(eye.x,y+.002,z-.024),(grip,y+.018,.053),(grip,y+.019,.035),
           (grip,y+.012,.021),(grip,y-.012,.021),(grip,y-.017,.04),
           (grip,y-.003,.055),(eye.x-.005,y-.011,z-.033),eye-Z*.005],
          .0034,bronze,4)


def suitcase(kind):
    w,h,d,r,b,c,strapc,hardware=[
        (.463,.591,.256,.061,.025,'db3431','96502b','f2af4e'),
        (.488,.549,.274,.047,.022,'2665c9','eda640','e6e1ca'),
        (.444,.621,.256,.082,.026,'249461','5a3429','d79b5a'),
    ][kind]
    f=d/2
    bottom=.066
    top=bottom+h
    mid=bottom+h*.5
    shell(0,mid,0,w,h,d,c,r,b,3)
    # Cerniera incassata tra le due metà, con profilo in ottone.
    shell(0,mid,-.037,w+.004,h+.004,.024,tint(c,.5),r,k=3,ends=None)
    shell(0,mid,-.037,w+.006,h+.006,.006,hardware,r,k=3,ends=None)
    for s in S:
        with frame(ry=pi if s<0 else 0):
            stripe(0,mid,f+.001,w-2*b-.008,h-2*b-.008,.005,tint(c,.63),r-b,2)
            stripe(0,mid,f+.002,w-2*b-.022,h-2*b-.022,.003,tint(c,1.23),r-b-.006,2)
            if kind==1:
                for i in (-2,-1,1,2):
                    panel(i*.081,mid,f+.001,.031,h-.107,tint(c,.76),.012,2)
                    panel(i*.081+.005,mid+.002,f+.0017,.019,h-.118,tint(c,1.095),.007)
            # Rinforzi in pelle rivettati, tagliati sul raggio della scocca.
            for side in S:
                for level in S:
                    a=w*.5-b-.002
                    t=h*.5-b-.002
                    rr=r-b+.006
                    patch=[(a-rr-.032,t),(a-rr,t),(a-rr*.32,t-rr*.32),(a,t-rr),(a,t-rr-.032)]
                    plate([(side*x,mid+level*y) for x,y in patch],f+.004,
                          (walnut,'cc9b58','492e2b')[kind])
                    disk(side*(a-rr*.59),mid+level*(t-rr*.59),f+.005,.0064,hardware,7)
            medallion(kind,0,mid+.01,f+.009,(.113,.113,.124)[kind])
            for px,py,span in ((-.058,-.196,.038),(.096,.174,.031),(.106,.164,.015),(.064,-.208,.026)):
                chip(px,mid+py,f+.004,span,mix(c,ivory,.505),-.23)
    if kind==0:
        with frame(0,mid,0):
            for side in S:
                strap(side*.156,h,d,.037,strapc,b)
                clasp(side*.156,-.108,f+.005,.037,strapc,hardware)
    elif kind==1:
        with frame(0,mid,0):
            strap(0,h,d,.068,strapc,b,True)
            with frame(0,0,f+.005,rz=-.375):
                clasp(0,-.158,.002,.062,strapc,hardware)
    elif kind==2:
        with frame(0,mid,0,rz=pi/2):
            for side in S:
                strap(side*.185,w,d,.039,strapc,b)
                clasp(side*.185,.061,f+.005,.039,strapc,hardware)
    # Impugnatura telescopica, ponticelli laterali e maniglia da cabina.
    reach=(.074,.095,.063)[kind]
    back=-f+.051
    for s in S:
        x=reach*s
        cyl(x,top-.004,back,.020,.023,rubber,n=7)
        cyl(x,top+.018,back,.012,.823-top,zinc,n=7,ends=None)
        cyl(x,.812,back,.016,.027,black,n=7)
        shell(s*.092,top+.008,.037,.044,.023,.043,hardware,.004)
        # Ruote posteriori e coppia di rotelle piroettanti sotto la scocca.
        hub=s*(w*.5-.064)
        box(hub,.058,-f+.052,.055,.036,.074,ink)
        foot(hub,.035,-f+.052,.035)
        box(hub,.058,f-.058,.046,.039,.043,slate)
        pipe((hub-.019,.031,f-.054),(hub+.019,.031,f-.054),.031,black,n=8)
        with frame(hub,.031,f-.054,ry=s*pi/2):
            disk(0,0,.020,.013,zinc,7)
    shell(0,.833,back,reach*2+.048,.034,.044,(walnut,rubber,walnut)[kind],.014,.005,2)
    panel(0,.835,back+.023,.069,.009,steel,.003)
    cable([(-.091,top+.01,.038),(-.07,top+.047,.037),(-.054,top+.05,.037),
           (.052,top+.05,.037),(.07,top+.047,.037),(.091,top+.01,.038)],.013,strapc,7)
    for ty in S:
        box(w*.5+.006,mid+ty*.091,0,.018,.036,.041,hardware)
    cable([(w*.5,mid-.091,0),(w*.5+.033,mid-.062,0),(w*.5+.036,mid+.062,0),
           (w*.5,mid+.091,0)],.014,strapc,7)
    luggage_tag(kind,(-.08,.088,.091)[kind],top+.047,f+.025)
    finish(('st_bagRed','st_bagBlue','st_bagGreen')[kind],.85,(-1.29,-.48,.35)[kind])


for kind in range(3):
    suitcase(kind)


def dress():
    # Tre piedi curvi di faggio sotto la colonna tornita.
    lathe(ZERO,Y,[(.054,.031,walnut),(.087,.043,saddle),(.121,.034,leather),(.128,.033,brass),
                  (.143,.022,walnut),(.172,.027,leather),(.188,.019,walnut),(.432,.016,saddle),
                  (.439,.029,gold),(.46,.037,walnut)],10,lustre=.15)
    for i in range(3):
        with frame(ry=tau*i/3+.29):
            cable([(0,.086,.02),(0,.105,.068),(0,.102,.127),(0,.088,.157),
                   (0,.034,.185),(0,.024,.208)],.019,saddle,5,ends='tip')
            cyl(0,0,.207,.026,.023,brass,.019,8)
    # Pieghe radiali della gonna. Il taglio si solleva leggermente sul fianco.
    wine,crimson,silk='780e29','c41630','ee2b36'
    skirt=[]
    light=[]
    for y,a,b,shift,ripple,color in [
        (.275,.346,.275,-.056,1.,wine),
        (.288,.355,.281,-.053,1.,silk),
        (.301,.356,.282,-.052,1.,'ffad63'),
        (.313,.354,.281,-.050,.99,'b41729'),
        (.352,.346,.268,-.046,.92,'ea2737'),
        (.572,.284,.225,-.033,.82,'cf132f'),
        (.813,.218,.173,-.014,.51,'d81a29'),
        (.977,.173,.129,.001,.20,'e82835'),
        (1.076,.125,.098,.006,.11,wine),
        (1.132,.119,.097,.005,.12,crimson),
        (1.217,.154,.118,.008,.102,silk),
        (1.283,.174,.133,.008,.07,crimson),
        (1.321,.174,.132,.007,.04,silk),
        (1.333,.172,.13,.006,.04,'fd5a4a'),
    ]:
        ring,shades=[],[]
        for j in range(32):
            t=tau*j/32
            angle=t+.133*(1.15-y)
            fold=.62*sin(9*t+.45)+.28*sin(7*t+1)+.24*sin(5*t-1)
            spread=1+ripple*.156*fold
            x=a*spread*sin(angle)+.013*ripple
            z=b*spread*cos(angle)+shift
            bottom=(.038*sin(angle+.67)+.016*cos(4*angle+1)+.012*fold)*ripple**2
            # Due lobi davanti e una scollatura dolce sul dorso.
            neckline=min(1.,max(0.,(y-1.255)/.066))
            bust=.026*cos(t)-.049*max(0.,cos(t))**18
            dart=.018*sin(angle-.41)*max(0.,1-abs(y-1.107)/.39)
            ring.append((x,y+bottom+neckline*bust+dart,z))
            shine=.99+.315*fold*ripple+.09*cos(2*t+.45)+.056*sin(3*t+y*19)
            shades.append(tint(color,shine))
        skirt.append(ring)
        light.append(shades)
    loft(skirt,light,ends='base',smooth=True)
    # Sottile bordo rimboccato verso la tela, chiude la scollatura.
    loft([skirt[-1],[(x*.79,y-.023,z*.68) for x,y,z in skirt[-1]]],
         [light[-1],wine],ends=None,smooth=True)

    def form(rows,n=14):
        rings,shades=[],[]
        for y,w,d,z,c in rows:
            rings.append([(w*sin(j*tau/n),y,z+d*cos(j*tau/n)) for j in range(n)])
            shades.append(c)
        loft(rings,shades,smooth=True)

    # Tela del busto, attacchi delle braccia e pomolo in legno del manichino.
    form([(1.222,.13,.091,0,cork),(1.312,.159,.112,.009,'ddb492'),
          (1.373,.18,.099,.003,'f7dcaa'),(1.418,.192,.086,-.005,'ecd5ad'),
          (1.446,.156,.078,-.007,'fce6bc'),(1.469,.078,.062,-.002,'e1bc92'),
          (1.511,.057,.058,0,'d7ac85'),(1.561,.056,.055,0,'edc99f')])
    for s in S:
        with frame(s*.168,1.396,-.002,ry=s*pi/2):
            lathe(ZERO,Z,[(.001,.059,saddle),(.02,.06,cork),(.026,.05,leather),(.033,.033,saddle)],10)
            disk(0,0,.034,.015,brass,8)
        route=[(1.326,.115,.111),(1.395,.132,.079),(1.438,.133,.049),
               (1.451,.131,.004),(1.449,.129,-.042),(1.411,.126,-.075),
               (1.306,.102,-.092),(1.292,.091,-.091)]
        bands=[]
        for y,x,z in route:
            bands.append([(s*x+off,y,z) for off in (-.016,-.009,.013,.017)])
        loft(bands,[[wine,silk,crimson,'ff6650']]*len(bands),ends=None,closed=False,smooth=True)
    lathe((0,1.55,0),Y,[(0,.059,walnut),(.013,.065,brass),(.022,.058,saddle),
          (.028,.031,walnut),(.042,.02,brass),(.057,.041,leather),
          (.08,.038,saddle),(.096,.018,cork),(.1,.011,gold)],12,lustre=.175)

    # Fascia appuntata da un lato, fibbia ovale e pietra sfaccettata.
    bands=[]
    for y,r,t in [(1.072,.131,.105),(1.082,.131,.105),(1.121,.125,.104),(1.127,.124,.103)]:
        bands.append([(r*sin(j*tau/16),y+.015*sin(j*tau/16-.4),.006+t*cos(j*tau/16)) for j in range(16)])
    loft(bands,[wine,'b31528','871129','f58546'],ends=None,smooth=True)
    with frame(-.068,1.088,.101,ry=-.5):
        rod(0,0,0,.028,.008,gold,n=10)
        rod(0,0,.008,.021,.014,sea,.009,8,smooth=False)
        disk(-.004,.003,.0225,.004,bright,5)

    # Foulard annodato alla spalla. Due lembi ondulati con bordo e frange.
    honey,ochre,sun,flash='ffb417','d67f16','ffda2e','fff184'
    collar=[]
    for y,r,d,sag in [(1.455,.101,.091,.044),(1.47,.112,.108,.045),
                      (1.49,.102,.098,.028),(1.506,.091,.094,.019),
                      (1.515,.094,.093,.015),(1.534,.08,.08,.017),
                      (1.536,.055,.054,.013)]:
        collar.append([(r*sin(j*tau/16),y-sag*cos(j*tau/16-.31)+.009*sin(j*tau/8),
                        .009+d*cos(j*tau/16)) for j in range(16)])
    collar.insert(0,[(x*.44,y-.003,z*.49) for x,y,z in collar[0]])
    loft(collar,[bronze,ochre,honey,sun,honey,flash,sun,ochre],ends=None,smooth=True)
    with frame(.083,1.46,.071,rz=-.32):
        lathe(ZERO,Y,[(-.037,.028,ochre),(-.019,.051,sun),(.022,.053,honey),
                      (.039,.038,flash)],8,lustre=.17)
        rod(0,0,.045,.016,.01,brass,.012,8,ends='tip')
        rod(0,0,.055,.012,.007,paper,.007,8,ends='tip')
    def silk_end(path,front=True):
        strips,shades=[],[]
        for i,(x,y,z,w,turn) in enumerate(path):
            # La larghezza segue il profilo della spalla anche nei tratti
            # quasi orizzontali, dove un nastro parallelo a X si ripiegherebbe.
            a,b=path[max(i-1,0)],path[min(i+1,len(path)-1)]
            across=Vector((b[1]-a[1],a[0]-b[0])).normalized()
            strip=[]
            for j in range(5):
                step=(j-2)*.25*w
                dx,dy=across*(step*cos(turn))
                strip.append((x+dx,y+dy,z+step*sin(turn)+.006*cos(j*2.83+i*.5)))
            strips.append(strip)
            shades.append([honey,flash,sun,honey,sun] if i!=1 else [ochre,leather,brass,bronze,honey])
        # Sezione tubolare piatta, due facce anche quando il lembo si torce.
        loft(strips,shades,ends=None,closed=False,smooth=True,reverse=not front)
        inside=[[(x,y,z+(-.0018 if front else .0018)) for x,y,z in strip] for strip in strips]
        loft(inside,[honey]*len(inside),ends=None,closed=False,smooth=True,reverse=front)
        for j,(x,y,z) in enumerate(strips[0]):
            tip=(x+.006,y-.023+(j%2)*.007,z)
            pipe((x,y+.004,z),tip,.0032,gold,n=4,ends=None)
    silk_end([(.172,1.037,.157,.091,.18),(.167,1.058,.159,.09,.19),(.165,1.066,.159,.09,.2),
              (.136,1.164,.154,.072,.44),(.105,1.239,.168,.078,.09),
              (.103,1.274,.164,.082,-.21),(.13,1.356,.113,.063,-.51),(.124,1.391,.102,.069,-.46),
              (.094,1.463,.098,.067,-.29)])
    silk_end([(.282,1.182,-.104,.097,-.31),(.28,1.201,-.114,.09,-.25),
              (.276,1.21,-.117,.089,-.23),(.259,1.295,-.119,.077,.27),(.228,1.343,-.063,.073,.28),
              (.208,1.409,.018,.062,.36),(.163,1.445,.061,.069,-.38),(.086,1.455,.084,.057,.32)],False)
    finish('st_dress',1.65,1.27)


dress()
