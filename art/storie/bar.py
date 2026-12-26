"""Ancora calde • Carrello, banco delle comande e cassa termica."""


def order(number,small=False):
    """Scontrino in piano, sul fronte o appeso al bordo della mensola."""
    w=.109 if small else .157
    h=.169 if small else .239
    panel(.003,-.002,0,w,h,'996940',.002)
    panel(0,0,.001,w,h,paper,.003)
    panel(0,h*.267,.002,w-.016,.004,red)
    lettering(number,0,h*.376,.002,.024 if small else .031,navy)
    for i in range(5):
        y=h*(.212-i*.096)
        panel(-w*.362,y,.002,.009,.009,red if i<3 else teal)
        panel(-w*.077,y,.002,w*(.315+.079*(i%3)),.004,slate)
        panel(w*.315,y,.002,w*.154,.006,navy)
    panel(0,-h*.247,.002,w-.018,.0027,red)
    for i in range(13):
        panel((i-6)*w*.061,-h*.357,.002,w*.018*(i%3+1),.023,slate)


def arancina(x,y,z,r,seed,cut=False):
    """Crosta irregolare a spicchi con mezzi toni più scuri alla base."""
    rng=Random(seed)
    n=10 if cut else 8
    rings,colors=[],[]
    for altitude,radius,c in [(0,.519,'8b3919'),(.27,.876,'cc5818'),(.88,1,'eb8020'),
                               (1.32,.877,'fa9d27'),(1.71,.487,'efa336'),(1.87,.194,'ffc753')]:
        ring=[]
        samples=[]
        for i in range(n):
            angle=tau*i/n
            dist=radius*r*rng.uniform(.942,1.076)
            v=altitude*r*(rng.uniform(.974,1.06) if altitude else 1)
            rz=z+dist*cos(angle)
            if cut:
                rz=min(z+.39*r,rz)
            ring.append((x+dist*sin(angle),y+v,rz))
            samples.append(tint(c,rng.uniform(.80,1.114)))
        rings.append(ring)
        colors.append(samples)
    loft(rings,colors,ends='tip')
    if cut:
        with frame(x,y+r*.879,z+r*.405):
            disk(0,0,0,r*.862,'c05c1d',11)
            disk(0,0,.001,r*.761,'ffedb9',10)
            plate([(u*r,v*r) for u,v in [(-.44,.21),(-.24,.39),(.04,.44),(.38,.337),
                   (.51,.126),(.44,-.15),(.237,-.308),(.141,-.491),
                   (-.227,-.46),(-.482,-.108)]],.002,'a13814')
            disk(-.012,.003,.003,r*.174,'f1a448',6)
            disk(.012,.006,.003,r*.105,'71a036',6)
            disk(.004,-.016,.003,r*.083,'e7b536',5)
            disk(-.017,-.015,.003,r*.072,'9bca42',6)
            for j in range(13):
                a=j*tau/13
                chip(.59*r*cos(a),.59*r*sin(a),.003,.013,'ebb861',a+1)
    # Frammenti di pangrattato sulla metà esposta dell'arancina.
    for j in range(12):
        k=2+j%3
        i=rng.randrange(n)
        p,q,t=map(Vector,(rings[k][i],rings[k][(i+1)%n],rings[k+1][i]))
        normal=(q-p).cross(t-p).normalized()
        a=p.lerp(q,rng.uniform(.06,.53))+(t-p)*rng.uniform(.06,.33)+normal*.0013
        if cut and a.z>z+.3*r:
            continue
        face(row([a,a+(q-p)*.157,a+(t-p)*.257],rng.choice(('ffd174','ad511a','ffd492'))))


