"""Minuteria comune agli strumenti di bordo, al palco e al carrello."""


def screw(x,y,z,r=.005,c=zinc):
    disk(x,y,z,r,c,6)
    line((x-r*.48,y-r*.38),(x+r*.48,y+r*.38),z+.0008,r*.32,slate)


def dial(x,y,z,r,c=ink,cap=steel,angle=.34,marks=False):
    with frame(x,y,z):
        disk(0,0,.001,r*1.14,black,10)
        rod(0,0,.002,r,r*.75,c,r*.9,n=9,ends='tip',smooth=False)
        tip=r*.75+.003
        disk(0,0,tip,r*.703,cap,9)
        line((0,0),(sin(angle)*r*.78,cos(angle)*r*.78),tip+.001,r*.18,paper)
        if marks:
            for j in range(9):
                t=-2.3+j*4.6/8
                line((sin(t)*r*1.2,cos(t)*r*1.2),(sin(t)*r*1.39,cos(t)*r*1.39),.001,r*.085,zinc)


def shipping(x,y,z,s,c):
    for side in S:
        px=x+side*s*.21
        plate([(px+s*u,y+s*v) for u,v in [(-.185,.14),(0,.44),(.185,.14),
               (.065,.14),(.065,-.25),(-.065,-.25),(-.065,.14)]],z,c)
    panel(x,y-.366*s,z,.827*s,.09*s,c)


def grain(x,y,z,length,c):
    plate([(x-length*.5,y),(x-.08*length,y+.002),(x+.28*length,y+.001),
           (x+.5*length,y-.0017),(x+.07*length,y-.003)],z,c)


def corner_grip(x,y,z,w,h,body,trim):
    """Maniglia a filo nel fianco di una cassa da tournée."""
    panel(x,y,z,w,h,body,.012)
    panel(x,y,z+.0015,w-.02,h-.02,ink,.006)
    box(x,y+.008,z+.007,w-.043,.017,.016,trim)


def transit_case(w,h,d,c,trim,tag=False):
    # Le casse portastrumenti sono sfalsate tra loro e hanno maniglie sui lati.
    shell(0,h/2,0,w,h,d,c,.022,.012)
    for y in (.017,h-.05):
        slab(0,y,0,w+.006,.025,d+.006,trim,.019)
    for s in S:
        with frame(ry=s*pi/2):
            for k in range(3):
                panel(0,.071+k*.036,w/2+.001,d-.09,.016,tint(c,.73),.004)
            corner_grip(0,h*.53,w/2+.003,.19,.085,trim,steel)
        with frame(ry=0 if s==1 else pi):
            z=d/2+.004
            for side in S:
                x=side*(w*.5-.071)
                box(x,h*.5,z,.042,h-.008,.012,trim)
                panel(x,h*.565,z+.007,.026,.10,tint(trim,.68),.004)
                for yy in (.046,h-.047):
                    disk(x,yy,z+.008,.0055,zinc,6)
                box(x,h-.053,z+.008,.059,.067,.012,steel)
                panel(x,h-.05,z+.016,.041,.045,slate)
                panel(x,h-.061,z+.017,.035,.012,gold)
            if tag:
                panel(-w*.143,.12,z,.159,.079,ivory,.006)
                lettering('RX',-w*.187,.123,z+.001,.036,ink)
                for i in range(6):
                    panel(-w*.123+i*.009,.123,z+.001,.003+(i%2)*.003,.045,navy)
                shipping(.14,.125,z,.092,tint(mist,.97))
            else:
                corner_grip(0,.12,z,.211,.085,steel,zinc)
            chip(.225,.041,z,.042,tint(trim,1.22),-.23)
            chip(-.124,h-.028,z,.061,tint(mist,.85),.04)
