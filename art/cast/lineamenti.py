"""Atlante pittorico originale degli otto comprimari di P.I.T.I.O.
Le coordinate della proiezione dipendono dal profilo del cranio in cast.py.
Ogni volto usa una scheda da 168 × 200 texel, senza foto di persone esterne.
"""
import numpy as np

# nome, incarnato, capelli, maglia, pantaloni, spalle, altezza, femminile
CAST = {
    'carabiniere':('c38664','332127','151d35','151d35',.86,1.027,False),
    'security':   ('975438','1a161b','162d3f','152c3a',.884,1.042,False),
    'civile':     ('b06e4c','332124','b14c2b','304360',.78,1.015,False),
    'civile2':    ('c38361','2b1f23','84303b','394357',.799,.991,True),
    'civile3':    ('b57952','9b9990','deccab','303946',.909,.959,False),
    'civile4':    ('e5a078','853f27','a5a259','363f44',.801,1.016,True),
    'civile5':    ('844730','19151a','3a7174','3f4347',.843,1.066,False),
    'civile6':    ('c88d68','52433e','ddd4bc','77573e',.86,1.003,False),
}
W,H,PAD=168,200,28
# Pendenza degli occhi, spessore delle sopracciglia, iride, barba, baffi,
# rughe, sorriso, larghezza mascella, larghezza occhi.
FEATURES = {
    'carabiniere':(.32,1.07,'503729',.27,.07,.45,-1.05,1.065,1.01),
    'security':   (-.66,1.2,'38251f',.854,.926,.33,-.57,1.104,.975),
    'civile':     (.68,.93,'527064',.543,.93,.287,.913,1.016,1.02),
    'civile2':    (1.41,.8,'574738',0,0,.138,1.591,.945,1.09),
    'civile3':    (-1.162,1.235,'46565f',.94,.974,.96,.16,1.129,.904),
    'civile4':    (1.178,.718,'456254',0,0,.23,.907,.986,1.052),
    'civile5':    (-.155,.95,'33211d',.111,.342,.085,1.287,1.004,1.081),
    'civile6':    (.06,1.024,'4a3c2a',.162,.97,.574,-.178,1.082,.948),
}

