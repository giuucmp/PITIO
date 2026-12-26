"""Radiogoniometria a bordo. Ricetrasmittente, parabola e oscilloscopio."""


def crate():
    # Listelli di pino, chiodi, angolari in lamiera e prese di corda.
    w,d,h=.602,.472,.471
    dark='7a472f'
    box(0,.232,0,w-.017,.44,d-.017,'623c2b')
    for i,c in enumerate(('ac6737','c68b51','be7944','da9250')):
        box(0,.068+i*.104,0,w,.099,d,c)
    for side in S:
        with frame(ry=pi if side<0 else 0):
            for s in S:
                box(s*.25,.23,d/2+.012,.071,.46,.03,'cf8a4c')
                for i in range(4):
                    disk(s*.246,.068+i*.105,d/2+.028,.006,slate,6)
                for i in range(3):
                    grain(s*.245,.1+.113*i,d/2+.028,.032,'eda567')
            for i in range(4):
                grain(-.086+i*.055,.037+i*.104,d/2+.001,.175+i*.025,'8d522d')
                grain(.078-i*.057,.091+i*.104,d/2+.001,.186,'efab68')
            # Traversa diagonale ed etichetta di imbarco.
            with frame(0,.226,.246,rz=.714):
                box(0,0,0,.561,.068,.017,'98592f')
                grain(-.074,.017,.01,.244,'c68554')
                for sx in S:
                    disk(sx*.258,0,.01,.006,slate,6)
            with frame(-.099,.335,d/2+.002,rz=-.062):
                panel(0,0,0,.22,.123,paper,.003)
                panel(-.075,0,.001,.052,.123,sea)
                shipping(-.075,0,.002,.048,ivory)
                lettering('VHF',.026,.018,.001,.036,navy)
                for i in range(13):
                    panel(-.029+i*.0094,-.031,.001,.004+(i%3)*.001,.023,ink)
            shipping(.127,.128,d/2+.003,.103,'76391e')
        with frame(ry=side*pi/2):
            for x in (-.188,.188):
                box(x,.227,w/2,.034,.45,.013,'885339')
                for j in (0,1):
                    panel(x,.033+.37*j,w/2+.008,.036,.049,slate)
                    disk(x,.033+.37*j,w/2+.009,.005,zinc,6)
            for x in (-.077,.077):
                disk(x,.35,w/2+.001,.023,dark,8)
            cable([(-.077,.35,w/2),(-.082,.333,w/2+.034),(-.052,.303,w/2+.046),
                   (.052,.303,w/2+.046),(.082,.333,w/2+.034),(.077,.35,w/2)],.012,'efb966',6)
            for i in range(3):
                grain(-.082+.07*i,.074+.112*i,w/2+.002,.196,'87522c')
    for i,c in enumerate(('c68448','dc9653','c4864c','d69052','c67b3e')):
        box(-.252+i*.126,h-.016,0,.122,.032,d+.072,c)
        for end in S:
            cyl(-.252+i*.126,h,end*.239,.006,.001,slate,n=6,ends='tip')
    # Carta di navigazione piegata. Costa, rotta puntinata e rosa dei venti.
    with frame(-.074,h+.003,-.012,rx=-pi/2,rz=-.19):
        panel(0,0,0,.379,.31,'ffeabb')
        panel(0,.007,.001,.349,.272,'8cc4c6')
        for side in S:
            panel(side*.06,0,.002,.005,.307,'bedad0')
        for x,y,scale in [(-.098,.004,.046),(-.016,.087,.033),(.13,-.084,.055)]:
            plate([(x+u*scale,y+v*scale) for u,v in ((-1,-.01),(-.47,.56),(.38,.47),(.95,.11),
                                                      (.17,-.41),(-.172,-.36),(-.63,-.69))],.003,ivory)
        for i in range(6):
            panel(-.103+.016*i,.013+.012*i,.004,.009,.005,red)
        disk(-.137,-.09,.003,.026,navy,10,.023)
        plate([(-.145,-.101),(-.137,-.058),(-.129,-.101),(-.137,-.095)],.004,red)
    pipe((-.201,h+.013,.178),(.059,h+.013,.214),.009,gold,n=6)
    pipe((.059,h+.013,.214),(.086,h+.013,.218),.009,walnut,.001,6)


