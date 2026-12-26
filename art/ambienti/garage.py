"""Rotabili e contenitori del garage. Componenti originali per ambienti.py.
Il muso è rivolto a X positivo. Nessun marchio o targa reali."""
import random
rng=random.Random(8423)
rim='989fa0'
window='253642'
window_top='4e6872'
rear_glass='1a2a3a'


def side_quad(points,c,s):
    poly([(x,y,z*s) for x,y,z in points],c,s==-1)


def wheel(x,r,half,truck=False):
    for s in sides:
        # Shadow under wheel arch, tyre, rim, bolt cover and radial slots.
        def disc(start,end,ra,col,n=10):
            pipe((x,r,start*s),(x,r,end*s),ra,col,n=n)
        disc(half-.11,half-.078,1.108*r,'181d21',12)
        disc(half-.3,half-.052,r,'212530',12)
        disc(half-.055,half-.038,.724*r,'101920',12)
        disc(half-.04,half-.024,.57*r,rim,10)
        disc(half-.028,half-.011,.354*r,'5a6970',8)
        disc(half-.017,half,.173*r,silver,7)
        n=6 if truck else 5
        for j in range(n):
            angle=tau*j/n
            def point(a,k):
                return x+sin(a)*r*k, r+cos(a)*r*k,half-.022
            side_quad([point(angle+.19,.37),point(angle+.26,.548),
                       point(angle-.26,.548),point(angle-.19,.37)],ink,s)


def transverse(x,y,z1,width,h1,bevel,c):
    a=width*.5
    b=bevel
    return ([(x,y,z1-a+b),(x,y,z1+a-b),(x,y+b,z1+a),(x,y+h1-b,z1+a),
             (x,y+h1,z1+a-b),(x,y+h1,z1-a+b),(x,y+h1-b,z1-a),(x,y+b,z1-a)],c)


def cabin_glass(xlist,sill_y,upper_y,sill_z,upper_z):
    # Belt-line separation, door pillars, tinted glass and highlights.
    for sign in sides:
        for i in range(len(xlist)-1):
            b1,t1=xlist[i]
            b2,t2=xlist[i+1]
            lower=sill_z+.005
            top=upper_z+.005
            side_quad([(b1,sill_y,lower),(b2,sill_y,lower),
                       (t2,upper_y,top),(t1,upper_y,top)],
                       [rgb_of(rear_glass),rgb_of(window),rgb_of(window_top),rgb_of(window_top)],sign)
            side_quad([(b1-.03,sill_y,lower+.009),(b1+.03,sill_y,lower+.009),
                       (t1+.03,upper_y,top+.009),(t1-.03,upper_y,top+.009)],ink,sign)
        b1,t1=xlist[-1]
        side_quad([(b1-.03,sill_y,lower+.009),(b1+.03,sill_y,lower+.009),
                   (t1+.03,upper_y,top+.009),(t1-.03,upper_y,top+.009)],ink,sign)


