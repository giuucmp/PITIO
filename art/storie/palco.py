"""Lato B • Giradischi, quadro da palco e amplificatore con microfono."""


def turntable(side):
    # Il disco è nero con due riflessi radiali. Il perno e il braccio
    # rimangono in rilievo anche quando la plancia è vista di taglio.
    label=lemon if side<0 else 'fa6043'
    with frame(side*.351,0,0):
        slab(0,.01,0,.418,.027,.449,'354050',.015,ends='tip')
        lathe((0,.02,0),Y,[(0,.177,rubber),(.012,.183,steel),(.021,.18,zinc),(.024,.174,ink)],
              24,ends=None,smooth=False)
        with frame(0,.046,0,rx=-pi/2):
            disk(0,0,0,.17,'101027',28)
            for theta in (-1.083,2.097):
                for i,color in enumerate(('1c2137','2a324f','1e2740')):
                    a=theta+i*.146
                    plate([(r*cos(b),r*sin(b)) for r,b in ((.049,a),(.165,a),
                        (.165,a+.133),(.049,a+.133))],.001,color)
            for r in (.153,.092):
                disk(0,0,.002,r,'303147',24,r-.0024)
            disk(0,0,.003,.055,label,16)
            disk(0,0,.004,.046,ink,16,.043)
            lettering('A' if side<0 else 'B',0,.024,.005,.014,ink,.18)
            for j in range(2):
                panel(0,-.021-.006*j,.005,.027+.01*j,.0026,ink)
            rod(0,0,.004,.007,.012,zinc,n=7,ends='tip')
            # Tasti di avvio e cursore della velocità.
            for j,c in enumerate((orange,ivory)):
                panel(side*(.174-.046*j),-.19,-.021,.035,.025,c,.004)
            panel(-side*.193,0,-.021,.01,.208,black)
            panel(-side*.193,.043*side,-.020,.024,.021,gold)
            for j in range(7):
                panel(-side*.204,(j-3)*.028,-.021,.006,.003,zinc)
        x=side*.16
        cyl(x,.024,-.158,.032,.046,ink,n=9,ends='tip')
        cyl(x,.07,-.158,.029,.012,zinc,n=9,ends='tip')
        cable([(side*.174,.079,-.207),(x,.08,-.158),(side*.145,.085,-.061),
               (side*.144,.072,.064),(side*.111,.065,.09),(side*.085,.066,.094)],.0067,bright)
        pipe((x,.081,-.158),(side*.174,.079,-.211),.017,slate,n=6)
        with frame(side*.089,.064,.097,ry=-side*.44):
            box(0,0,0,.042,.022,.023,ink)
            box(0,-.012,0,.017,.007,.017,scarlet)


