"""Attrezzatura nautica. Ingombro scialuppa incluse gru: 9 x 2 m."""
orange='dc5927'
safety='f58d34'
ocean='32455a'
hull='cbc5b2'


def survival_capsule():
    # Scialuppa chiusa. Sezioni poligonali di scafo, bottazzo e tuga,
    # più profonde a poppa e rialzate in prossimità della prua.
    sections=[(-4.312,.156,.256,.139),(-4.084,.556,.172,.07),(-3.64,.728,.106,.022),
              (-2.877,.764,.096,0),(2.57,.764,.096,0),(3.262,.681,.144,.049),
              (3.957,.39,.348,.172),(4.415,.093,.554,.277)]
    def slice(x,w,dy,sheer):
        points=[(x,.178+dy,-w*.428),(x,.178+dy,w*.428),
                (x,.574+sheer,w*.884),(x,.873+sheer,w),
                (x,.918+sheer,w*.94),(x,.918+sheer,-w*.94),
                (x,.873+sheer,-w),(x,.574+sheer,-w*.884)]
        return points
    body=[slice(*s) for s in sections]
    rings(body,[hull]*len(body))
    for k in range(len(body)):
        for j in (0,1,2,7):
            colors[-len(body)*8+k*8+j]=tone(hull,.52 if j<2 else .875)
    for lower,upper,metric,col in [(.856,.951,1.04,ink),(.972,.995,1.029,linen)]:
        r=[[(x,lower+z,-w*metric),(x,lower+z,w*metric),(x,upper+z,w*metric),(x,upper+z,-w*metric)]
           for x,w,_,z in sections]
        rings(r,[col]*len(r))
    sections=[(-4.084,.3,1.161),(-3.691,.651,1.408),(-3.409,.724,1.51),
              (-2.37,.747,1.577),(1.953,.747,1.59),(2.612,.746,1.531),
              (3.45,.53,1.417),(3.894,.267,1.211)]
    r=[]
    for x,w,y in sections:
        r.append([(x,.909,-w),(x,.909,w),(x,y-.143,.903*w),
                  (x,y-.023,.672*w),(x,y,.076),(x,y-.023,-.672*w),
                  (x,y-.143,-.903*w)])
    start=len(colors)
    rings(r,[orange]*len(r))
    for i in range(len(r)):
        for j in (2,3,4,5,6):
            colors[start+7*i+j]=tone(safety,.88 if j in (2,6) else 1.)
    # Aperture per l'ispezione e piccolo posto di comando.
    loft([(.677,1.568,0,1.41,1.13,.09,red),(.677,1.758,0,1.198,.944,.105,orange),
          (.677,1.79,0,1.197,.94,.096,ink),(.677,2.035,0,.948,.884,.087,ocean)])
    box(.677,2.066,0,1.12,.09,.976,safety,.083)
    for s in sides:
        for i in range(8):
            x=-2.56+i*.692
            if i in (0,7):
                box(x,1.256,s*.696,.354,.444,.087,ivory,.043)
                box(x,1.269,s*.716,.328,.405,.082,'a34323')
                box(x+.094,1.236,s*.755,.083,.037,.028,ink)
            else:
                pipe((x,1.292,s*.66),(x,1.292,s*.717),.124,ink,n=10)
                pipe((x,1.292,s*.716),(x,1.292,s*.734),.09,window_top,n=10)
            pipe((x-.249,.859,s*.79),(x,.79,s*.836),.012,ivory,n=4,capped=False)
            pipe((x,.79,s*.836),(x+.249,.859,s*.79),.012,ivory,n=4,capped=False)
        for x in [.235,.666,1.098]:
            pipe((x,1.762,s*.477),(.677+(x-.677)*.81,2.044,s*.445),.029,orange,n=4)
        box(-1.584,1.57,s*.438,1.542,.062,.047,ivory)
    for x in [-1.886,-.539,1.743]:
        box(x,1.601,0,.746,.079,.757,red,.064)
        box(x,1.647,0,.592,.036,.661,'d48136',.061)
        box(x,1.682,0,.068,.041,.572,ivory)
    # Coppia di gru, pulegge e basamenti. La culla resta dentro il volume di collisione.
    for s in sides:
        x=2.919*s
        box(x,.123,0,1.085,.242,1.76,steel,.037)
        for side in sides:
            pipe((x,.237,.682*side),(x,.56,.655*side),.103,navy,n=5)
        pipe((x,.172,.823),(x+.34*s,2.342,.823),.128,steel,.115,n=8)
        pipe((x+.34*s,2.342,.823),(x+.329*s,2.892,.367),.118,ivory,.095,n=7)
        pipe((x+.329*s,2.892,.367),(x-.014*s,2.892,-.382),.102,ivory,.095,n=7)
        pipe((x,.183,.826),(x+.765*s,.184,.822),.121,navy,n=7)
        pipe((x+.741*s,.188,.821),(x+.115*s,1.117,.821),.078,ivory,.064,n=7)
        pipe((x+.1*s,2.78,-.236),(x+.1*s,2.78,-.434),.117,ink,n=8)
        for a in sides:
            pipe((x+.104*s,2.813,-.3),(x,1.573,a*.282),.014,rubber,n=5,capped=False)
        pipe((x,1.485,0),(x,1.71,0),.059,brass,n=6)
        for end in sides:
            box(x,1.06,end*.74,.105,.271,.022,ivory)
    finish('capsula',3250)