def car(name,c,estate=False):
    # Two distinct silhouettes. The rear slants sharply on the saloon.
    sections=[(-2.39,.31,1.71,.447,.072,.67),(-2.26,.243,1.86,.603,.078,.97),
              (-1.71,.208,1.91,.713,.082,1.06),(-.98,.202,1.93,.735,.056,.97),
              (.86,.202,1.93,.716,.058,1.),(1.63,.213,1.91,.672,.084,1.04),
              (2.281,.248,1.82,.474,.067,.91),(2.397,.326,1.674,.283,.046,.68)]
    r=[transverse(x,y,0,w,h,b,tone(c,k)) for x,y,w,h,b,k in sections]
    rings([a for a,color in r],[color for a,color in r])
    # Glasshouse and painted roof.
    rear=-1.98 if estate else -1.683
    rear_top=-1.831 if estate else -1.042
    xlist=[(rear,rear_top),(-1.28,-1.01),(-.221,-.221),(.933,.347)]
    if not estate:xlist.pop(1)
    loft([((rear+.933)*.5,.874,0,.933-rear,1.774,.048,window),
          ((rear_top+.347)*.5,1.39,0,.347-rear_top,1.492,.071,window_top),
          ((rear_top+.32)*.5,1.444,0,.32-rear_top,1.472,.066,c),
          ((rear_top+.32)*.5,1.476,0,.182-rear_top,1.344,.062,tone(c,1.13))])
    cabin_glass(xlist,.924,1.384,.888,.753)
    for s in sides:
        # Lower rub strips and visible shut lines between doors.
        box(0,.438,.973*s,4.271,.071,.032,ink)
        box(-.195,.679,.973*s,.018,.442,.011,ink)
        for x in [-1.01,.066]:box(x,.805,.974*s,.195,.041,.039,rim)
        pipe((.654,.956,.83*s),(.694,.978,1.014*s),.026,ink,n=5)
        box(.669,1.015,1.03*s,.141,.098,.191,c,.037)
        box(.598,1.019,1.03*s,.011,.078,.136,window_top)
        if estate:box(-.711,1.508,.526*s,2.104,.063,.071,steel)
        # Rear and front lights. The edge strip catches the garage tubes.
        box(-2.375,.642,.61*s,.077,.166,.415,red,.023)
        box(-2.416,.697,.589*s,.02,.036,.347,'ff9458')
        box(2.347,.611,.633*s,.097,.171,.419,'e6dbba',.026)
        box(2.402,.585,.755*s,.041,.126,.094,'e9a43c')
        pipe((1.471,.921,.535*s),(.93,.938,.559*s),.015,tone(c,1.24),n=5)
        # Window pillars blend into the roof.
        pipe((.944,.918,.871*s),(.337,1.425,.739*s),.037,c,n=5)
        pipe((rear,.91,.856*s),(rear_top,1.425,.719*s),.039,c,n=5)
    box(-2.409,.621,0,.017,.336,.665,ink)
    box(-2.419,.631,0,.025,.146,.489,ivory)
    box(2.389,.581,0,.04,.219,.765,ink)
    for j in range(3):box(2.416,.525+j*.051,0,.019,.018,.758,steel)
    box(2.36,.391,0,.154,.163,1.857,ink,.049)
    box(-2.364,.422,0,.159,.173,1.875,ink,.041)
    box(2.444,.364,0,.018,.113,.487,ivory)
    wheel(-1.489,.364,1.036);wheel(1.498,.364,1.036)
    finish(name,2550)


def van(name,c,truck):
    # Short high-roof van and heavy rigid lorry.
    length=10.82 if truck else 7.24
    wide=2.634 if truck else 2.317
    half=wide*.5
    cab=2.63 if truck else 2.42
    front=length*.5
    rear=-length*.5
    deck=1.002 if truck else .767
    top=2.822 if truck else 2.158
    tire=.493 if truck else .386
    dark=tone(c,.61)
    body='d1c7ab' if truck else 'd7d1bd'
    box(0,deck*.59,0,length-.24,.414,wide*.632,ink,.079)
    box((rear+front-cab)*.5,.591,0,length-cab-.17,.266,wide*.906,steel)
    # Cab tapers into the windshield. Double windshield split and fascia.
    y0=.362 if truck else .265
    shoulder=1.452 if truck else 1.118
    rim_top=2.352 if truck else 1.916
    back=front-cab+.105
    nose=front-.191
    glassbase=front-(.262 if truck else .654)
    glasstop=glassbase-(.202 if truck else .593)
    side=half-.125
    loft([((back+nose)*.5,y0,0,nose-back,wide-.288,.087,dark),
          ((back+nose)*.5,y0+.488,0,nose-back+.132,wide-.14,.129,c),
          ((back+glassbase)*.5,shoulder,0,glassbase-back,wide-.204,.108,c)])
    loft([((back+glassbase)*.5,shoulder,0,glassbase-back,wide-.248,.081,window),
          ((back+glasstop)*.5,rim_top,0,glasstop-back,wide-.348,.093,window_top)])
    box((back+glasstop)*.5,rim_top+.068,0,glasstop-back+.072,.149,wide-.197,c,.09)
    if truck:
        loft([(back+.9,rim_top+.097,0,1.81,wide-.242,.097,c),
              (back+.557,top-.084,0,1.089,wide-.397,.143,tone(c,1.07))])
    for s in sides:
        z=s*side
        pipe((glassbase-.026,shoulder-.019,z),(glasstop-.024,rim_top+.052,s*(side-.038)),.063,c,n=6)
        box(back+.052,(shoulder+rim_top)*.5,z,.144,rim_top-shoulder+.06,.106,c)
        box(back+.303,shoulder-.167,s*(half-.082),.156,.055,.049,ink)
        box(back+.073,shoulder-.244,s*(half-.069),.021,.39,.015,ink)
        mx=glassbase-.26
        pipe((mx,shoulder+.078,z),(mx,shoulder+.177,s*(half+.07)),.034,ink,n=5)
        box(mx,shoulder+.218,s*(half+.082),.117,.344,.194,ink,.037)
        box(mx-.06,shoulder+.218,s*(half+.082),.014,.29,.137,silver)
        box(front-.112,y0+.333,s*(half-.419),.15,.22,.511,'d5d9c2',.034)
        box(front-.053,y0+.293,s*(half-.171),.101,.15,.105,'dd892e')
        box(rear-.026,.503,s*(half-.294),.101,.174,.379,'a12e21')
        box(rear-.058,.562,s*(half-.312),.075,.069,.29,'dd754a')
        # Steel side rails with stepped support struts.
        mid=-cab*.418
        for h in [.455,.678]:box(mid,h,s*(half-.169),length*.294,.068,.084,steel)
        for dx in [-.12,.12]:box(mid+dx*length,.587,s*(half-.183),.089,.53,.07,ink)
        for dx in (-.342,-.11,.1,.23):
            box(dx*length,deck,.989*s*half,.092,.084,.043,'f4b24c')
    box(front-.107,y0+.041,0,.2,.26,wide-.126,ink,.048)
    box(front-.067,y0+.442,0,.116,.495,wide*.453,ink)
    for j in range(4):box(front-.005,y0+.284+j*.082,0,.018,.026,wide*.42,rim)
    box(front-.001,.467,0,.016,.143,.58,paper)
    # Rain gutter, ribbed body, trim and the cargo doors with hinges.
    cargo=length-cab-.064
    cx=rear+cargo*.5+.021
    cy=(top+deck)*.5
    box(cx,cy,0,cargo,top-deck,wide-.126,body,.057)
    box(cx,deck,0,cargo+.023,.113,wide-.063,ink,.017)
    box(cx,top-.051,0,cargo+.03,.123,wide-.061,silver,.03)
    for s in sides:
        box(cx,deck+.221,s*(half-.049),cargo-.096,.138,.049,c)
        for dx in (-.482,-.338,.338,.482):
            box(cx+cargo*dx,cy,s*(half-.053),.069,top-deck-.114,.06,steel)
        box(rear-.028,cy,s*(half*.45),.042,top-deck-.177,half-.191,body)
        for a in [.183,.674]:
            pipe((rear-.084,deck+.056,s*half*a),(rear-.084,top-.051,s*half*a),.031,steel,n=5)
            box(rear-.104,deck+.383,s*half*a,.083,.15,.138,ink)
        box(rear-.105,deck+.202,s*half*.426,.061,.079,.689,c)
    box(rear+.018,cy,0,.068,top-deck-.055,wide-.272,steel)
    box(rear-.019,.456,0,.13,.183,wide-.274,ink)
    box(rear-.101,.458,0,.032,.142,.58,paper)
    wheel(front-1.10,tire,half+.071,truck)
    wheel(rear+1.23,tire,half+.071,truck)
    if truck:wheel(rear+2.379,tire,half+.071,truck)
    finish(name,3550)