def flightcase():
    # Base con ruote, angolari, chiusure a farfalla e montanti.
    w,d=1.169,.538
    for side in S:
        for end in S:
            x,z=.49*side,.201*end
            foot(x,.042,z,.044,Z)
            box(x,.086,z,.057,.055,.05,steel)
    shell(0,.451,0,w,.705,d,'21344b',.024,.016)
    for y,c in [(.123,zinc),(.652,steel),(.68,zinc),(.791,steel)]:
        slab(0,y,0,w+.022,.019,d+.015,c,.022,ends=None)
    for side in S:
        with frame(ry=side*pi/2):
            corner_grip(0,.485,w*.5+.002,.254,.117,steel,zinc)
            for i in range(3):
                panel(0,.201+i*.036,w*.5+.002,.347,.014,ink)
        with frame(ry=pi if side<0 else 0):
            for end in S:
                x=end*.557
                box(x,.448,.275,.047,.687,.027,steel)
                for y in (.16,.756):
                    panel(x-end*.024,y,.29,.098,.064,zinc,.012)
                    screw(x-end*.017,y,.291,.007,slate)
                box(end*.372,.665,.281,.088,.125,.02,slate)
                panel(end*.372,.665,.292,.064,.096,zinc,.006)
                panel(end*.372,.661,.293,.046,.054,rubber,.006)
                panel(end*.372,.671,.294,.033,.019,gold,.002)
            for x in (-.244,.244):
                box(x,.381,.269,.026,.495,.026,'415469')
            corner_grip(0,.274,.271,.245,.097,steel,zinc)
            for j in range(3):
                chip(-.437+j*.026,.293-j*.042,.27,.078-j*.012,steel,.24)
    # Etichette della tournée sul flight case.
    panel(0,.485,.271,.401,.185,ink,.014)
    stripe(0,.485,.272,.397,.181,.009,gold,.013)
    lettering('LATO B',0,.502,.274,.054,ivory,.176)
    for j in range(21):
        panel((j-10)*.016,.434,.274,.011,.013+.029*abs(sin(j*.77)),(gold,orange,'dc5a39')[j%3])
    with frame(.392,.437,.272,rz=-.164):
        panel(0,0,0,.177,.084,'fff4c4',.003)
        lettering('DJ',-.043,0,.001,.038,ink)
        for i in range(8):
            panel(.002+.009*i,0,.001,.003+(i%3)*.001,.052,navy)
    with frame(-.393,.462,.272,rz=.107):
        plate([(-.085,.024),(.084,.024),(.075,.006),(.085,-.006),
               (.078,-.027),(-.079,-.027),(-.089,-.019),(-.08,.003)],0,'ccad71')
        lettering('02',0,0,.001,.03,ink)
    with frame(ry=pi):
        for j in range(5):
            panel(0,.405+j*.036,.271,.352,.016,black)
        panel(.388,.352,.27,.163,.189,steel)
        for k in range(3):
            disk(.388,.29+k*.062,.271,.024,ink,8)


def mixer():
    flightcase()
    # La console si inclina di sei gradi sul supporto del coperchio.
    shell(0,.807,0,1.14,.1,.49,rubber,.019)
    with frame(0,.892,0,rx=.111):
        slab(0,-.039,0,1.173,.078,.547,slate,.028,.012)
        for s in S:
            box(s*.58,-.021,0,.021,.113,.533,'a95b31')
            turntable(s)
        # Tre canali con potenziometri, indicatori di livello e crossfader.
        with frame(0,.007,0,rx=-pi/2):
            panel(0,0,0,.257,.47,ink,.012)
            for i in range(3):
                x=(i-1)*.067
                for j in range(3):
                    y=.177-j*.058
                    rod(x,y,.002,.018,.022,steel,.016,7,ends='tip',smooth=False)
                    disk(x,y,.025,.014,(gold,ivory,teal)[j],7)
                    line((x,y),(x+.009*sin(i+j),y+.009*cos(i-j)),.026,.004,black)
                panel(x,-.068,.001,.015,.151,black)
                for j in range(5):
                    panel(x+.017,-.12+j*.027,.001,.009,.003,steel)
                shell(x,(-.05,-.109,-.029)[i],.01,.047,.023,.018,zinc,ends='tip')
                panel(x,(-.05,-.109,-.029)[i],.021,.037,.005,red)
            for s in S:
                for i in range(8):
                    panel(.111*s,.051+i*.02,.002,.014,.016,
                          mint if i<4 else gold if i<6 else scarlet if s>0 else slate)
                panel(.097*s,-.187,.002,.04,.031,orange if s<0 else mint,.004)
            panel(0,-.187,.001,.114,.015,black)
            shell(-.029,-.187,.012,.021,.046,.022,zinc,ends='tip')
    finish('st_mixer',1.,-1.144)