def vhf():
    crate()
    with frame(.071,.472,.025,ry=-.11):
        # Calotta, fianchi stagni e base in gomma.
        shell(0,.147,0,.19,.291,.117,'fda525',.026,.012,2)
        shell(0,.025,0,.2,.05,.128,rubber,.015,.008,2)
        shell(0,.281,0,.198,.048,.125,ink,.016,.006)
        shell(0,.158,.058,.158,.217,.024,ink,.022,.006,2)
        for s in S:
            with frame(ry=pi/2*s):
                for i in range(4):
                    panel(0,.075+i*.022,.0958,.057,.011,'b96622',.004)
                shell(0,.217,.097,.046,.078,.013,rubber,.007,.004)
                panel(0,.221,.104,.032,.047,red if s<0 else steel,.005)
        # Display LCD con canale e tacche di ricezione.
        panel(0,.217,.071,.129,.067,'364942',.007)
        panel(0,.217,.072,.118,.053,'adffbb',.004)
        lettering('16',-.019,.217,.073,.035,ink,.18)
        for i in range(4):
            panel(.025+i*.008,.205+i*.004,.073,.005,.009+.008*i,sea)
        for i in range(3):
            shell(-.046+i*.046,.164,.075,.038,.023,.012,(red,steel,teal)[i],.006)
        for i in range(5):
            panel(0,.079+i*.014,.071,.119-.004*(2-i)**2,.0073,slate,.003)
        lettering('VHF',0,.283,.064,.021,ivory)
        # Volume, squelch, tasto di chiamata e antenna a stilo.
        for x,r,c in ((0,.019,gold),(.054,.022,scarlet)):
            cyl(x,.303,-.002,r,.03,rubber,n=8,smooth=False)
            cyl(x,.333,-.002,r*.813,.006,c,n=8)
        lathe((-.061,.301,-.012),(-.098,1,0),
              [(0,.021,black),(.017,.021,black),(.023,.016,steel),(.029,.016,rubber),
               (.072,.012,ink),(.079,.007,slate),(.217,.005,steel),(.225,.008,ink),(.232,.006,ink)],7)
        with frame(ry=pi):
            shell(0,.167,.063,.078,.185,.021,rubber,.012,.004)
            panel(0,.132,.075,.05,.075,steel,.004)
            for i in range(5):
                panel(0,.109+.009*i,.076,.031,.004,slate)
        # Laccetto da polso che ricade sul fianco della cassa.
        cable([(.089,.236,.037),(.14,.189,.064),(.139,.099,.156),
               (.125,.025,.225),(.117,-.063,.262),(.137,-.153,.275),(.191,-.154,.271),
               (.201,-.072,.257),(.199,.014,.225),(.18,.047,.118),(.141,.144,.069),
               (.097,.247,.043)],.0078,ink,5)
    finish('st_radio',1.,-1.11)


