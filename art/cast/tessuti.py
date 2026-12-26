"""Atlante originale del guardaroba. Tutte le zone sono opache e condivise.
U descrive un giro completo del busto o dell'arto, V va dall'orlo alle spalle.
La linea delle spalle e delle pieghe appartiene al costume, non al mondo.
"""
import numpy as np
from math import pi

TILE, PAD = 176, 5
NAMES = ('base','maglia','bomber','giacca',
         'felpa','pantalone','denim','abito',
         'manica','gessato','pelle','mantello')
COLS,ROWS = 4,3
SCREEN=.49
INFRARED=.81
WIDTH,HEIGHT=.172,.344
BOTTOM=.074

def coords(kind,u,v):
    if kind=='panatura':
        kind='base'
        u=.415*u
    elif kind in ('telefono','infrarossi'):
        u=(SCREEN if kind=='telefono' else INFRARED)+WIDTH*u
        v=BOTTOM+HEIGHT*v
        kind='base'
    elif kind=='base':
        u,v=.779,.5
    q=NAMES.index(kind)
    return (((q%COLS)+(PAD+u*(TILE-2*PAD))/TILE)/COLS,
            ((q//COLS)+(PAD+min(1,max(0,v))*(TILE-2*PAD))/TILE)/ROWS)

def atlas():
    rng=np.random.default_rng(2027)
    image=np.ones((ROWS*TILE,COLS*TILE,4),dtype=np.float32)
    y,x=(np.mgrid[:TILE,:TILE]+.5-PAD)/(TILE-2*PAD)
    def band(d,w):return np.exp(-np.square(d/w))
    def ridge(d,width):
        return band(d,width*.66)*-.75+band(d-width,width*.75)*.5
    def seam(d,width=.004):
        return -.40*band(d,width)+.22*band(d-.007,width*.73)+.16*band(d+.007,width*.73)
    def folds(phase,amplitude,area=.1):
        a=phase+.24*np.sin(2*pi*x*5+phase*.28)
        return amplitude*(np.sin(a)*.59+.34*np.sin(a*2.27+.11)+.16*np.sin(a*3.14-.21))*area
    def stripe(freq,warp):
        q=np.mod((x+warp)*freq+.5,1)-.5
        return .43*band(q,.113)+.07*band(q-.07,.095)-.097*band(q+.15,.096)
    def spar(d,width,strength):
        return strength*(.9*band(d,width)-.8*band(d-width,width*.67))
    front=np.cos(2*pi*x)
    centre=.25-np.abs(x%1-.5)
    rear=np.abs(x-.5)
    side=np.abs(centre)
    cleft=np.abs(x-np.round(x))
    cross=np.sin(x*2*pi)
    # La grana si attenua con le mipmap. Le pieghe più ampie restano leggibili.
    weave=np.sin(141*pi*x-95*pi*y)*.019+.013*np.cos(y*180*pi)+.01*np.sin(x*90*pi)
    for k,name in enumerate(NAMES):
        a=.871+weave+rng.normal(0,.026,x.shape)
        a+=.029*np.sin((4.3*y+4*x)*pi)+.011*np.cos(31*x+3*y)
        if name=='base':
            a[:]=.957
            # Il campione neutro compatto lascia metà scheda libera per
            # la crosta dorata delle arancine sul vassoio di Kate.
            grain=rng.normal(.823,.194,a.shape)
            crumbs=np.where(rng.random(a.shape)>.88,1.,0.)
            for dx,dy in ((0,1),(1,0),(1,1),(-1,0)):
                grain+=.055*np.roll(crumbs,(dx,dy),axis=(0,1))
            grain+=.106*crumbs-.118*np.roll(crumbs,(2,0),axis=(0,1))
            grain+=.062*np.sin(71*x+2*np.sin(16*y))+.041*np.sin(27*y+16*x)
            a[x<.468]=grain[x<.468]
        elif name in ('maglia','bomber','giacca','felpa','pelle'):
            formal=name=='giacca'
            coat=name in ('bomber','felpa','pelle')
            scale=.5 if formal else 1.24 if name=='pelle' else .96
            a+=.047*front*front-.108*band(side,.063)
            a+=.047*band(rear,.16)-.077*band(rear,.046)*band(y-.68,.18)
            # Pieghe radiali delle scapole e sopra il cinturino
            for j in (-1,1):
                u=(x-.5)*j
                strength=np.clip(.47+u*30,0,1)
                for yy,slope,radius,amt in [(.75,.55,.12,.17),(.63,.91,.11,.21),
                                   (.51,1.26,.084,.11),(.73,-.42,.09,.13),
                                   (.17,-.37,.099,.23),(.25,-.61,.086,.165),
                                   (.13,.56,.11,.17),(.039,.24,.093,.13)]:
                    d=y-yy-slope*(u-.13)-.014*np.cos(22*u+96*yy+j)
                    a+=ridge(d,.027)*amt*scale*band(u-.131,radius)*strength
                a+=.11*scale*ridge(y-.365+.87*(u-.19),.021)*band(u-.151,.053)*strength
            for h,u,a0,sign in [(.57,.105,.15,1),(.41,.886,.13,-1),(.66,.919,.145,1),
                            (.3,.12,.2,-1),(.225,.871,.27,.87),(.096,.865,.12,-.67),(.127,.103,.15,.81)]:
                d=y-h-(x-u)*sign+.032*np.sin(x*24)
                a+=scale*a0*ridge(d,.026)*band(x-u,.08)
            a+=folds(x*24.+y*4.6+.62*np.sin(x*19.-y*10),.12,band(y-.30,.37))
            a+=scale*folds(y*49.+np.sin(x*30.+.12),.12,band(y-.164,.099))
            a+=seam(side-.007,.0039)*.8
            a+=seam(y-.03,.004)*.67
            if formal:
                a+=stripe(34,.0028*np.sin(5.3*y+6*pi*x)+.00156*cross*np.sin(y*12))*1.21
                a+=seam(rear,.005)*1.13
                a-=.13*band(y-.99,.035)
                a+=.82*seam(rear-.139+.024*band(y-.37,.24),.004)*band(y-.51,.36)
                a+=.29*ridge(y-.799+.88*(rear-.166),.032)*band(rear-.175,.084)
            elif coat:
                yoke=.757+.093*np.minimum(1,rear*6)
                a+=seam(y-yoke,.004)*.89*(rear<.252)
                a+=seam(rear-.145+.025*band(y-.42,.25),.0035)*.51
                a+=seam(y-.069,.004)
                if name=='pelle':
                    a+=.093*np.sin(23*x+8*y-7*cross)
                    a+=.20*band(rear-.071,.024)*band(y-.68,.44)
                    a+=.22*ridge(y-.738-.51*(rear-.17),.019)*band(rear-.127,.128)
                if name=='felpa':
                    a+=-.215*band(rear,.128)*band(y-.81,.25)
                    a-=.064*(y<.046)
                if name=='bomber':
                    a-=(y<.12)*(.1+.08*np.cos(x*273))
                    a+=seam(y-.12)
            else:
                a+=seam(y-.069,.004)*.4
                a+=.05*band(rear,.095)*band(y-.53,.32)
        elif name in ('denim','pantalone','abito'):
            formal=name=='abito'
            scale=.72 if formal else 1.05
            a-=.108*band(side,.061)
            a+=.072*band(rear,.1)+.041*band(cleft,.085)
            a+=folds(2*pi*x*5.+4*y+.41*np.sin(y*16+2*pi*x*2),.086)
            a+=.11*scale*folds(y*52.+np.sin(x*15.3),1,band(y-.094,.072)+band(y-.471,.073))
            for h,w,amp,f in ((.043,.014,.235,2),(.102,.025,.165,1),(.161,.017,.17,3),
                         (.394,.022,.18,2),(.448,.016,.287,2),(.501,.021,.162,3),(.55,.027,.12,1),(.869,.019,.152,2)):
                angle=y-h+.020*np.sin(2*pi*x*f+17*h)+.008*np.sin(2*pi*x*4+8*h)
                a+=amp*scale*ridge(angle,w)
            a+=seam(side,.008)*.85
            a+=seam(y-.024,.003)*.6
            if formal:
                a+=stripe(15,.004*np.sin(4.5*y+12.56*x)+.003*cross*np.sin(22*y))
                a+=spar(cleft,.017,.13)
                a+=spar(rear,.018,.13)
            elif name=='denim':
                a+=.116*band(y-.672,.168)*band(cleft,.135)
                a+=.073*band(y-.648,.124)*band(rear,.167)
                a+=.043*band(y-.515,.091)*band(cleft,.13)
                a+=weave*1.16
                a+=.035*np.sin(x*2*pi*68)
                a+=.039*folds(y*165.+np.sin(2*pi*x*6),1,band(y-.885,.119))
            else:
                a+=folds(y*16+.61*np.sin(x*28),.08,band(y-.315,.175))
        elif name in ('manica','gessato'):
            formal=name=='gessato'
            a-=.121*band(side,.091)
            a+=.039*front+.088*band(rear-.021,.171)
            for i,h in enumerate((.068,.123,.155,.196,.231,.333,.432,.482,.515,.584,.625,.821)):
                slope=.015+.013*np.sin(i*2.3)
                axis=y-h-slope*np.sin(2*pi*x*2.01+i*1.96)-.022*cross
                a+=(.153 if formal else .265)*(.54+.5*np.sin(x*2*pi+1.93*i))*ridge(axis,.019)
            a+=seam(side-.01,.005)*.53
            a+=seam(y-.084,.006)
            a+=.284*ridge(y-.713-.117*cross,.031)*band(rear-.252,.206)
            if formal:
                a+=stripe(12,.0046*np.sin(y*10+cross*1.4))
            else:
                a+=folds(2*pi*x*4+.89*np.sin(y*16),.09,band(y-.554,.45))
        elif name=='mantello':
            # Ciuffi allungati lungo il profilo dei muscoli e pelo corto.
            a+=.058*np.sin(71*pi*x+np.sin(5*pi*y+24*x))
            a+=.041*np.cos(23*pi*x+.9*np.sin(12*y+8*x))
            a+=.042*np.sin(11*pi*y+18*x)
            for step in (11,4):
                samples=rng.normal(.0,.071,(TILE//step+2,TILE))
                v=np.arange(TILE)/step
                ux=(np.arange(TILE)[None,:]+np.rint(np.sin(11*y+3*x)*3)).astype(int)%TILE
                index=v.astype(int)[:,None]
                frac=(v%1)[:,None]
                a+=samples[index,ux]*(1-frac)+samples[index+1,ux]*frac
        px=k%COLS*TILE
        py=k//COLS*TILE
        image[py:py+TILE,px:px+TILE,:3]=np.clip(np.round(a*90)/90,.25,1)[:,:,None]
    # Due schermi da 29 per 57 texel nel margine libero della prima
    # scheda. Nessun materiale o caricamento aggiuntivo per la termica.
    for start in (SCREEN,INFRARED):
        u=(x-start)/WIDTH
        v=(y-BOTTOM)/HEIGHT
        area=(u>-.068)&(u<1.068)&(v>-.034)&(v<1.034)
        grid=(np.abs(np.mod(4*u+.5,1)-.5)<.055)|(np.abs(np.mod(8*v+.5,1)-.5)<.064)
        if start==INFRARED:
            heat=band(u-.48,.184)*band(v-.615,.103)+band(u-.48,.364)*band(v-.413,.149)
            heat+=.351*band(u-.942,.35)*band(v-.76,.156)
            heat+=.055*np.sin(19*v+3*u)+.054*np.cos(14*u+9*v)
            palette=[(.003,.007,.053),(.019,.074,.397),(.286,.007,.672),
                     (.978,.041,.013),(1,.51,.017),(1,.92,.51)]
            display=np.stack([np.interp(heat,[0,.15,.28,.46,.74,.98],c) for c in zip(*palette)],axis=2)
            reticle=((abs(u-.48)<.257)&(abs(v-.517)<.119)&
                     ((abs(u-.48)>.216)|(abs(v-.517)>.101)))
            display[reticle]=(.871,.897,.87)
            meter=(v>.083)&(v<.121)&(u>.131)&(u<.854)
            for i,c in enumerate(zip(*palette)):display[:,:,i][meter]=np.interp(u[meter],np.linspace(.13,.852,6),c)
        else:
            display=np.zeros((*x.shape,3))
            display[:]=(.008,.037,.048)
            display[grid]=(.016,.109,.133)
            sweep=np.sqrt(((u-.5)*.51)**2+(v-.536)**2)
            display[abs(sweep-.199)<.014]=(.055,.514,.571)
            display[(abs(u-.5)<.031)&(v>.345)&(v<.73)]=(.038,.254,.303)
            display[(abs(v-.536)<.013)&(u>.128)&(u<.861)]=(.038,.254,.303)
            display[sweep<.038]=(.999,.421,.041)
            display[(v>.088)&(v<.139)&(u>.197)&(u<.81)]=(.015,.307,.327)
        display[(v>.886)&(v<.924)&(u>.095)&(u<.422)]=(.958,.895,.81)
        display[(v>.894)&(v<.922)&(u>.782)&(u<.901)]=(.387,.923,.551)
        image[:TILE,:TILE,:3][area]=display[area]
    return image
