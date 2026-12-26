"""Arredi da cabina e salone. Importato da ambienti.py."""


def bunk(deluxe):
    # Due materassi, due cuscini, plaid, assi in teak e montanti cavi.
    # Il lato lungo è Z, la scaletta si trova al piede del letto.
    for y in (.31,1.46):
        box(0,y-.045,0,1.07,.145,2.14,navy)
        box(0,y-.074,0,1.074,.022,2.151,brass)
        loft([(0,y,0,1.03,2.02,.08,tone(linen,.7)),(0,y+.142,0,1.035,2.06,.08,linen),
              (0,y+.168,0,.98,2.01,.07,paper)])
        loft([(0,y+.158,-.722,.78,.453,.11,'b5a991'),
              (0,y+.219,-.715,.825,.474,.094,linen),(0,y+.277,-.703,.56,.27,.078,paper)])
        blanket='277579' if deluxe else '38536a'
        loft([(0,y+.085,.334,1.061,1.368,.051,tone(blanket,.56)),
              (0,y+.17,.336,1.055,1.362,.053,tone(blanket,.96)),
              (0,y+.202,.336,.996,1.31,.048,tone(blanket,1.21))])
        box(0,y+.205,-.25,1.067,.049,.156,ivory,.015)
        box(0,y+.219,-.128,1.065,.017,.056,brass)
        # Testata imbottita e luce da lettura.
        box(0,y+.162,-1.03,1.064,.46,.076,timber,.02)
        if deluxe:
            box(0,y+.229,-.983,.91,.26,.043,teak,.017)
            for x in (-.41,.41):box(x,y+.168,-.951,.041,.32,.034,brass)
    for sx in sides:
        for sz in sides:
            x,z=sx*.538,sz*1.04
            if deluxe:
                cyl(x,0,z,.037,2.04,silver,n=6)
                cyl(x,1.98,z,.042,.076,brass,n=6)
                cyl(x,0,z,.045,.086,ink,n=6)
            else:
                box(x,1.018,z,.058,2.036,.058,steel)
        if deluxe:
            pipe((x,1.994,-1.04),(x,1.994,.34),.023,silver,n=6)
            pipe((x,1.48,.34),(x,1.994,.34),.026,silver,n=6)
            box(x,1.72,-.34,.037,.119,1.35,timber)
        else:
            box(x,1.946,-.34,.032,.052,1.412,steel)
    for x in [.04,.456]:
        box(x,.8,1.102,.045,1.6,.049,silver)
    for j in range(5):
        box(.248,.229+j*.277,1.102,.396,.032,.067,teak)
    if deluxe:
        # Valigetta e pantofole sotto la cuccetta.
        box(-.035,.129,.451,.934,.198,.736,timber,.046)
        for x in (-.33,.27):box(x,.127,.45,.046,.2,.748,brass)
        box(-.043,.136,.853,.232,.054,.072,ink)
        for sz in [-.81,-.576]:
            box(.274,.027,sz,.374,.054,.175,navy,.048)
            box(.246,.058,sz,.104,.079,.18,linen,.02)
    finish('lit_bord' if deluxe else 'lit_passager',1200)


def lounge():
    # Due sedute imbottite su una base comune.
    for s in sides:
        box(s*.81,.187,0,.083,.374,.768,ink)
        box(s*.81,.045,0,.124,.068,.867,steel)
    box(0,.307,0,2.13,.14,.901,navy,.047)
    box(0,.372,0,2.14,.043,.923,brass,.041)
    for s in sides:
        x=s*.502
        loft([(x,.368,.065,.979,.782,.072,'21434d'),
              (x,.479,.077,1,.799,.077,'22606a'),
              (x,.525,.072,.908,.745,.077,'327b7c')])
        loft([(x,.476,-.317,.963,.136,.041,'1a3544'),
              (x,.548,-.332,1,.231,.054,'28435e'),
              (x,1.067,-.405,.984,.208,.057,'35667a'),
              (x,1.132,-.419,.878,.169,.05,'55768a')])
        box(x,1.05,-.301,.637,.19,.04,ivory,.018)
        for j in range(3):box(x+(j-1)*.177,.524,.071,.016,.009,.606,'1d4756')
        box(s*1.055,.563,.006,.064,.412,.764,navy,.026)
        box(s*1.055,.752,.006,.132,.061,.791,teak,.049)
    finish('poltrone',650)