def dish():
    # Aste telescopiche e cavo tra ricevitore e illuminatore.
    for j in range(3):
        a=j*tau/3+.57
        with frame(ry=a):
            end=(0,.022,.356)
            cyl(0,0,.356,.037,.039,rubber,.027,8)
            pipe(end,(0,.47,.198),.016,zinc,.019,n=8)
            pipe((0,.388,.227),(0,.873,.053),.026,'355062',.034,n=8)
            for y in (.393,.465,.782):
                z=.356-(y-.022)*.356
                pipe((0,y,z),(0,y+.024,z-.009),.036,gold,.037,n=8)
            pipe((0,.372,.012),(0,.28,.266),.010,steel,n=6)
            pipe((0,.849,.065),(0,.912,.029),.043,rubber,n=7)
    lathe(ZERO,Y,[(.334,.041,ink),(.36,.047,brass),(.403,.042,slate),
                  (.416,.023,zinc),(.812,.024,zinc),(.825,.05,orange),
                  (.86,.084,slate),(.9,.075,ink),(.91,.048,orange),(.946,.046,ink),
                  (.953,.032,steel)],10,lustre=.12)
    cable([(0,.947,0),(0,.973,-.005),(0,1.027,-.121),(0,1.186,-.122),
           (0,1.194,-.062)],.032,slate,8)
    box(0,.676,.048,.048,.052,.086,slate)
    # Ricevitore portatile sulla colonna e impugnatura per il puntamento.
    with frame(.068,.669,.117,rx=-.26):
        shell(0,0,0,.204,.128,.097,'ee8c1f',.021,.009)
        panel(-.017,0,.05,.133,.084,ink,.008)
        panel(-.017,0,.051,.114,.065,sea,.005)
        for j in range(7):
            panel(-.061+j*.014,-.017+.003*j,.052,.008,.015+.006*j,mint)
        dial(.063,0,.05,.021,ink,steel)
        chip(-.038,-.049,.049,.043,'f5cb91',-.085)
        chip(.02,-.051,.049,.017,'954120',-.085)
    pipe((-.019,.93,0),(-.223,.873,.088),.012,zinc,n=7)
    pipe((-.207,.879,.079),(-.302,.851,.123),.021,ink,.026,8)
    # Dorso nervato e labbro metallico della parabola.
    with frame(0,1.204,-.025,rx=-.313,ry=-.098):
        for s in S:
            with frame(s*.026,-.036,-.084,ry=s*pi/2):
                rod(0,0,0,.05,.031,slate,n=10)
                rod(0,0,.031,.023,.014,gold,n=7)
        lathe(ZERO,Z,[(-.037,.048,navy),(-.025,.105,steel),(.006,.21,slate),(.063,.308,steel),
                      (.089,.35,bright),(.101,.352,'fa7842'),(.112,.345,'ffaf50'),
                      (.117,.334,ivory),(.106,.323,bright),(.067,.277,'bfd4cd'),
                      (.029,.196,'e8e4c9'),(.01,.13,'e9e9d9'),(0,.058,'9eafb0')],24,lustre=.055)
        rod(0,0,0,.062,.02,navy,n=12)
        rod(0,0,.02,.042,.015,teal,n=12)
        # Scala di puntamento sul bordo della parabola.
        for j in range(-5,6):
            with frame(rz=.087*j):
                start=.282 if j%5==0 else .293
                marks=[(u,-v,.071+(v-.277)*.848) for u,v in
                       [(-.003,start),(-.003,.312),(.003,.312),(.003,start)]]
                face(row(marks,red if not j else slate))
        for j in range(3):
            a=tau*j/3+pi*.5
            v=cos(a)
            u=sin(a)
            pipe((v*.323,u*.323,.104),(v*.03,u*.03,.302),.008,slate,.006,6)
            rod(v*.315,u*.315,.099,.018,.019,bronze,n=7)
        lathe(ZERO,Z,[(.251,.037,rubber),(.268,.059,zinc),(.281,.062,slate),
             (.302,.047,ink),(.343,.047,orange),(.361,.041,gold),(.369,.033,ivory)],12)
        for j in range(8):
            angle=tau*j/8
            cable([(0,0,-.045),(.11*cos(angle),.11*sin(angle),-.03),(.22*cos(angle),.22*sin(angle),.004),
                   (.316*cos(angle),.316*sin(angle),.061)],.007,navy,4)
        connector=transform @ Vector((.094,-.277,-.127))
        cable([(0,-.011,.32),(.03,-.21,.257),(.037,-.345,.146),
               (.04,-.36,.055),(.062,-.336,-.057),(.094,-.277,-.127)],.0075,black,5)
    cable([connector,(.166,.834,-.029),(.19,.729,-.02),(.186,.63,.036),(.151,.649,.117)],.0075,black,5)
    finish('st_aerial',1.55,0)