def box_lunch(x,y,z,w,d,h):
    """Scatola da rosticceria con chiusura ripiegata e fascia cerata."""
    with frame(x,y,z):
        slab(0,h*.366,0,w*.934,h*.732,d*.934,'e7c288',.014,ends=None)
        slab(0,h*.74,0,w,h*.29,d,ivory,.015,ends='tip')
        for s in S:
            with frame(ry=s*pi/2):
                panel(0,h*.333,w*.467+.001,d*.868,.03,sea)
                plate([(-d*.41,h*.879),(d*.402,h*.879),(d*.043,h*1.14),
                       (-d*.073,h*1.14)],w*.451,'e2be94')
            with frame(ry=0 if s==1 else pi):
                panel(0,h*.33,d*.467+.001,w*.91,.033,sea)
                panel(0,h*.241,d*.467+.002,w*.92,.004,gold)
                panel(0,h*.791,d*.501,w*.923,.009,orange)
                # Due grandi falde del coperchio.
                face(row([(-w*.45,h*.868,d*.472),(w*.45,h*.868,d*.472),
                          (w*.45,h*1.13,0),(-w*.45,h*1.13,0)],paper if s==1 else ivory))
        shell(0,h*1.127,0,w*.475,h*.188,.024,ivory,.008)
        panel(0,h*1.131,.013,w*.321,.008,teal)
        with frame(0,h*.445,d*.47+.002):
            disk(0,0,0,.034,orange,10)
            disk(0,0,.001,.025,butter,10)
            for j in range(5):
                with frame(rz=tau*j/5):
                    plate([(-.011,.016),(.011,.016),(0,.002)],.002,orange)


def cart():
    # Due ripiani color mare, profilo in ottone e telaio cromato.
    for level in (.157,.775):
        slab(0,level-.029,0,.856,.06,.501,sea,.037,.008,1,ends='base')
        slab(0,level-.024,0,.863,.012,.508,brass,.038,ends=None)
        slab(0,level+.006,0,.851,.016,.495,'f5ddaf',.037)
    for side in S:
        x=side*.37
        for direction in S:
            z=direction*.204
            foot(x,.051,z,.053,Z)
            box(x,.09,z,.039,.079,.047,slate)
            cyl(x,.149,z,.018,.593,zinc,n=7,ends=None)
            for y in (.166,.686):
                cyl(x,y,z,.023,.049,brass,n=7,ends='tip' if y<.3 else 'base')
        cable([(x,.691,-.19),(side*.473,.803,-.19),(side*.484,.82,-.166),
               (side*.484,.82,.166),(side*.473,.803,.19),(x,.691,.19)],.019,zinc,6,ends=None)
        pipe((side*.484,.82,-.114),(side*.484,.82,.114),.023,walnut,n=7)
        pipe((x,.25,-.21),(x,.25,.21),.013,steel,n=6,ends=None)
        with frame(ry=0 if side==1 else pi):
            pipe((-.375,.256,.218),(.375,.256,.218),.011,zinc,n=7,ends=None)
            shell(0,.596,.213,.736,.178,.033,sea,.027)
            stripe(0,.596,.232,.717,.162,.007,gold,.021)
            for s in S:
                for i in range(3):
                    panel(s*(.19+i*.012),.593+(i-1)*.025,.233,.132-i*.024,.008,gold)
            lettering('BAR',0,.596,.235,.072,ivory,.168,.67)
            chip(-.315,.545,.232,.041,'c5ccb5',.29)
            chip(.074,.529,.232,.078,'98b7a4',.021)
            chip(.134,.533,.232,.018,ivory,.065)
    # Piatti di ricambio e confezione per il secondo giro.
    with frame(-.181,.175,0,ry=.109):
        box_lunch(0,0,0,.277,.271,.212)
    stack=[]
    for i in range(4):
        y=i*.029
        stack.extend([(y,.084 if not i else .105,'a6b0a7'),(y+.017,.133,paper),(y+.024,.133,ivory)])
    stack.extend([(.115,.118,bright),(.102,.087,'dfe2d2')])
    lathe((.169,.175,.008),Y,stack,10,ends='tip',smooth=False)
    # Vassoio da servizio con bordo rialzato, tovagliolo e cinque arancine.
    with frame(-.132,.79,0,ry=-.053):
        profiles=[]
        for w,d,y in [(.467,.337,0),(.509,.377,.024),(.508,.376,.036),(.485,.35,.036),(.458,.33,.017)]:
            profiles.append([(u,y,-v) for u,v in contour(w,d,.027,2)])
        loft(profiles,[slate,zinc,bright,'cad4cf',ivory])
        with frame(0,.019,.004,rx=-pi/2):
            panel(0,0,0,.452,.319,paper,.012)
            for side in S:
                panel(side*.203,0,.001,.012,.309,'c33b2d')
                panel(side*.191,0,.001,.004,.309,'df8261')
            crumbs=Random(72)
            for j in range(18):
                x=crumbs.uniform(-.186,.186)
                y=crumbs.uniform(-.145,-.101) if j%2 else crumbs.uniform(-.04,.04)
                disk(x,y,.002,crumbs.uniform(.0018,.0048),crumbs.choice((bronze,cork,brass)),5)
        for i,(x,z,r) in enumerate([(-.145,.077,.068),(0,.087,.07),(.146,.077,.067),
                                    (-.076,-.073,.074),(.081,-.075,.074)]):
            arancina(x,.023,z,r,31+i,cut=i==1)
    box_lunch(.252,.79,-.025,.231,.278,.165)
    # La stampa termica si piega sul bordo e ricade davanti al carrello.
    with frame(.231,.704,.267,rx=-.042,rz=-.032):
        order('12',small=True)
    with frame(.232,.792,.19,rx=-pi/2):
        panel(0,0,0,.109,.157,paper,.002)
        for i in range(4):
            panel(.002,-.04+i*.017,.001,.051+i*.008,.005,slate)
    finish('st_food',1.,-1.144)