def sleeve(sunset):
    # Due copertine originali, il molo di notte e il vulcano al tramonto.
    shell(0,0,0,.266,.266,.011,'9b2840' if sunset else 'f2b135')
    if sunset:
        panel(0,0,.006,.246,.246,'d94247')
        for j,c in enumerate(('fa6c3e','ec5947','bd3a56','8c3458')):
            panel(0,.009+j*.03,.0064,.246,.03,c)
        disk(-.037,.044,.007,.054,'ffdb69',16)
        plate([(-.123,-.019),(-.052,-.007),(.013,.029),(.041,.03),(.123,-.018),
               (.123,-.079),(-.123,-.079)],.008,'442945')
        plate([(-.046,-.024),(.014,.028),(.033,.029),(.008,.015),(.012,.009)],.009,orange)
        for i in range(3):
            panel(-.031-i*.008,-.038-.01*i,.009,.066-i*.009,.004,orange)
        lettering('CATANIA',0,-.095,.008,.031,ivory)
    else:
        panel(0,0,.006,.244,.244,'f8c13a')
        disk(-.026,.02,.007,.083,navy,16)
        disk(-.045,.04,.008,.041,'ffe497',12)
        for j in range(3):
            panel(-.013,-.012-.012*j,.009,.209-j*.022,.006,teal)
        panel(.051,.013,.01,.145,.024,walnut)
        for j in range(3):
            panel(.007+.044*j,.021,.011,.009,.081,ink)
        lettering('VALZER',0,-.088,.009,.033,navy,.174)


def fuses():
    # Cavalletto a due montanti con pattini in gomma.
    for s in S:
        x=s*.195
        for z in (-.191,.191):
            slab(x,.017,z,.087,.034,.099,rubber,.013)
        slab(x,.048,0,.076,.057,.477,slate,.011,.006)
        pipe((x,.059,0),(x,.691,0),.032,steel,n=8)
        pipe((x,.105,-.161),(x,.272,0),.015,slate,n=6)
        cyl(x,.492,0,.042,.093,ink,n=8)
        cyl(x,.485,0,.04,.019,orange,n=8)
    box(0,.216,0,.421,.058,.055,slate)
    # Alimentazione: guaina, raccordi e cavo ad anse.
    cable([(-.224,.535,-.063),(-.233,.398,-.067),(-.17,.302,-.117),
           (.021,.18,-.116),(.132,.061,-.173),(.224,.018,-.179),
           (.338,.018,-.125),(.381,.018,-.066),(.363,.018,.038),
           (.296,.018,.061),(.257,.041,.045),(.23,.129,.036),(.236,.548,.02)],.014,black,7)
    for x in (-.224,.235):
        cyl(x,.494,-.056 if x<0 else .015,.03,.066,rubber,n=8)
    # Involucro verniciato e telaio di tenuta ispezionabile sul retro.
    shell(0,.892,0,.644,.698,.223,'c1442a',.046,.015,2)
    shell(0,.884,.091,.616,.649,.068,'71272c',.034,.009)
    panel(0,.884,.126,.583,.618,'dbe1cf',.028,2)
    panel(0,.87,.127,.524,.456,slate,.012)
    for s in S:
        with frame(ry=s*pi/2):
            for i in range(6):
                panel(-.012,.795+i*.039,.323,.124,.015,'652930',.004)
            shell(0,1.118,.323,.083,.086,.02,rubber,.01)
            rod(0,1.118,.332,.033,.027,zinc,n=8)
            disk(0,1.118,.36,.022,navy,8)
        for y in (.606,1.16):
            screw(s*.261,y,.128,.01,slate)
    with frame(ry=pi):
        stripe(0,.89,.113,.585,.638,.009,'76212f',.024)
        for j in range(6):
            panel(0,.714+j*.038,.114,.353,.018,'752731',.004)
        shipping(.191,1.092,.114,.092,ivory)
        panel(-.12,1.073,.115,.194,.091,ivory)
        lettering('AC',-.123,1.073,.116,.052,ink)

    # Fusibili a cartuccia con contatti in ottone e interruttori a bilanciere.
    for i,c in enumerate((scarlet,lemon,'29dd92')):
        x=(i-1)*.164
        panel(x,.877,.128,.136,.407,ink,.012)
        panel(x,.911,.129,.113,.229,'28394c',.008)
        for level in (.823,.99):
            shell(x,level,.151,.093,.041,.05,steel,.008)
        lathe((x,.808,.179),Y,[(0,.031,bronze),(.013,.038,brass),(.044,.038,gold),
              (.049,.033,bright),(.061,.032,c),(.135,.032,tint(c,.73)),(.146,.032,c),
              (.152,.038,zinc),(.185,.038,steel),(.193,.03,slate)],10,lustre=.204)
        panel(x-.012,.911,.21,.01,.069,tint(c,1.24))
        disk(x,1.052,.131,.021,zinc,9)
        disk(x,1.052,.132,.014,c,8)
        panel(x,.733,.131,.091,.09,'81948b',.007)
        with frame(x,.733,.161,rx=.26 if i!=1 else -.26):
            shell(0,0,0,.059,.074,.046,rubber,.005,.006)
            panel(0,.017,.024,.007,.019,paper)
            disk(0,-.015,.024,.009,ivory,8,.005)
    panel(0,1.145,.128,.415,.066,'20334a',.004)
    lettering('PALCO',.042,1.144,.13,.041,ivory,.16)
    plate([(-.193,1.119),(-.128,1.119),(-.16,1.176)],.13,lemon)
    plate([(-.165,1.157),(-.155,1.157),(-.161,1.144),(-.153,1.144),(-.165,1.128),
           (-.161,1.141),(-.169,1.141)],.131,ink)
    for j in range(11):
        x=-.225+j*.042
        plate([(x,.596),(x+.024,.596),(x+.045,.632),(x+.021,.632)],.129,orange if j%2 else ink)
    chip(.114,1.211,.113,.074,'e77942',.14)
    chip(-.195,1.221,.113,.049,ivory,-.07)
    # Il musicista trova qui i due vinili fra cui scegliere.
    box(0,.105,.087,.574,.025,.202,'333847')
    for s in S:
        with frame(s*.137,.26,.109-s*.009,rx=-.218,rz=-s*.072):
            sleeve(s>0)
    finish('st_fuses',1.24,.15)