def container(name,c):
    # 3.8 x 2.4 x 2.3. Partly faded paint and corrugated cladding.
    box(0,1.207,0,3.713,2.345,2.221,tone(c,.763),.067)
    for s in sides:
        for y in (.075,2.356):
            box(0,y,s*1.099,3.817,.153,.118,tone(c,.944))
        for j in range(15):
            x=-1.612+j*.23
            shade=tone(c,.862+rng.random()*.216)
            side_quad([(x-.092,.149,1.106),(x-.051,.164,1.147),
                       (x-.051,2.288,1.147),(x-.092,2.307,1.106)],tone(shade,.68),s)
            side_quad([(x-.052,.164,1.147),(x+.052,.164,1.147),
                       (x+.052,2.288,1.147),(x-.052,2.288,1.147)],shade,s)
            side_quad([(x+.051,.164,1.147),(x+.092,.149,1.106),
                       (x+.092,2.307,1.106),(x+.051,2.288,1.147)],tone(shade,1.085),s)
        for t in sides:
            box(t*1.851,1.211,s*1.093,.138,2.445,.121,tone(c,.91))
            box(t*1.883,.118,s*1.119,.135,.188,.119,'424443')
            box(t*1.883,2.328,s*1.119,.135,.188,.119,'575855')
            box(t*1.878,1.226,s*.526,.073,2.134,1.011,tone(c,.91))
            for z in [.152,.812]:
                pipe((t*1.956,.118,s*z),(t*1.956,2.315,s*z),.036,steel,n=6)
                box(t*1.96,.663,s*z,.092,.16,.13,ink)
                box(t*1.999,.662,s*(z+.082),.043,.044,.231,silver)
    finish(name,1600)


car('berlina','913a31')
car('familiare','3b606f',True)
van('furgone','246e80',False)
van('motrice','ad4932',True)
for name,c in [('cassone_rosso','b95332'),('cassone_blu','326174')]:
    container(name,c)