def service_bell():
    # Leggio del servizio: piede tornito e colonna in noce, ghiera di ottone.
    lathe(ZERO,Y,[(0,.196,walnut),(.013,.214,saddle),(.035,.212,'805039'),
                  (.041,.195,gold),(.052,.185,bronze),(.079,.115,saddle),
                  (.097,.099,leather),(.111,.07,walnut),(.126,.082,brass),
                  (.142,.067,walnut),(.167,.051,saddle),(.53,.047,walnut),
                  (.541,.061,bronze),(.564,.064,brass),(.579,.057,walnut),
                  (.609,.073,leather),(.661,.123,saddle),(.689,.126,walnut)],16,lustre=.155)
    for i in range(8):
        with frame(ry=i*tau/8):
            panel(0,.343,.052,.009,.316,'a2622f',.004)
    slab(0,.692,0,.599,.037,.39,walnut,.046,.006,2)
    slab(0,.713,0,.612,.016,.427,brass,.046,0,2)
    slab(0,.735,0,.639,.044,.438,saddle,.049,.008,2)
    panel(0,.735,.221,.319,.03,walnut,.004)
    chip(-.231,.737,.22,.059,'ca8a53',.09)
    chip(.245,.73,.22,.026,'dea267',-.13)
    # Tovaglietta rigata, drappeggiata sui due bordi con passamaneria chiara.
    rails=[(-.227,.516),(-.232,.526),(-.232,.541),(-.23,.547),(-.229,.571),
           (-.232,.739),(-.213,.761),(.214,.761),(.234,.742),(.238,.581),
           (.237,.563),(.241,.558),(.241,.544),(.243,.538)]
    bands=[(-.189,'a72827'),(-.181,'e83332'),(-.177,'ffe5b6'),(-.173,'e33a34'),
           (-.148,'bd2e2e'),(-.104,'972229'),(0,'bb2630'),(.099,'bd2730'),
           (.137,'a4262e'),(.17,'db3731'),(.176,'ffcf7e'),(.182,'ffefba'),(.19,'b12c2e')]
    sections,shades=[],[]
    for i,(z,y) in enumerate(rails):
        ripple=max(0.,(.725-y)*.051)
        sections.append([(.045+x,y+ripple*cos(x*54),z+ripple*sin(x*54)) for x,c in bands])
        shades.append([(paper if i in (1,11) else gold if i in (2,10) else c) for x,c in bands])
    loft(sections,shades,ends=None,closed=False,reverse=True)
    for s,edge in ((1,sections[-1]),(-1,sections[0])):
        for j in range(16):
            x=-.13+j*.023
            a,b=next((p,q) for p,q in zip(edge,edge[1:]) if p[0]<=x<=q[0])
            _,y,z=Vector(a).lerp(Vector(b),(x-a[0])/(b[0]-a[0]))
            with frame(x,y-.013,z+s*.001,ry=0 if s==1 else pi):
                panel(0,0,0,.012,.032,ivory if j%2==0 else red)
    # Comanda numerata sul leggio, fermacarte in ottone e matita.
    with frame(-.131,.767,.008,rx=-pi/2,rz=-.142):
        shell(0,0,0,.194,.278,.013,'703829',.012)
        with frame(0,0,.009):
            order('12')
        shell(0,.127,.014,.078,.031,.016,brass,.007)
        disk(0,.127,.023,.007,walnut,6)
        pipe((-.121,-.113,.003),(-.118,.074,.003),.0085,red,n=6)
        pipe((-.118,.074,.003),(-.118,.095,.003),.0085,ivory,.001,n=6)
        pipe((-.121,-.113,.003),(-.121,-.127,.003),.009,zinc,n=6)
    # La calotta riflette la fascia chiara del cielo e il legno scuro del piano.
    with frame(.126,.761,.012):
        lathe(ZERO,Y,[(0,.13,walnut),(.008,.139,'341c21'),(.026,.139,'573128'),
                      (.035,.134,'996844'),(.042,.128,black),(.049,.118,ink)],24,lustre=.22)
        lathe(ZERO,Y,[(.05,.112,'76401a'),(.057,.124,'a15e21'),(.066,.126,'ffdf82'),
                      (.072,.115,'ad641f'),(.085,.113,'73381e'),(.103,.109,'d68320'),
                      (.119,.104,'ffe497'),(.135,.095,'ffce57'),(.158,.077,'e39024'),
                      (.171,.058,'ffbd45'),(.18,.034,'ffeb9e'),(.181,.021,'bd7323')],24,lustre=.264)
        lathe(ZERO,Y,[(.178,.026,bronze),(.19,.019,walnut),(.191,.011,steel),
                      (.218,.011,zinc),(.22,.03,brass),(.226,.035,gold),(.234,.032,butter),
                      (.239,.024,'ffe494')],14,lustre=.217)
    finish('st_bell',1.,0)


