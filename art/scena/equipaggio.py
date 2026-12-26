"""Modelli nello spazio della nave, in metri. Eseguito da scena.py in Blender."""
def equipaggio(add, box, pipe, cyl, save):
    inox, ferro, notte, gomma = 'b0c1bb', '506879', '203545', '141f29'
    panna, giallo, rosso, pelle = 'f7edce', 'e9a23c', 'c54932', '915333'
    def guscio(x,y,z,w,h,d,r,b,c):
        # I due smussi piccoli catturano la luce sulle facce a bassa risoluzione.
        pts=[]; facce=[]
        for dy,k in ((-h*.5,b),(-h*.5+b,0),(h*.5-b,0),(h*.5,b)):
            W=w/2-k; D=d/2-k; R=max(.003,r-k*.41)
            for u,v in ((-W+R,-D),(W-R,-D),(W,-D+R),(W,D-R),(W-R,D),(-W+R,D),(-W,D-R),(-W,-D+R)):
                pts.append((x+u,y+dy,z+v))
        for ring in range(3):
            for i in range(8):
                a=8*ring+i; c2=8*ring+(i+1)%8
                facce.append((a,a+8,c2+8,c2))
        facce.extend([tuple(range(8)),tuple(range(31,23,-1))])
        add(pts,facce,c)
    # I pacchi mostrati a bordo e quelli in caduta nel prologo usano lo stesso modello.
    guscio(0,.098,0,.52,.196,.302,.044,.024,'673725')
    for s in (-1,1):
        guscio(s*.155,.098,0,.057,.206,.31,.013,.012,'b2783f')
        for z in (-.155,.155):
            box(s*.158,.088,z,.022,.042,.006,'c58a51')
        box(s*.245,.107,0,.042,.09,.16,'77432c')
        box(0,.096,s*.153,.133,.037,.006,'563125')
    box(0,.198,0,.174,.008,.204,panna)
    box(0,.203,-.066,.174,.004,.039,rosso)
    for k in range(6):
        box(-.057+k*.021,.203,.038,.006+(k%2)*.007,.004,.075,notte)
    save('pacchetto')

    # Le valigette dei cinque depositi del secondo tratto hanno interni imbottiti e
    # cerniere reali. Lo zero del coperchio è sulla cerniera posteriore.
    for j,(nome,corpo,bordo) in enumerate((
        ('valori','344657',inox),('comodino','9d5a39','cc8947'),
        ('frigo','e5e9d1','369fa9'),('motore','b44b29','e5ae38'),('plancia','1e6172','c8c0a1')
    )):
        guscio(0,.057,0,.84,.114,.558,.073,.02,corpo)
        guscio(0,.117,0,.80,.018,.533,.054,.005,gomma)
        for s in (-1,1):
            box(s*.394,.159,0,.05,.235,.458,corpo)
            box(0,.155,s*.251,.757,.243,.047,corpo)
            box(s*.396,.264,0,.052,.027,.468,bordo)
            box(0,.264,s*.255,.753,.027,.053,bordo)
            for t in (-1,1):
                box(s*.377,.157,t*.238,.063,.24,.062,ferro)
                box(s*.377,.059,t*.238,.086,.055,.091,gomma)
            box(s*.222,.205,.28,.085,.118,.023,ferro)
            box(s*.222,.206,.294,.046,.069,.021,inox)
            pipe((s*.208,.278,-.258),(s*.302,.278,-.258),.023,bordo,n=7)
            box(s*.106,.147,.289,.027,.039,.043,bordo)
        if j==0:
            pipe((0,.166,.273),(0,.166,.309),.069,gomma,n=10)
            pipe((0,.166,.308),(0,.166,.326),.05,inox,n=10)
            for k in range(3):
                a=k*2*pi/3
                pipe((0,.166,.328),(.073*cos(a),.166+.073*sin(a),.328),.011,ferro,n=6)
        elif j==1:
            box(0,.157,.298,.186,.035,.043,bordo)
            box(0,.116,.281,.026,.037,.016,gomma)
        else:
            box(0,.147,.315,.211,.024,.021,gomma)
            for t in (-1,1): box(t*.1,.146,.309,.021,.027,.041,inox)
        save('custodia_'+nome)
        guscio(0,.049,.26,.845,.105,.562,.058,.022,corpo)
        guscio(0,.002,.259,.75,.019,.466,.058,.004,gomma)
        for s in (-1,1):
            box(s*.217,.051,.538,.083,.086,.025,bordo)
            box(s*.251,.096,.26,.041,.045,.483,bordo)
            box(s*.322,.002,.272,.017,.024,.348,ferro)
            box(s*.349,.05,.235,.047,.021,.343,ferro)
            for t in (-1,1):
                cyl(s*.25,.117,.26+t*.191,.012,.008,notte,n=6)
        box(0,.104,.263,.319,.013,.214,panna)
        box(0,.112,.206,.319,.008,.073,rosso)
        for k in range(8):box(-.116+k*.032,.112,.313,.014+(k%2)*.008,.006,.056,notte)
        if j==2:
            for t in (-1,1):
                box(t*.146,.053,.541,.067,.039,.016,'2680a3')
        if j==3:
            for k in range(6):
                box(-.129+k*.051,.06,.545,.032,.055,.016,giallo if k%2 else notte)
        save('coperchio_'+nome)

    # Oggetti che spiegano dove poggia il pacchetto nelle diverse zone.
    for nome,col,accento in (('bagaglio',pelle,'ce954d'),('strumenti',notte,inox),('nautica','c75428',panna),('termica','226176','65a49e')):
        guscio(0,.063,0,.77,.124,.486,.056,.018,col)
        guscio(0,.132,0,.702,.024,.418,.051,.007,gomma)
        for s in (-1,1):
            box(s*.363,.093,0,.039,.152,.39,col)
            box(0,.077,s*.214,.692,.137,.049,col)
            box(s*.223,.092,.244,.056,.084,.013,accento)
            for t in (-1,1):box(s*.341,.064,t*.207,.047,.134,.051,accento)
        pipe((-.081,.087,.257),(.081,.087,.257),.014,gomma,n=7)
        if nome=='termica':
            for j in range(7):box(-.133+j*.044,.043,.245,.023,.052,.011,accento)
        elif nome=='nautica':
            for s in (-1,1):box(s*.118,.116,-.242,.064,.043,.01,accento)
        save('vassoio_'+nome)

    # Il ripiano è un pezzo fisso della scaffalatura. Due controventi e
    # piedini gommati impediscono l'impressione di una scala sospesa.
    for s in (-1,1):
        box(s*.446,1.121,-.266,.057,2.24,.088,ferro)
        box(s*.445,1.121,-.214,.031,2.24,.024,inox)
        for j in range(10):
            box(s*.445,.25+j*.202,-.197,.021,.048,.009,notte)
        box(s*.446,.039,-.1,.105,.079,.55,ferro)
        box(s*.446,.034,.132,.11,.056,.122,gomma)
        pipe((s*.446,1.73,-.235),(s*.446,2.125,.135),.021,inox,n=6)
        pipe((s*.446,.381,-.309),(-s*.446,1.682,-.309),.016,ferro,n=6)
    box(0,2.193,-.061,1.072,.097,.638,'51616d')
    for s in (-1,1):
        box(0,2.227,-.06+s*.312,1.074,.042,.021,giallo)
        for j in range(8):box(-.484+j*.135,2.221,-.06+s*.325,.052,.058,.012,notte)
    box(0,2.253,-.06,1.073,.024,.635,inox)
    save('scaffale')
