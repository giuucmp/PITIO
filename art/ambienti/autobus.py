"""Autobus urbano arancione alla fermata di piazza Brignone.

Riferimento frontale:
https://www.vacanzelampedusa.it/uploaded/uIkQFvLsW1mJ.jpg
Chiamato da ambienti.py. +X in avanti, porte sul lato +Z, piano stradale Y=0.
"""

def autobus():
    paint='eb681b'
    sunlit='fa8024'
    trim='141b24'
    black='09111a'
    chrome='a8afb0'
    glass_top='7492a1'
    glass_low='19293b'

    # Coordinate locali delle facce. U cresce verso destra per l'osservatore.
    # Il parabrezza segue l'inclinazione della scocca.
    def front(u,y,t=0):
        return (4.425+t-.1*max(0,y-1.34),y,-u)

    def rear(u,y,t=0):
        return (-4.425-t,y,u)

    def pane(face,points,c,t=0):
        poly([face(u,y,t) for u,y in points],c)

    def rect(face,u,y,w,h,c,t=0,r=0,high=None):
        a=w/2;b=h/2
        if r:
            r=min(r,a*.88,b*.88)
            path=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
        else:
            path=[(-a,-b),(a,-b),(a,b),(-a,b)]
        shade=[rgb_of(c if dy<0 else high) for dx,dy in path] if high else c
        pane(face,[(u+dx,y+dy) for dx,dy in path],shade,t)

    def stroke(face,a,b,w,c,t):
        x,y=a;xx,yy=b
        scale=.5*w/((xx-x)**2+(yy-y)**2)**.5
        du=(yy-y)*scale;dv=(x-xx)*scale
        pane(face,[(x+du,y+dv),(xx+du,yy+dv),(xx-du,yy-dv),(x-du,y-dv)],c,t)

    # Lettere a matrice 5x7. Unisco le celle contigue dello stesso tratto.
    # Niente atlanti supplementari o testo ad alta risoluzione nel GLB.
    font={
        'A':[14,17,17,31,17,17,17], 'B':[30,17,17,30,17,17,30],
        'C':[15,16,16,16,16,16,15], 'D':[30,17,17,17,17,17,30],
        'E':[31,16,16,30,16,16,31], 'I':[14,4,4,4,4,4,14],
        'L':[16,16,16,16,16,16,31], 'M':[17,27,21,21,17,17,17],
        'N':[17,25,25,21,19,19,17], 'O':[14,17,17,17,17,17,14],
        'P':[30,17,17,30,16,16,16], 'R':[30,17,17,30,20,18,17],
        'S':[15,16,16,14,1,1,30], 'T':[31,4,4,4,4,4,4],
        'U':[17,17,17,17,17,17,14], 'V':[17,17,17,17,10,10,4],
        '0':[14,17,17,17,17,17,14], '7':[31,1,2,2,4,4,4],
    }

    def text(face,label,u,y,w,h,c,t):
        du=w/(len(label)*6-1)
        dv=h/7
        for i,k in enumerate(label):
            mask=font[k][:]
            for row in range(7):
                for col in range(5):
                    bit=16>>col
                    if not mask[row]&bit:continue
                    length=1
                    while col+length<5 and mask[row]&(bit>>length):length+=1
                    bits=((1<<length)-1)<<(5-col-length)
                    rows=1
                    while row+rows<7 and mask[row+rows]&bits==bits:rows+=1
                    for j in range(row,row+rows):mask[j]&=~bits
                    x=u-w/2+du*(i*6+col+length/2)
                    z=y+h/2-dv*(row+rows/2)
                    rect(face,x,z,du*length,dv*rows,c,t)

    # Telaio, fiancate e tetto arrotondato. Tinta più scura sotto i gocciolatoi
    # e vicino alla strada, con bordo chiaro sullo spigolo della lamiera.
    box(0,.386,0,8.62,.259,1.716,'10151b',.064)
    box(0,.713,0,8.734,.699,1.792,'2b2321',.059)
    loft([(0,1.042,0,8.85,2.25,.085,'e16017'),
          (0,1.265,0,8.85,2.25,.085,sunlit),
          (0,1.34,0,8.85,2.25,.085,paint),
          (-.062,2.58,0,8.726,2.25,.085,'e56715'),
          (-.065,2.662,0,8.713,2.25,.089,'aa3f10'),
          (-.07,2.7,0,8.71,2.237,.09,'fe8e29'),
          (-.071,2.777,0,8.647,2.135,.121,'e67a27'),
          (-.072,2.809,0,8.522,1.968,.109,'f09845')])
    for x in [-2.42,1.84]:
        bevel(x,2.805,0,.975,.034,1.035,'bc6a30',.05,.014)
        box(x,2.843,0,.838,.014,.919,'dbb481',.044)

    # Sottoscocca e pezzi angolari del rivestimento.
    for end,face in [(1,front),(-1,rear)]:
        rect(face,0,.6835,2.08,.717,'aa4417',high='e16017')
        for s in sides:
            poly([(end*4.34,.325,s*1.125),(end*4.425,.325,s*1.04),
                  (end*4.425,1.042,s*1.04),(end*4.34,1.042,s*1.125)],
                 [rgb_of(v) for v in ['9c4019','a53e16','e16017','e16017']],end*s<0)
        box(end*4.394,.46,0,.17,.361,2.258,trim,.055)
        box(end*4.408,.312,0,.151,.093,2.214,'262b35',.045)
        rect(face,0,.477,2.086,.024,'48535b',.056)
        # Targa di scena: le due bande sono blu e i caratteri sono fittizi.
        box(end*4.487,.364,0,.019,.121,.456,'e6dfc7',.009)
        for s in sides:rect(face,s*.199,.364,.038,.103,'243959',.075)
        text(face,'LP0707',0,.364,.29,.066,'303c49',.075)

    axles=(-2.594,2.349)

    def wheel(x,s):
        # Cerchione incassato e flangia del mozzo sopra il pneumatico sfaccettato.
        def radial(angle,r,depth):
            return (x+cos(angle)*r,.434+sin(angle)*r,depth*s)
        def ring(r,z,n=16):
            return [radial(i*tau/n,r,z) for i in range(n)]
        def edge(r,z,rr,zz,inner,outer,n=16):
            a=ring(r,z,n);b=ring(rr,zz,n)
            colors=[rgb_of(q) for q in (inner,inner,outer,outer)]
            for i in range(n):
                poly([a[i-1],a[i],b[i],b[i-1]],colors,s<0)
        def disk(r,z,c,n=16):
            poly(ring(r,z,n),c,s<0)
        edge(.434,.88,.434,1.087,'060a0e','161b23')
        edge(.434,1.087,.401,1.125,'0e151d','343a41')
        edge(.401,1.125,.364,1.139,'2e3439','272f34')
        edge(.364,1.139,.271,1.135,'23282d','12171c')
        edge(.271,1.135,.248,1.144,'727b80','b5b6b0')
        edge(.248,1.144,.215,1.113,'868a8b','48494c')
        disk(.215,1.113,'777d7e')
        for j in range(8):
            a=j*tau/8
            poly([radial(a-.162,.15,1.114),radial(a-.156,.203,1.114),
                  radial(a+.156,.203,1.114),radial(a+.162,.15,1.114)],'252831',s<0)
        edge(.142,1.114,.11,1.144,'5d6365','aca99e',10)
        disk(.11,1.144,'666a6a',10)
        edge(.065,1.145,.052,1.166,'4d5153','d8cdb8',8)
        disk(.052,1.166,'a4a599',8)
        for j in range(6):
            a=tau*j/6
            poly([radial(a-.108,.073,1.146),radial(a-.098,.096,1.146),
                  radial(a+.098,.096,1.146),radial(a+.108,.073,1.146)],'343939',s<0)

    for s in sides:
        def side(u,y,t=0):
            return (s*u,y,s*(1.125+t))
        # I passaruota sono ritagliati nel profilo inferiore della fiancata.
        ends=[-4.34]
        for x in axles:
            ends.extend([x-.535,x+.535])
            wheel(x,s)
            for j in range(10):
                def arch(k,r,z):
                    a=(1-k/10)*pi
                    return (x+cos(a)*r,.434+sin(a)*r,s*z)
                outer=arch(j,.535,1.125);next_point=arch(j+1,.535,1.125)
                poly([outer,next_point,(next_point[0],1.042,s*1.125),(outer[0],1.042,s*1.125)],
                     [rgb_of(v) for v in ('a34314','a34314','e16017','e16017')],s<0)
                for a,b,za,zb,color in [(.535,.5,1.125,1.145,'3a3530'),(.5,.464,1.145,1.117,trim),
                                         (.464,.464,1.117,.891,'0d141a')]:
                    poly([arch(j,b,zb),arch(j+1,b,zb),arch(j+1,a,za),arch(j,a,za)],color,s<0)
            for d in sides:
                rect(side,s*(x+.499*d),.385,.072,.10,trim,.005)
            box(x-.506,.272,s*1.014,.042,.212,.226,trim)
        ends.append(4.34)
        for lo,hi in zip(ends[::2],ends[1::2]):
            rect(side,s*(lo+hi)/2,.6835,hi-lo,.717,'973c18',high='e16017')
            rect(side,s*(lo+hi)/2,.37,hi-lo,.094,'293038',.013,high='48515a')
            rect(side,s*(lo+hi)/2,.455,hi-lo,.014,'f08024',.008)
        # Modanature, portelli di servizio, cerniere e prese d'aria del motore.
        for y,h,c in [(1.116,.029,'953f1d'),(1.149,.018,'f59846'),(1.294,.047,trim),(2.661,.029,trim)]:
            rect(side,-.041*s,y,8.48,h,c,.004)
        for x in [-3.23,-1.961,-.82,1.565,1.734,2.986]:
            rect(side,x*s,.775,.014,.635,'84401e',.006)
            rect(side,x*s+.014,.772,.008,.634,'e07d2c',.006)
        for x in [-3.71,-1.757,.908,3.97]:
            rect(side,x*s,.61,.143,.049,'71351c',.01,.012)
            rect(side,x*s,.618,.101,.017,chrome,.012)
            rect(side,x*s,1.134,.129,.054,trim,.01,.01)
            rect(side,x*s,1.137,.105,.034,'ffb649',.012)
        for j in range(10):
            rect(side,-3.737*s,.729+j*.034,.832,.022,'68311d',.006,high='49251b')
        # Finestre laterali fumé, lunette scorrevoli e riflessi delle facciate.
        bays=[(-4.263,-2.89),(-2.844,-1.397),(-.036,1.358),(1.4,2.999)] if s==1 else [
            (-4.179,-3.013),(-2.971,-1.517),(-1.475,-.057),(-.015,1.398),(1.44,2.88),(2.922,4.263)]
        for j,(left,right) in enumerate(bays):
            u=(left+right)*.5;w=right-left
            rect(side,u,1.988,w,1.313,black,.006,.064)
            rect(side,u,1.979,w-.098,1.211,glass_low,.01,.041,glass_top)
            rect(side,u,2.458,w-.105,.24,'425966',.013,.018,'324457')
            rect(side,u,2.318,w-.055,.039,trim,.015)
            rect(side,u+.04,2.463,.028,.264,'24303c',.016)
            rect(side,u,2.297,w-.155,.009,'8c9a9e',.016)
            # Sagome dei sedili e fasce di cielo riflesse.
            for i in range(2):
                rect(side,u+w*(i*.435-.22),1.506,w*.278,.243,'1b2935',.013,.035,'293b48')
            a=left+.088
            k=.2+(j%3)*.125
            pane(side,[(a,2.065-.085*(j%3)),(a+k*w,2.2),(a+(k+.053)*w,2.29),(a,2.29)],
                 [rgb_of(c) for c in ('3e596b','597483','8193a1','7490a2')],.014)
            # Il profilo discontinuo del riflesso si legge anche col filtro CRT.
            h=[1.91,1.799,1.977,1.855,1.916,1.782][j]
            for dx,dy,dw in [(.14,h-.081,.16),(.3,h,.295),(.595,h+.034,.078),(.673,h-.055,.2)]:
                rect(side,left+(dx+dw/2)*w,(dy+1.663)/2,dw*w,dy-1.663,'354859',.012,high='485e6b')
            stroke(side,(right-.28,2.09),(right-.163,2.295),.017,'8396a3',.014)
            if j%2==0:
                rect(side,u+.116,1.856,.021,.887,'847356',.015)
        if s==1:
            # Porte a libro sul lato del marciapiede.
            for u,w,label in [(3.629,1.176,'ENTRATA'),(-.71,1.266,'USCITA')]:
                rect(side,u,1.472,w,2.308,'0e151f',.021,.056)
                for k in sides:
                    mid=u+k*(w*.241)
                    rect(side,mid,1.452,w*.443,2.15,'343840',.024,.047)
                    rect(side,mid,1.775,w*.367,1.325,glass_low,.027,.049,'526b79')
                    rect(side,mid,.762,w*.367,.574,'1f2935',.027,.049,'344752')
                    rect(side,mid,1.045,w*.432,.027,black,.029)
                    rect(side,mid+k*.127,1.607,.019,.851,'a67b45',.029)
                    stroke(side,(mid-.173,1.772),(mid+.119,2.382),.032,'66818d',.031)
                    for y in [.483,1.024,2.303]:
                        rect(side,mid-k*.248,y,.03,.109,'686e70',.031)
                rect(side,u,2.517,.664,.145,'dde2d8',.029,.014)
                text(side,label,u,2.515,.56,.09,trim,.031)
                rect(side,u,.354,w-.015,.035,'bd9f67',.031)
        # Nomi locali sulla carrozzeria, secondo la grafica della testata.
        u=.841 if s==1 else .018
        text(side,'AUTOLINEE',u,.963,1.156,.098,'4d372d',.009)
        text(side,'LAMPEDUSA',u,.816,1.284,.116,'ead4af',.01)

    # Lunotto e pannello di accesso al vano motore, con le luci a colonna.
    rect(rear,0,1.993,2.026,1.258,trim,.006,.073)
    rect(rear,0,2.021,1.915,1.063,glass_low,.009,.053,'647f8a')
    for j in range(8):
        rect(rear,0,1.602+j*.109,1.832,.008,'3b4e56',.012)
    rect(rear,0,1.19,1.305,.257,'bb4712',.013,.016)
    text(rear,'LAMPEDUSA',0,1.189,1.084,.13,'efe5cf',.015)
    rect(rear,0,.852,1.526,.382,'802e15',.004,.023)
    for i in range(8):
        rect(rear,0,.717+i*.039,1.465,.021,'51281b',.009,high='c66225')
    for s in sides:
        rect(rear,s*.911,.893,.194,.446,black,.013,.028)
        for j,c in enumerate(['ae2421','ffc26c','db3728']):
            rect(rear,s*.911,.763+.132*j,.151,.113,tone(c,.57),.017,.014,c)
        rect(rear,s*.84,2.675,.169,.045,'9a2726',.007,.013)

    # Grande parabrezza nero, visiera sopra il vetro e riflessi a due toni.
    rect(front,0,2.047,2.061,1.345,black,.007,.064)
    rect(front,0,1.961,1.967,1.064,glass_low,.011,.048,'6e7483')
    rect(front,0,2.602,1.955,.198,'171d29',.014,.023,'222732')
    rect(front,0,2.421,1.884,.105,'495560',.013)
    rect(front,-.637,1.953,.014,.882,'af9467',.017)
    for u,c in [(-.491,'192338'),(.389,'24313f'),(.652,'253044')]:
        rect(front,u,1.768,.225,.49,'111d2b',.017,.049,c)
    for u in [-.754,-.427,.427,.79]:
        rect(front,u,1.978,.036,.954,'283445',.016)
    rect(front,-.185,1.9,.272,.576,'344958',.017,.014,'859096')
    rect(front,.115,1.913,.299,.36,'344654',.017,.008,'909899')
    rect(front,.549,1.976,.105,.339,'384a58',.017,.01,'899099')
    pane(front,[(-.304,1.96),(.657,2.125),(.756,2.345),(-.304,2.345)],
         [rgb_of(c) for c in ['596979','747a81','8f9194','7f8993']],.018)
    pane(front,[(-.936,1.508),(-.797,1.521),(-.732,2.278),(-.897,2.273)],
         [rgb_of(c) for c in ['172339','1e2b3d','293849','273344']],.018)
    rect(front,-.308,1.869,.045,.882,'273343',.019)
    rect(front,-.337,1.945,.013,.73,'c0b49c',.02)
    rect(front,.016,1.953,.026,.354,'4c5761',.019)
    rect(front,.127,2.039,.245,.023,'697179',.019)
    pane(front,[(.249,1.455),(.839,1.455),(.954,1.626),(.782,1.559)],'5b7281',.018)
    rect(front,.196,1.501,1.26,.121,'161e2b',.019,.034)
    # Volante inclinato e bracci snodati dei tergicristalli.
    for i in range(12):
        a=i*tau/12;b=(i+1)*tau/12
        stroke(front,(.366+.179*cos(a),1.69+.118*sin(a)),(.366+.179*cos(b),1.69+.118*sin(b)),.024,'1a2531',.02)
    for s in sides:
        stroke(front,(.368,1.57),(.368+s*.129,1.76),.022,'17212e',.02)
        u=.45*s
        stroke(front,(u-.072,1.376),(u+.273,1.64),.034,'17212b',.037)
        stroke(front,(u-.124,1.415),(u+.201,1.544),.022,'17212b',.036)
        stroke(front,(u-.058,1.534),(u+.455,1.741),.029,black,.038)
        rect(front,u-.072,1.381,.075,.05,black,.038,.016)
        # Bracci e specchi retrovisori.
        pipe((4.004,2.296,1.096*s),(4.132,2.296,1.157*s),.024,trim,n=6)
        pipe((4.132,2.296,1.157*s),(4.331,2.237,1.157*s),.02,trim,n=6)
        pipe((4.331,2.237,1.157*s),(4.331,2.159,1.157*s),.018,trim,n=6)
        bevel(4.341,1.838,s*1.12,.176,.349,.14,trim,.032,.029)
        box(4.248,2.017,s*1.119,.012,.265,.112,'879296',.005)

    # Cartelli di linea, sportello asimmetrico, feritoie e fregio centrale.
    rect(front,-.792,2.374,.332,.148,'c6d3d9',.023,.008)
    text(front,'BLU',-.792,2.373,.256,.1,'162c54',.026)
    rect(front,-.287,2.398,.505,.108,'d1d1c5',.023)
    text(front,'PONENTE',-.287,2.395,.446,.071,'16273d',.026)
    rect(front,-.704,1.022,.475,.46,'7c2d10',.012,.067)
    rect(front,-.704,1.031,.454,.428,black,.016,.06)
    rect(front,-.704,1.04,.372,.344,'16202b',.02,.04,'3d5053')
    rect(front,-.704,.91,.302,.026,'486068',.022)
    rect(front,-.646,1.153,.125,.043,'70878b',.023)
    rect(front,.655,1.206,.416,.078,'91320f',.011,.012)
    for j in range(3):rect(front,.655,1.186+j*.021,.39,.011,'3d2620',.016)
    text(front,'AUTOLINEE',-.024,1.303,.664,.064,'4d3730',.016)
    text(front,'LAMPEDUSA',.147,1.013,1.067,.084,'edcca3',.016)
    for s in sides:
        stroke(front,(0,1.157),(.158*s,1.186),.039,'fad18a',.017)
        rect(front,.78*s,.552,.378,.155,black,.059,.022)
        for k in [-.069,.059]:
            rect(front,(.753+k)*s,.554,.118,.111,'a9a599',.062,.018,'fff6d2')
            rect(front,(.743+k)*s,.552,.06,.053,'fff3be',.064,.014)
        rect(front,.917*s,.558,.062,.105,'b64418',.064,.011,'ffa937')
    rect(front,0,.558,.745,.169,'101822',.059,.028)
    # Fregio a rilievo nel fascione dei fari.
    badge='ebe8d8'
    rect(front,-.255,.558,.035,.108,badge,.065)
    pane(front,[(-.185,.504),(-.139,.504),(-.103,.612),(-.137,.612),
                (-.162,.535),(-.185,.612),(-.221,.612)],badge,.065)
    rect(front,-.075,.558,.033,.108,badge,.065)
    for j in [-1,0,1]:
        rect(front,-.025,.558+j*.04,.067,.027,badge,.065)
    for u in [.078,.206]:
        rect(front,u,.558,.117,.108,badge,.065,.023)
        rect(front,u,.558,.051,.056,'101822',.068,.011)
    rect(front,.124,.558,.051,.029,'101822',.069)
    finish('bus')


autobus()