def meter():
    # Casse da trasporto impilate con maniglie e ganci.
    transit_case(.738,.309,.539,'274356',steel,True)
    with frame(-.022,.31,-.004,ry=-.073):
        transit_case(.687,.264,.51,'395b5e','b58957')
    for s in S:
        box(s*.229,.599,0,.078,.052,.337,rubber)
    with frame(0,.805,.01):
        shell(0,0,0,.624,.369,.406,'668e75',.032,.014,2)
        shell(0,0,.205,.65,.36,.076,'c2dcc0',.032,.012,2)
        panel(0,0,.245,.607,.321,'568266',.014)
        for s in S:
            with frame(ry=s*pi/2):
                for i in range(7):
                    panel(-.124+i*.031,.016,.313,.014,.18,navy,.004)
                disk(0,.007,.314,.048,ink,10)
                disk(0,.007,.315,.029,steel,10)
                pipe((0,.007,.32),(0,.2,.307),.016,slate,n=6)
        with frame(ry=pi):
            panel(0,.012,.205,.519,.233,slate,.019)
            for j in range(6):
                panel(-.056,-.056+j*.029,.206,.318,.012,black)
            rod(.184,.009,.203,.047,.018,ink,n=10)
            for j in range(3):
                disk(.159+j*.025,.011,.222,.006,zinc,6)
        # Visiera del tubo catodico, reticolo verde e due canali.
        with frame(-.113,.008,.244):
            shell(0,0,.016,.355,.281,.039,ink,.038,.011,3,ends='tip')
            panel(0,0,.037,.318,.248,'249668',.033,3)
            panel(0,0,.038,.303,.233,'0b4638',.027,3)
            for i in range(-4,5):
                panel(i*.031,0,.039,.0019,.208,'25835f')
            for i in range(-3,4):
                panel(0,i*.029,.039,.281,.0019,'25835f')
            for weight,amp,freq,phase,dy,c in [(.004,.033,2.,.2,-.032,'e6d767'),
                                            (.007,.054,2.4,-.41,.03,'66ffad')]:
                trace=[(-.141+.282*i/32,dy+amp*sin(i*tau*freq/32+phase)) for i in range(33)]
                for (x,y),(u,v) in zip(trace,trace[1:]):
                    line((x-.001,y),(u+.001,v),.041+(weight-.004)*.42,weight,c)
            panel(-.116,.091,.04,.031,.006,mint)
        for i in range(2):
            x=.134+i*.103
            dial(x,.066,.247,.036,ink,ivory,.41-1.4*i,True)
            dial(x,-.027,.247,.024,navy,gold if i else teal,1.-1.6*i)
            panel(x,-.066,.247,.045,.009,ivory)
        for j,c in enumerate((orange,lemon,mint,teal)):
            shell(.108+j*.043,.128,.251,.031,.021,.017,c,.003)
        for i,x in enumerate((.107,.171,.245)):
            rod(x,-.112,.246,.021,.021,(ink,gold,rubber)[i],n=8)
            disk(x,-.112,.268,.012,black,8)
        for x in (-.283,.282):
            for y in (-.142,.142):
                screw(x,y,.247,.006)
        rod(.107,-.112,.268,.013,.046,orange,.009,7)
        cable([(.107,-.112,.304),(.107,-.141,.342),(.133,-.233,.366),(.184,-.327,.357),
               (.233,-.342,.339),(.292,-.305,.31),(.319,-.229,.29),(.302,-.161,.283),
               (.246,-.127,.287),(.245,-.112,.266)],.008,'e27030',6)
        cable([(-.311,.17,0),(-.309,.212,0),(-.288,.226,0),(.288,.226,0),(.309,.212,0),
               (.311,.17,0)],.0155,slate,6)
        pipe((-.124,.226,0),(.124,.226,0),.023,rubber,n=8)
    finish('st_meter',1.05,1.114)


vhf()
dish()
meter()
