"""Fotografie dei sei clienti. Coordinate sul viso per le fasce UV del cast."""
import bpy
import numpy as np

# Altezza sul mento in mm, riga nella foto, ascissa di centro, bordi e
# pendenza della linea. Le fasce seguono le labbra, il naso e le palpebre.
FACES=[
('110b145d', (952,1036),[
 (0,944,487,402,569,-.054),(12,879,488,333,630,-.069),
 (26,816,485,275,670,-.075),(43,742,481,233,699,-.059),
 (54,681,473,217,708,-.091),(62,627,469,209,713,-.12),
 (72,589,469,201,716,-.124),(88,529,464,195,711,-.129),
 (106,456,452,187,702,-.123),(122,386,446,177,701,-.144),
 (140,309,441,178,689,-.15),(162,219,430,185,656,-.138),(179,146,416,202,621,-.119)]),
('1cc43442',(120,247),[
 (0,201,58,44,74,.006),(15,188,58,24,94,.01),
 (43,164,59,13,103,.025),(62,149,60,8,109,.04),(71,141,60,5,111,.04),
 (86,126,60,5,112,.04),(106,108,60,6,112,.043),(122,94,61,12,110,.057),
 (140,78,61,13,109,.02),(163,55,60,10,109,0),(180,42,60,15,99,0)]),
('2eb03c44',(979,1083),[
 (0,691,474,429,534,-.013),(14,642,475,352,581,-.02),
 (26,600,475,319,637,-.022),(39,549,476,296,653,-.018),
 (45,519,479,294,660,-.016),(54,484,479,294,671,-.009),
 (62,454,475,297,671,.008),(71,430,475,300,669,.008),
 (86,394,474,307,664,.006),(96,355,474,307,664,.006),(106,336,475,307,659,.003),
 (115,318,475,318,658,.003),(123,281,479,335,652,-.003),(143,221,485,349,643,.01),
 (161,155,494,376,621,.048),(181,100,499,424,592,.028)]),
('3172168d',(925,958),[
 (0,839,485,422,542,.068),(12,789,484,343,589,.074),
 (26,723,494,289,629,.069),(43,653,497,254,654,.058),
 (54,606,505,238,663,.088),(62,551,519,228,675,.109),
 (72,519,523,224,683,.144),(84,487,526,225,691,.149),
 (106,427,512,231,699,.183),(123,353,519,243,690,.19),
 (143,290,503,268,675,.174),(161,222,482,298,639,.165),
 (181,159,459,340,603,.13)]),
('b0e6b23f',(445,678),[
 (0,613,193,156,244,-.06),(13,582,191,134,286,-.05),
 (28,539,188,108,326,-.066),(43,486,184,96,358,-.079),
 (54,461,183,80,367,-.052),(62,434,183,68,370,-.052),
 (71,413,183,59,373,-.046),(89,367,186,45,375,-.04),
 (106,317,187,36,373,-.035),(122,279,185,26,372,-.052),
 (143,212,182,23,363,-.068),(162,163,182,32,356,-.065),
 (181,108,181,54,352,-.05)]),
('b1f0015c',(298,268),[
 (0,235,118,98,133,-.277),(13,221,111,85,157,-.341),
 (26,207,106,72,168,-.37),(43,192,103,63,176,-.39),
 (53,181,98,58,178,-.407),(62,174,94,52,178,-.429),
 (73,162,90,47,176,-.451),(86,147,85,41,173,-.476),
 (106,126,81,35,162,-.503),(122,112,78,31,148,-.525),
 (142,95,73,28,139,-.532),(164,78,69,27,118,-.537),
 (179,64,68,36,103,-.535)])]

def smooth(u):
    v=u.clip(0,1)
    return v*v*(3-2*v)

