"""Calibrazione delle cinque viste della piazza. Solo riferimenti geometrici.
Richiede NumPy e SciPy. I punti in pixel sono letture manuali, non un rilievo.
Le coordinate della scena sono in metri. Il terzo asse cresce verso via Roma.
"""
import numpy as np
from scipy.optimize import least_squares

def solve(size,points,init,limits):
    w,h=size
    def objective(a,verbose=False):
        x,y,z,yaw,pitch,vfov=a
        c,s=np.cos(yaw),np.sin(yaw)
        cp,sp=np.cos(pitch),np.sin(pitch)
        r=np.array([c,0,s])
        u=np.array([-s*sp,cp,c*sp])
        f=np.cross(u,r)
        pixels=h/(2*np.tan(np.deg2rad(vfov*.5)))
        result=[]
        for title,world,img,err in points:
            d=np.array(world)-np.array([x,y,z])
            projected=np.array([w/2,h/2])+pixels*np.array([r@d,-u@d])/(f@d)
            if verbose:print(title,tuple(map(int,np.rint(projected))),img)
            result.extend((projected-img)/np.array(err))
        return result
    pose=least_squares(objective,init,loss='soft_l1',bounds=limits).x
    print(np.round(pose,6))
    objective(pose,True)
    return pose

# Le due punte laterali corte sono visibili lungo l'asse della rosa.
# Le punte a 45 gradi sono più lunghe, come nel mosaico fotografato.
axis=[
 ('Centro rosa',(.522,.006,6.519),(522,601),5),
 ('Ovest',(-.016,.006,6.519),(257,600),24),
 ('Est',(1.060,.006,6.519),(852,596),28),
 ('Nord',(.522,.006,5.981),(518,530),15),
 ('Sud',(.522,.006,7.057),(522,748),18),
 ('Cerchio',(.522,.006,2.117),(535,380),(50,15)),
 ('Vasca',(.635,.05,-13.12),(525,340),19),
 ('Scultura',(.635,3.717,-17.07),(529,184),15),
 ('Attico',(.48,9.88,-36.519),(504,110),29),
 ('Mansarda',(6.965,9.88,-36.519),(639,110),29),
 ('Tetto giallo',(-3.39,7.33,-35.559),(396,160),21),
 ('Palma',(-7.176,.05,-23.766),(284,329),54)]
# Dettagli dei vertici della banchina e della trasformazione del fronte.
bus=[
 ('Centro fronte bus',(-3.96,1.33,-26.576),(785,269),15),
 ('Ruota anteriore',(-5.633,.04,-25.55),(750,326),22),
 ('Palma SO',(-7.176,0,-23.766),(683,326),23),
 ('Sedile', (3.548,.61,-22.638),(340,316),45),
 ('Cartello', (6.667,2.68,-21.219),(91,116),37),
 ('Cestino', (6.667,.824,-21.219),(97,322),22),
 ('Scultura',(.635,3.715,-17.07),(315,178),13),
 ('Piede vasca',(.635,0,-16.2),(278,320),25),
 ('Paletto',(5.396,.25,-24.978),(594,386),37),
 ('Muro',(-13.02,7.716,-14.21),(520,155),48)]
# Foto scattate dai due angoli opposti. Per i fabbricati più distanti
# mettiamo meno peso sulle altezze stimate che sulle coordinate in pianta.
front=[
 ('Sommità',(.635,3.718,-17.07),(1017,410),18),
 ('Bocca',(.635,.893,-16.425),(1056,611),20),
 ('Vasca SO',(-1.058,.362,-17.351),(811,672),35),
 ('Vasca davanti',(.635,.363,-13.115),(1228,698),45),
 ('Marmo SE',(-3.404,.06,-11.893),(933,847),32),
 ('Marmo NO',(-3.404,.06,-20.347),(592,700),25),
 ('Palma grande',(-7.176,.04,-23.766),(284,681),26),
 ('Palma piccola',(8.456,.04,-23.766),(1187,656),42),
 ('Panchina',(-6.388,.512,-7.819),(568,880),42),
 ('Panca fermata',(-2.358,.838,-22.635),(681,644),26),
 ('Attico',(.48,9.848,-36.519),(594,261),24),
 ('Mansarda',(6.965,9.848,-36.519),(812,290),28),
 ('Spigolo palazzo',(23.431,9.31,-40.205),(1214,328),42),
 ('Angolo',(23.431,9.31,-17.585),(1900,133),74),
]
back=[
 ('Sommità',(1.009,3.718,-17.07),(988,171),21),
 ('Bocca retro',(.635,2.597,-17.745),(1082,415),34),
 ('Portello',(.635,.826,-17.914),(1183,739),27),
 ('Spigolo cubo',(1.71,1.31,-16.424),(742,640),32),
 ('Spigolo retro',(1.71,1.31,-17.881),(1071,640),28),
 ('Base vasca',(2.327,.004,-17.342),(679,1009),34),
 ('Angolo vasca',(2.327,.36,-17.342),(679,888),32),
 ('Altro lato',(-.455,.08,-18.067),(1334,915),38),
 ('Spigolo davanti',(.635,.36,-13.113),(205,796),53),
 ('Cipressi',(-12.172,.07,4.841),(760,694),70),
 ('Prima finestra',(-13.02,5.642,-12.652),(1472,337),65),
 ('Palazzo grigio',(-3.4,7.19,25.126),(309,351),112)
]
# Vista di tre quarti dalla banchina verso il Municipio. La posizione della
# torre e l'arretramento della casa di via Roma si ricavano dai corpi CTN.
clock=[
 ('Sommità',(.32,3.717,-17.09),(232,91),16),
 ('Portello',(.635,.824,-17.911),(24,511),(65,25)),
 ('Lastra retro',(-.443,1.31,-17.884),(89,441),16),
 ('Lastra fronte',(-.443,1.31,-16.438),(325,415),14),
 ('Gradino',(-1.063,.366,-17.344),(270,605),41),
 ('Piede gradino',(-1.063,.004,-17.344),(268,681),38),
 ('Estremità vasca',(-.43,.366,-13.46),(703,562),42),
 ('Bordo vasca',(-.27,.571,-13.73),(687,516),30),
 ('Orologio',(25.265,14.093,61.467),(884,273),21),
 ('Divieto',(21.38,2.458,15.815),(639,418),22),
 ('Porta arco',(23.45,3.70,21.766),(702,412),49),
 ('Spigolo palazzo',(23.37,10.265,6.55),(366,188),46),
 ('Finestra alta',(23.45,7.276,26.143),(763,350),38)
]
if __name__=='__main__':
    solve((1024,896),axis,[.52,.47,8.2,0,-.139,50],([0,.15,7.5,-.05,-.36,26],[1,.85,9.5,.05,.024,77]))
    solve((960,640),bus,[10.76,1.53,-27.65,-2.115,.009,47.43],([7,.8,-31,-2.6,-.26,32],[17,2.4,-25,-1.6,.24,72]))
    solve((1920,1080),front,[-7.037,1.2467,-4.166,.510125,.04761,46.057],
          ([-10,.85,-5.60,.14,-.138,21],[-4,2.12,-.38,.73,.331,72]))
    solve((1920,1080),back,[5.097,1.411,-20.214,-2.262,.093,48.416],
          ([2.5,1.03,-23,-2.65,-.13,32],[8.,2.55,-18.85,-1.89,.34,75]))
    solve((1024,739),clock,[-3.4,1.66,-19.58,2.32,.081,47],
          ([-13,.55,-26,1.8,-.25,18],[-.81,2.84,-18.05,3.12,.34,90]))