def landing_ring():
    n=20
    # Segmented orange and cream float with retaining rope.
    for i in range(n):
        a,b=i*tau/n,(i+1)*tau/n
        def radial(u,r):return r*cos(u),r*sin(u),0
        c=paper if i%5 in [0,1] else orange
        pipe(radial(a,.376),radial(b,.376),.086,c,n=6,capped=False)
        pipe(radial(a,.482),radial(b,.482),.012,linen,n=4,capped=False)
        if i%5==1:pipe(radial(a,.399),radial(a,.51),.019,ivory,n=4,capped=False)
    finish('anello',570)


def navigation_lights():
    # Faro rosso di poppa e traliccio radar.
    cyl(0,0,0,.819,.201,navy,.777,12)
    cyl(0,.201,0,.777,.413,steel,.587,12)
    cyl(0,.614,0,.587,.132,ink,.418,12)
    for j in range(7):
        y=.746+j*.415
        cyl(0,y,0,.419-j*.026,.417,red if j%2==0 else linen,.419-(j+1)*.026,12)
    cyl(0,3.664,0,.261,.151,navy,.71,12)
    cyl(0,3.817,0,.713,.079,ivory,n=12)
    cyl(0,3.89,0,.411,.397,'883729',n=10)
    cyl(0,4.29,0,.494,.243,navy,.093,10)
    for j in range(8):
        def radial(i,y):return .676*cos(i*pi/4),y,.676*sin(i*pi/4)
        pipe(radial(j,3.85),radial(j,4.39),.015,ivory,n=4,capped=False)
        pipe(radial(j,4.39),radial(j+1,4.39),.019,ivory,n=4,capped=False)
    finish('fanale',1050)
    for j in range(3):
        def tri(i,y):
            r=.41-.045*y
            return r*cos(i*tau/3),y,r*sin(i*tau/3)
        pipe(tri(j,0),tri(j,5.2),.062,ivory,.033,6)
        for k in range(6):
            y=k*.846
            pipe(tri(j,y),tri(j+1,y),.03,steel,n=4,capped=False)
            pipe(tri(j,y),tri(j+1,y+.846),.023,ivory,n=4,capped=False)
    cyl(0,5.032,0,.313,.191,navy,.194,9)
    cyl(0,5.222,0,.193,.18,steel,.151,9)
    finish('traliccio',510)
    box(0,.168,0,2.965,.324,.281,ivory,.067)
    box(0,.173,.147,2.852,.177,.045,steel)
    box(0,.083,0,.348,.155,.46,navy)
    finish('antenna',130)


def ship_bridge():
    # Plancia laterale di manovra. Vetrata inclinata con montanti diagonali.
    box(0,1.615,-.692,5.62,3.23,.511,ivory,.092)
    box(0,.251,-.345,5.447,.496,.251,navy)
    box(0,.606,-.345,5.448,.064,.276,brass)
    for j in range(-2,3):
        x=j*1.065
        poly([(x-.536,1.318,-.391),(x+.536,1.318,-.391),(x+.536,2.743,-.123),(x-.536,2.743,-.123)],
            [rgb_of(ink),rgb_of(ink),rgb_of('38607b'),rgb_of('608196')])
        pipe((x-.535,1.19,-.394),(x-.535,2.837,-.123),.061,navy,n=5)
        if j==2:pipe((x+.533,1.19,-.394),(x+.533,2.838,-.123),.061,navy,n=5)
        box(x,2.78,-.169,1.069,.102,.164,navy)
        box(x,1.306,-.36,1.065,.118,.218,navy)
    box(0,2.914,-.084,5.889,.198,.823,ivory,.112)
    box(0,2.885,.322,5.818,.086,.036,brass)
    box(0,1.061,-.149,5.469,.379,.573,steel)
    for j in range(-3,4):
        box(j*.715,1.115,.131,.587,.266,.097,navy)
        box(j*.715,1.136,.189,.47,.174,.022,'478a86')
        for k in range(4):box(j*.715-.204+k*.071,1.015,.198,.044,.032,.016,rust if k%2 else gold)
    finish('plancia',1050)


survival_capsule()
landing_ring()
navigation_lights()
ship_bridge()


def rotor():
    # Girante in alluminio. Il perno coincide con l'origine locale, asse +Z.
    for j in range(7):
        a=j*tau/7
        def p(r,off,z):
            return cos(a+off)*r,sin(a+off)*r,z
        poly([p(.085,-.078,.003),p(.273,-.044,.009),p(.447,.086,.011),
              p(.508,.245,.017),p(.467,.366,.001),p(.254,.303,-.012),
              p(.086,.467,-.019)],
            [rgb_of(ink),rgb_of(steel),rgb_of(fog),rgb_of(white_metal),rgb_of(fog),rgb_of(steel),rgb_of(ink)])
    pipe((0,0,-.013),(0,0,.026),.122,steel,.108,n=12)
    pipe((0,0,.019),(0,0,.034),.084,brass,.077,n=8)
    finish('rotore',114)


white_metal='cad2cd'
rotor()