def atlas(index,reference,blend,skin):
    tag,size,rows=FACES[index]
    name='Ritratto_cliente'+str(index)
    photos=sorted(reference.glob('*-'+tag+'-*.png')) if reference else []
    if not photos:
        with bpy.data.libraries.load(str(blend)) as (_,dst):
            dst.images=[name]
        return bpy.data.images[name]
    source=bpy.data.images.load(str(photos[0]))
    w,h=source.size
    assert (w,h)==size
    a=np.empty(w*h*4,dtype=np.float32)
    source.pixels.foreach_get(a)
    a=a.reshape(h,w,4)[::-1,:,:3]
    bpy.data.images.remove(source)
    width=[256,160,256,256,224,192][index]
    height=round(width*1.6)
    y,x=np.mgrid[.5:height,.5:width]
    u,v=(x/width-.5)/.46,(y/height-.235)*175/.73
    keys=np.array(rows).T
    py,c,l,r,roll=[np.interp(v,keys[0],k) for k in keys[1:]]
    # Correzione dello scorcio laterale. Le metà sinistra e destra hanno
    # lunghezze differenti nelle due fotografie di tre quarti.
    axis=np.clip(u,-1,1)
    shift=np.where(axis<0,[.01,0,.272,-.158,.006,.132][index],[.067,0,.277,.281,-.042,-.363][index])
    axis=axis*(1+shift*(1-np.abs(axis)))
    px=np.where(axis<0,c+(c-l)*axis,c+(r-c)*axis)
    py=py+(px-c)*roll
    if index==4:
        # Il secondo viso sulla sinistra non viene mai campionato, nemmeno
        # dai texel che sfumano nella parte nascosta della guancia.
        limit=np.interp(py,[0,318,370,411,442,470,493,524,557,600,678],
                          [26,35,49,65,78,88,100,110,125,149,184])
        px=np.maximum(px,limit+2)
    xx=px.clip(0,w-2).astype(int);yy=py.clip(0,h-2).astype(int)
    fx=(px-xx)[:,:,None].clip(0,1);fy=(py-yy)[:,:,None].clip(0,1)
    col=((1-fx)*a[yy,xx]+fx*a[yy,xx+1])*(1-fy)+((1-fx)*a[yy+1,xx]+fx*a[yy+1,xx+1])*fy
    # Raccordo alle orecchie e alla pelle del collo conservando i dettagli
    # del viso. La foto di Salvo ha la luce del sole sul lato destro.
    base=np.array(skin)
    cheeks=(v>68)&(v<93)&(abs(u)>.34)&(abs(u)<.694)
    med=np.median(col[cheeks],axis=0)
    gain=(base/np.maximum(med,.01)).clip(.69,1.59)
    col=col*(.18+.82*gain)
    if index in (0,3,5):
        sides=[np.median(col[cheeks&(s*u>0)],axis=0) for s in (-1,1)]
        balance=np.clip((sides[0]-sides[1])/np.maximum(.05,sides[0]+sides[1]),-.26,.26)
        col*=1+u[:,:,None]*balance*.77
    # La foto in controluce ha dominanti molto diverse fra occhi, sole
    # e sottogola. Allineiamo il colore alla pelle campionando ancora
    # tutta la luminosità e i dettagli della fotografia originale.
    rgb=np.array([.2126,.7152,.0722])
    tone=col@rgb
    level=base@rgb
    tone=np.clip(tone*(level/np.median(tone[cheeks])),0,1)[:,:,None]
    neutral=np.where(tone<level,base*tone/level,base+(1-base)*(tone-level)/(1-level))
    correction=[.87,.36,.25,.17,.51,.31][index]
    col=neutral*correction+col*(1-correction)
    if index==0:
        col=np.minimum(col,base+(1-base)*.46)
        col*=1-.14*np.maximum(u,0)[:,:,None]
        col*=1+.04*np.maximum(-u,0)[:,:,None]
    if index==1:
        col=np.minimum(col,base+(1-base)*.46)
    if index==2:col=(col-.67)*1.103+.614
    blur=sum(np.roll(col,(i,j),axis=(0,1)) for i in (-2,0,2) for j in (-2,0,2))/9
    col=np.clip(col+(col-blur)*[.43,.68,.57,.29,.49,.5][index],0,1)
    mask=smooth((1-abs(u))/.206)*smooth(v/10)*smooth((158-v)/13)
    if index==1:
        mask*=1-smooth((-u-.614)/.19)*smooth((v-98)/18)
    # Sfuma la barba corta fino al sottogola.
    if index in (0,3,5):
        beard=smooth((42-v)/29)*[.22,0,0,.29,0,.4][index]
        base=base*(1-beard[:,:,None])
    rgba=np.ones((height,width,4),dtype=np.float32)
    rgba[:,:,:3]=base*(1-mask[:,:,None])+col*mask[:,:,None]
    # Fasce separate per i capelli e per i dettagli in colore pieno.
    rng=np.random.default_rng(413+index)
    fibres=.948+.085*np.sin(x*.196)+.052*np.cos(x*1.42+.2*y)
    fibres*=rng.normal(1,.125,size=width)
    rgba[y/height<.17,:3]=fibres[y/height<.17,None]
    rgba[y/height<.046,:3]=1
    image=bpy.data.images.new(name,width,height,alpha=False)
    image.pixels.foreach_set(np.clip(rgba,0,1).reshape(-1))
    image.update()
    image.pack()
    return image