def chart_table():
    w=2.57
    # Scrivania da carteggio con angoli smussati e cassetti.
    for s in sides:
        x=s*.989
        box(x,.086,0,.456,.172,.828,walnut,.036)
        box(x,.386,0,.496,.618,.947,timber,.034)
        box(x,.116,0,.508,.033,.95,brass,.018)
        for j in range(3):
            y=.238+j*.174
            box(x,y,.474,.426,.146,.04,teak,.017)
            box(x,y+.011,.509,.175,.038,.023,brass)
    box(0,.481,-.41,2.197,.426,.073,timber)
    box(0,.657,0,w-.076,.156,.989,walnut,.084)
    box(0,.719,0,w-.082,.034,1.005,brass,.091)
    bevel(0,.736,0,w,.079,1.048,teak,.111,.019)
    box(0,.818,0,w-.131,.012,.932,'6b3f2a',.093)
    # Piano in pelle da marina.
    box(0,.829,0,w-.212,.009,.874,'214140',.08)
    # Lampada d'ottone e diffusore smaltato.
    x,z=-.996,-.198
    cyl(x,.831,z,.121,.026,ink,.155,12)
    cyl(x,.857,z,.155,.037,brass,.093,12)
    cyl(x,.894,z,.093,.028,gold,.042,12)
    cyl(x,.922,z,.023,.24,brass,n=9)
    cyl(x,1.105,z,.19,.171,'e2a04b',.105,12)
    cyl(x,1.105,z,.194,.014,brass,.194,12)
    cyl(x,1.279,z,.106,.016,brass,.106,12)
    cyl(x,1.295,z,.023,.023,gold,.017,9)
    # Moka aperta e tazzina con piattino e manico.
    x,z=.938,.154
    cyl(x,.836,z,.123,.012,ivory,.14,10)
    cyl(x,.848,z,.14,.021,linen,.132,10)
    cyl(x,.867,z,.056,.112,paper,.089,10)
    cyl(x,.978,z,.072,.007,walnut,n=10)
    for j in range(5):
        def arc(j):return (x+.074+.066*sin(j*pi/5),.923+.044*cos(j*pi/5),z)
        pipe(arc(j),arc(j+1),.01,paper,n=4,capped=False)
    # Radio portatile con antenna, volume e altoparlante.
    box(.845,.926,-.253,.474,.169,.151,ink,.018)
    box(.934,.963,-.171,.184,.054,.021,'6bbeaa')
    for j in range(6):box(.642+j*.025,.933,-.166,.013,.087,.015,steel)
    for x in [.847,.988]:
        pipe((x,.904,-.172),(x,.904,-.145),.025,silver,n=8)
    pipe((.722,1.017,-.25),(.918,1.313,-.25),.008,silver,.004,5)
    # Due lapis e un compasso vicino alla carta.
    pipe((-.86,.853,.23),(-.556,.853,.235),.013,gold,n=6)
    pipe((-.891,.853,.23),(-.86,.853,.23),.004,walnut,.013,6)
    pipe((-.845,.853,.31),(-.58,.853,.292),.013,red,n=6)
    for s in sides:
        pipe((.71,.851,.31),(.657+s*.083,.851,.08),.011,brass,n=6)
    finish('carteggio',2200)


def piano():
    # Pianoforte verticale sui mobili del bar a poppa.
    box(0,.541,-.158,1.567,1.082,.41,'332126',.042)
    box(0,1.121,-.152,1.682,.108,.479,'49272b',.038)
    box(0,.879,.056,1.402,.36,.069,'4f282a')
    box(0,1.09,.069,1.603,.018,.041,brass)
    box(0,.763,.152,1.512,.086,.519,ink,.021)
    for s in sides:
        box(s*.768,.437,.208,.089,.873,.387,'542a22',.032)
        box(s*.768,.117,.211,.106,.11,.404,brass,.02)
    for j in range(35):
        x=(j-17)*.041
        box(x,.819,.255,.039,.037,.308,paper)
        if j%7 in (0,1,3,4,5):box(x+.021,.858,.171,.025,.054,.18,ink)
    for j in range(3):box((j-1)*.056,.088,.071,.034,.024,.191,brass)
    finish('pianola',1200)


def espresso():
    # Macchina del caffè a due gruppi cromati.
    box(0,.062,0,1.02,.122,.68,ink,.04)
    box(0,.128,0,.979,.026,.651,silver,.031)
    box(0,.327,-.167,1.023,.445,.352,rust,.05)
    box(0,.362,.024,.847,.384,.048,steel)
    bevel(0,.491,0,1.122,.182,.651,red,.063,.029)
    box(0,.536,.321,1.003,.094,.041,silver,.02)
    for s in sides:
        x=s*.221
        cyl(x,.411,.163,.114,.084,steel,n=8)
        cyl(x,.38,.163,.071,.055,ink,n=8)
        pipe((x,.426,.21),(x+s*.173,.424,.401),.026,ink,n=6)
        cyl(x,.139,.166,.064,.09,ivory,.09,9)
        pipe((x,.564,.341),(x,.564,.363),.064,ink,n=9)
        pipe((x,.564,.362),(x,.564,.367),.049,paper,n=9)
        box(x,.563,.377,.013,.061,.014,red)
    for j in range(4):cyl((j-1.5)*.177,.667,.044,.084,.093,ivory,.053,8)
    finish('espresso',1500)


bunk(False)
bunk(True)
lounge()
chart_table()
piano()
espresso()