def snowflake(x,y,z,r,c):
    for i in range(6):
        with frame(x,y,z,rz=tau*i/6):
            panel(0,r*.45,0,r*.116,r*.951,c)
            for side in S:
                line((0,r*.51),(side*.24*r,.732*r),0,.1*r,c)


def drinks(x,y,z,c,accent):
    lathe((x,y,z),Y,[(0,.04,tint(c,.6)),(.018,.048,c),(.124,.047,c),(.151,.04,c),
               (.17,.022,tint(c,1.16)),(.201,.019,c),(.203,.023,accent),(.22,.023,accent)],8,lustre=.23)
    cyl(x,y+.051,z,.049,.061,'b2986d',n=8,ends=None)
    disk(x,y+.084,z+.05,.023,accent,8)


def cooler():
    # Pallet d'uso con tre traverse di appoggio e cinque tavole.
    for x in (-.318,0,.318):
        box(x,.04,0,.087,.08,.51,'915830')
    for s in S:
        box(0,.01,s*.22,.807,.02,.075,'b37647')
    for j in range(5):
        z=-.223+j*.111
        box(0,.09,z,.841,.037,.096,('c1874b','bd8049','d8a066')[j%3])
        for x in (-.333,.333):
            cyl(x,.109,z,.007,.002,slate,n=6,ends='tip')
    for j in range(4):
        grain(-.264+j*.168,.091,.272,.098,walnut)
    # L'interno ha un tono più freddo e scuro: nella cella la torcia punta
    # direttamente sul polistirolo. Lasciamo contrasto per cibo e ghiaccio.
    pale,foam,blue='8dc6da','60abd6','23649c'
    rows=[]
    for y,w,d,r in [(.108,.669,.39,.039),(.12,.708,.422,.042),(.322,.724,.434,.038),
                    (.333,.752,.461,.038),(.37,.752,.46,.033),(.37,.651,.356,.025),
                    (.225,.623,.331,.026)]:
        rows.append([(x,y,-z) for x,z in contour(w,d,r,2)])
    loft(rows,['357da2','5095bb',foam,blue,'79adc7','668fa5',blue])
    with frame(0,.369,-.193,rx=-2.315):
        slab(0,0,.195,.748,.048,.396,foam,.032,.009,2)
        slab(0,-.032,.195,.655,.026,.316,'5d92b1',.023,.006)
        with frame(0,-.047,.195,rx=pi/2):
            stripe(0,0,0,.597,.258,.009,'426b88',.029)
            for i in (-2,-1,0,1,2):
                panel(.097*i,0,0,.027,.207,'76b4c6',.011)
        with frame(0,.025,.198,rx=-pi/2):
            snowflake(0,0,0,.116,bright)
            for s in S:
                for j in range(3):
                    panel(s*.235,.051*(j-1),0,.126,.009,blue)
    for s in S:
        with frame(ry=s*pi/2):
            for x in (-.106,.106):
                rod(x,.294,.36,.025,.028,blue,n=8)
            cable([(-.106,.294,.39),(-.118,.215,.41),(-.088,.183,.411),(.088,.183,.411),
                   (.118,.215,.41),(.106,.294,.39)],.012,navy,6)
    # Scarico inferiore, nastro da trasporto e cristallo di neve stampato.
    with frame(0,.225,.2142,rx=.0297):
        disk(0,0,.004,.092,blue,16)
        snowflake(0,0,.006,.077,bright)
        for s in S:
            for j in (-1,0,1):
                panel(s*.164,.022*j,.005,.105-.024*abs(j),.007,pale)
            panel(s*.259,-.004,.003,.046,.204,blue)
            panel(s*.259,-.004,.004,.026,.204,'409ad1')
            shell(s*.259,.063,.01,.062,.047,.021,navy,.006,.003)
            panel(s*.259,.063,.022,.041,.019,zinc,.004)
        rod(-.199,-.057,0,.021,.023,bright,n=9)
        disk(-.199,-.057,.024,.014,steel,8)
    random=Random(471)
    for j in range(13):
        x=random.uniform(-.292,.292)
        y=random.uniform(.148,.309)
        if abs(x)>.107:
            chip(x,y,.213+.0297*(y-.12),random.uniform(.013,.033),pale,.32)
    # Piselli, provola legata, bevande e blocchetti di ghiaccio.
    slab(0,.27,0,.614,.082,.321,'52849d',.02,ends='tip')
    drinks(.231,.249,-.082,'9b3916','ce7e34')
    drinks(.111,.245,-.091,'257352','993028')
    with frame(-.196,.257,-.035,rz=.107):
        lathe(ZERO,Y,[(0,.074,steel),(.009,.079,zinc),(.021,.076,sea),
              (.149,.076,'157743'),(.154,.079,'91abad'),(.163,.079,'748782')],12)
        with frame(0,.164,0,rx=-pi/2):
            disk(0,0,.001,.056,slate,12,.052)
            disk(0,.008,.002,.019,slate,8,.009)
        panel(0,.094,.076,.114,.051,'bfa765',.007)
        for j in range(3):
            disk(-.032+j*.032,.094,.078,.014,'3a6e1d',8)
            disk(-.036+j*.032,.098,.079,.004,'90b549',6)
    with frame(-.038,.248,.041,rz=-.233):
        lathe(ZERO,Y,[(0,.041,'a2712a'),(.039,.08,'d3a950'),(.078,.081,'c58b3a'),
              (.125,.054,'b5873b'),(.143,.025,'af692b'),(.154,.028,saddle),
              (.161,.038,'ad8540'),(.19,.031,'ba944e'),(.197,.015,'b59739')],10)
        cable([(-.016,.15,.02),(-.038,.183,.026),(-.038,.207,.022),(-.026,.218,.019),
               (-.013,.216,.019),(-.003,.202,.019),(.006,.17,.025),(.032,.15,.006)],.004,saddle,4)
    for j in range(7):
        with frame(-.257+j*.085,.336+.013*sin(2*j),.126,ry=.461*j,rx=.366*sin(j)):
            shell(0,0,0,.072,.062,.071,('78afbb','85b9b7','6197ab')[j%3],.008,.008,ends='tip')
    finish('st_ice',.65,1.04)


cart()
service_bell()
cooler()