def coords(name,u,y):
    i=list(CAST).index(name)
    return (((i%4)+.5+.47*u)/4,(PAD+H*((i//4)+.032+.936*min(1,max(0,y/177))))/(2*H+PAD))

def rgb(s):
    return np.array([int(s[i:i+2],16) for i in [0,2,4]])/255.

def atlas():
    image=np.ones((PAD+H*2,W*4,4),dtype=np.float32)
    y,x=(np.mgrid[:H,:W]+.5)
    y=(y/H-.032)*177/.936
    x=(x/W-.5)/.47
    a=np.abs(x)
    def line(z,w):
        return np.exp(-np.square(z/w))
    def soft(z):
        t=np.clip(z,0,1)
        return t*t*(3-2*t)
    def oval(cx,cy,w,h):
        return line(a-cx,w)*line(y-cy,h)
    for i,(name,details) in enumerate(CAST.items()):
        skin,hair,_,_,_,_,female=details
        tilt,heavy,iris,beard,stache,age,smile,jaw,eyeSize=FEATURES[name]
        rng=np.random.default_rng(128+i)
        grit=rng.normal(0,1,x.shape)
        tone=rgb(skin)
        t=np.zeros((H,W,3))+tone
        def paint(c,f):
            if type(c)==str:c=rgb(c)
            k=np.clip(f,0,1)[:,:,None]
            t[:]=t*(1-k)+c*k
        def shade(f):
            t[:]=t*(1+f[:,:,None])
        def lip(z):
            return 42.6+.7*np.cos(z*11)+(smile*2.9)*np.minimum(.9,z*z*5)
        # Zigomi, tempie, ponte del naso e solchi del mento.
        shade(.11*oval(.216,141,.47,29)-.121*oval(.92,106,.22,46))
        shade(-.085*oval(.748,55,.207,24)+.082*oval(.56,85,.31,12))
        shade(.085*oval(0,21,.285,9)-.134*oval(0,31,.231,4)-.127*line(y,6.6))
        shade(-.189*oval(.391,109,.391,14)-.058*oval(.56,98,.24,7.6))
        paint('b45443',oval(.642,75,.38,16)*(.245 if female else .14))
        shade(.076*oval(.0,93,.085,18)-.139*oval(.172,87,.084,19)-.18*oval(.26,69,.055,7))
        paint('b46149',oval(.0,73,.24,6)*.18)
        shade(.093*oval(0,76,.097,3)-.225*oval(0,63,.227,3.7))
        paint('4b271c',oval(.136,65.76,.064,1.71)*.81)
        shade(.058*oval(.22,70,.061,4)-.116*oval(0,55,.059,5.9))
        curve=.227+(64-y)*.009-.00012*(64-y)**2
        shade(-(.089+age*.191)*line(a-curve,.03)*line(y-53,15))
        shade((.079+age*.097)*line(a-curve-.052,.041)*line(y-57,16))
        # Rilievi della fronte, rughe leggere sotto le palpebre.
        for j in range(3):
            f=y-137-j*6+2.35*np.cos(a*4.8+.43*i+j*.71)
            shade(age*(-.132*line(f,.74)+.087*line(f-1.29,.89))*line(a-.21,.46))
        for j in (-1,0,1):
            lid=y-106+(a-.636)*(23*j+1.6)+tilt*1.1
            shade(-age*.194*line(lid,1.1)*line(a-.752,.083))
        # Arcata sopraccigliare con pelo disegnato singolarmente.
        arch=121+4.4*np.sin((a-.164)*4.41)+tilt*(a-.43)*3.2-.89*smile
        if female:arch+=2.56
        browZone=soft((a-.117)/.112)*soft((.802-a)/.202)
        browWidth=(4.51-a*2.9)*heavy
        shade(-.198*browZone*line(y-arch+1,6.7))
        paint(rgb(hair)*.76,browZone*line(y-arch+.37*grit,browWidth)*(1.33+.126*grit))
        paint(rgb(hair)*1.13,browZone*line(y-arch-1,browWidth*1.17)*np.maximum(0,np.cos(a*279+.7*y))*.457)
        # Palpebre a mandorla, iride e riflesso singolo.
        q=(a-.443)/(.214*eyeSize)
        b=np.maximum(0,1-q*q)
        mid=105.6+tilt*q+.276*q
        top=mid+(4.5 if female else 3.9)*b+.44
        low=mid-(3.91 if female else 3.62)*b-.15
        rangeX=soft((1.12-np.abs(q))/.16)
        sclera=soft((top-y+.54)/1.07)*soft((y-low+.43)/.94)*rangeX
        shade(-.244*line(y-top-2.37,1.26)*rangeX)
        shade(.068*line(y-top-4.8,1.26)*rangeX)
        shade(-(.123+.198*age)*line(y-low+4.59,1.71)*line(q,.812))
        shade((.078+.10*age)*line(y-low+6.86,1.15)*line(q,.862))
        paint('ddcebb',sclera*(.962-.157*np.abs(q)))
        radius=np.hypot((a-.442)*70,(y-106.27))/.917
        paint('251b1b',soft((6.28-radius)/.81)*sclera)
        paint(iris,soft((5.27-radius)/.81)*sclera)
        shade(.242*line(y-103.2,1.65)*line(q,.268)*sclera)
        paint('171415',soft((3.2-radius)/.73)*sclera)
        paint('fff5e3',line(x-np.sign(x)*.442+.027,.0146)*line(y-107.58,1.07)*sclera)
        paint('2d1f1a',line(y-top,.84 if not female else 1.31)*rangeX*.991)
        paint('694137',line(y-low,.83)*rangeX*.679)
        # Barbe, peluria sulle basette e baffi. L'attaccatura cambia per attore.
        hairColor=rgb(hair)
        fur=line(np.sin(x*317+y*.64),.8)*.21+grit*.114
        fade=soft((32+53*a**2.25-y+3*grit)/11)*soft((y+1)/7)
        outline=soft((a-.284)/.311)*soft((a-.271)/.1)+soft((37-y)/8)
        paint(hairColor,beard*fade*np.minimum(1,outline)*(.79+fur))
        paint(hairColor,beard*line(a,.103)*line(y-31,9)*(.69+fur))
        mx=53-6.1*soft((a-.174)/.239)
        moustache=soft((.473-a)/.152)*line(y-mx,4.2+stache*2.9)*(.86+fur)
        paint(hairColor,stache*moustache*(.62+.54*soft(a/.064)))
        # Pieghe delle labbra e linea espressiva.
        l=lip(a)
        end=soft((.427+.012*smile-a)/.137)
        width=(1.34+.43*smile if female else 1.24)
        shade(-.25*line(y-l,2.38)*line(a-.38,.057))
        paint('92443f' if female else tone*(.8,.676,.714),line(y-l-2.15-.72*np.sin(a*21),width*1.81)*end)
        paint('bf604e' if female else tone*(.991,.837,.86),line(y-l+2.83,width*2.1)*end)
        paint('4e2525',line(y-l,.92)*end*.865)
        shade(.099*line(y-l+3.46,.75)*line(a-.057,.129))
        # Grana fine e raccordo del colore sulle tempie.
        shade(.017*grit+.007*np.sin(112*x+.34*y))
        paint(tone,soft((a-.868)/.16)*.79+soft((y-154)/20))
        x0,y0=i%4*W,PAD+i//4*H
        image[y0:y0+H,x0:x0+W,:3]=np.clip(t,0,1)
    return image