def amp():
    # Amplificatore in tweed arancio con griglia intrecciata e cono a vista.
    with frame(-.215,0,-.059,ry=.043):
        for x in (-.221,.221):
            for z in (-.116,.116):
                cyl(x,0,z,.036,.048,rubber,n=8)
        shell(0,.417,0,.614,.752,.394,'be5a25',.043,.022,2)
        panel(0,.416,.198,.56,.681,ink,.023,2)
        stripe(0,.35,.199,.541,.534,.011,'ddb771',.023)
        panel(0,.35,.2,.506,.502,'503d39',.008)
        lathe((0,.35,.201),Z,[(0,.231,black),(.008,.218,'443e43'),(.011,.202,black),
                              (.015,.184,'393741'),(.017,.077,'191c29'),(.022,.058,'383844')],22)
        # La griglia lascia intravedere il cono anche sul telefono.
        for i in range(19):
            y=(i-9)*.026
            panel(0,.35+y,.227,.501,.005,'977554' if i%3==0 else '685049')
        for i in range(12):
            panel((i-5.5)*.043,.35,.228,.0034,.491,'483933')
        panel(.144,.516,.229,.147,.079,black,.008)
        for i in range(7):
            panel(.094+i*.016,.515,.23,.009,.018+.041*abs(sin(i*.88)),gold)
        # Banda di comando, spia, ingresso a jack e sei controlli.
        panel(0,.684,.2,.525,.112,'d9a85d',.011)
        for j in range(6):
            dial(-.186+.065*j,.688,.202,.024,ink,'88522f',-.9+.713*j)
        rod(.221,.681,.203,.023,.014,rubber,n=8)
        rod(.221,.681,.216,.013,.055,steel,n=7)
        disk(-.235,.705,.202,.011,'fb5230',8)
        for s in S:
            for y in (.091,.751):
                shell(s*.266,y,.193,.074,.074,.038,slate,.013,.005)
                screw(s*.266,y,.214,.007)
            with frame(ry=s*pi/2):
                for j in range(5):
                    panel(0,.462+j*.033,.308,.21,.012,walnut)
                corner_grip(0,.287,.308,.198,.086,ink,rubber)
                chip(.104,.183,.309,.062,'efa85c',.4)
                chip(.096,.169,.309,.024,walnut,.4)
        chip(-.172,.721,.201,.043,'72432b',-.14)
        chip(.089,.087,.201,.072,'7d4b28',.046)
        chip(.152,.089,.201,.023,'f7c589',-.12)
        with frame(ry=pi):
            panel(0,.391,.198,.515,.529,walnut,.019)
            for j in range(8):
                panel(0,.427+j*.025,.199,.412,.013,black)
            shell(0,.286,.203,.265,.133,.026,black,.008)
            for j in range(3):
                disk((j-1)*.067,.282,.217,.022,zinc,8)
                disk((j-1)*.067,.282,.218,.014,ink,8)
        cable([(-.125,.785,0),(-.095,.836,0),(-.061,.84,0),(.061,.84,0),
               (.095,.836,0),(.125,.785,0)],.017,rubber,7)
        for x in (-.124,.124):
            box(x,.792,0,.056,.018,.058,steel)
        output=transform @ Vector((.221,.681,.268))
    # Asta telescopica, forcella e capsula con doppia fascia a maglia.
    x,z=.317,.038
    with frame(x,0,z):
        for j in range(3):
            with frame(ry=.114+j*tau/3):
                pipe((0,.131,0),(0,.021,.271),.013,slate,n=6)
                pipe((0,.025,.252),(0,.017,.293),.018,rubber,n=6)
        lathe(ZERO,Y,[(.059,.028,ink),(.167,.028,rubber),(.184,.017,steel),
             (.723,.017,steel),(.726,.024,rubber),(.782,.024,ink),(.784,.012,zinc),
             (1.328,.012,zinc),(1.359,.03,rubber)],9,lustre=.2)
        with frame(0,1.338,0,ry=-.88,rx=-.326):
            rod(0,0,-.031,.033,.066,rubber,n=9)
            pipe((0,0,-.027),(0,.033,.056),.019,ink,n=7)
            lathe((0,.043,0),Z,[(-.162,.014,steel),(-.128,.015,zinc),(-.12,.02,ink),
                  (.032,.03,black),(.047,.031,red),(.057,.029,ink),(.065,.04,steel),
                  (.078,.049,zinc),(.107,.054,'8ea8aa'),(.112,.056,ink),(.12,.056,zinc),
                  (.14,.05,steel),(.159,.033,zinc),(.167,.014,bright)],12,lustre=.21)
            for j in range(3):
                rod(0,.043,.082+j*.01,.054,.003,slate,n=12,ends=None)
            # Nervature radiali della rete metallica sulla calotta del microfono.
            for j in range(10):
                a=j*tau/10
                strips=[]
                for d,r in [(.123,.057),(.142,.051),(.16,.034),(.168,.014)]:
                    strips.append([(r*cos(a+b),.043+r*sin(a+b),d) for b in (-.039,.039)])
                loft(strips,[steel,slate,steel,slate],ends=None,closed=False)
            jack=transform @ Vector((0,.043,-.156))
    cable([jack,(.454,1.282,-.106),(.468,1.186,-.094),(.406,1.085,-.027),
           (x+.023,1.032,z),(.294,.856,.051),(.293,.143,.044),(.284,.067,.053),
           (.236,.013,.102),(.132,.011,.213),(.12,.012,.267),(.221,.011,.32),
           (.352,.011,.299),(.367,.011,.213),(.239,.011,.179),(.047,.011,.216),
           (-.021,.024,.224),(-.047,.113,.239),(-.034,.577,.239),
           (output.x,.656,output.z+.027),output],.008,black,5)
    finish('st_amp',1.47,1.25)


mixer()
fuses()
amp()
