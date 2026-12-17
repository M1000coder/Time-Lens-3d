from PIL import Image, ImageDraw, ImageFont
import math, os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A=os.path.join(ROOT,'assets'); os.makedirs(A,exist_ok=True)
def font(s,bold=False):
 p='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
 return ImageFont.truetype(p,s)
def scene(w,h,year=1950,style='sepia'):
 im=Image.new('RGB',(w,h),(7,17,31)); d=ImageDraw.Draw(im,'RGBA')
 for y in range(h):
  t=y/h; d.line([(0,y),(w,y)],fill=(int(7+20*t),int(17+35*t),int(31+55*t)))
 # river / roads
 d.polygon([(0,h*.72),(w*.35,h*.58),(w*.62,h*.78),(w,h*.62),(w,h),(0,h)],fill=(14,116,144,180))
 for i in range(7): d.line([(i*w/6,h),(w*.5,h*.48)],fill=(248,250,252,130),width=max(2,w//400))
 # extruded buildings
 cols=[(231,201,169),(203,213,225),(125,211,252),(245,158,11)]
 for i in range(34):
  x=(i*173)%w; base=h*.82-((i*97)%int(h*.18)); bw=w*.045+((i*31)%50); bh=h*.12+((i*53)%int(h*.34)); c=cols[i%4]
  d.polygon([(x,base-bh),(x+bw*.35,base-bh-h*.035),(x+bw*1.35,base-bh-h*.035),(x+bw,base-bh)],fill=tuple(min(255,v+35) for v in c)+(255,))
  d.rectangle([x,base-bh,x+bw,base],fill=c+(235,)); d.polygon([(x+bw,base-bh),(x+bw*1.35,base-bh-h*.035),(x+bw*1.35,base-h*.035),(x+bw,base)],fill=tuple(max(0,v-45) for v in c)+(235,))
  for wy in range(int(base-bh+14),int(base-12),24):
   for wx in range(int(x+8),int(x+bw-8),18): d.rectangle([wx,wy,wx+7,wy+10],fill=(255,240,180,190))
 if style=='sepia':
  overlay=Image.new('RGB',(w,h),(180,130,70)); im=Image.blend(im,overlay,.22); d=ImageDraw.Draw(im,'RGBA')
 # camera frame + HUD
 m=int(w*.035); d.rounded_rectangle([m,m,w-m,h-m],radius=36,outline=(255,255,255,210),width=max(3,w//350))
 for x,y,sx,sy in [(m,m,1,1),(w-m,m,-1,1),(m,h-m,1,-1),(w-m,h-m,-1,-1)]:
  d.line([(x,y),(x+sx*w*.07,y)],fill=(56,189,248),width=max(5,w//220)); d.line([(x,y),(x,y+sy*h*.1)],fill=(56,189,248),width=max(5,w//220))
 d.rounded_rectangle([m+24,m+22,m+w*.48,m+h*.19],radius=24,fill=(7,17,31,190))
 d.text((m+48,m+38),'TIME LENS 3D',font=font(max(28,w//28),True),fill='white')
 d.text((m+48,m+38+max(38,w//22)),'Not a game. A historical camera.',font=font(max(20,w//48)),fill=(186,230,253))
 d.rounded_rectangle([w*.16,h*.78,w*.84,h*.955],radius=32,fill=(2,10,24,225))
 d.text((w*.5,h*.805),str(year),font=font(max(38,w//20),True),fill='white',anchor='ma')
 d.line([(w*.22,h*.925),(w*.78,h*.925)],fill=(100,116,139),width=12); d.ellipse([w*.475,h*.902,w*.525,h*.95],fill=(255,255,255),outline=(2,132,199),width=8); d.text((w*.5,h*.932),'1900   1950   1980   2010   TODAY',font=font(max(15,w//62),True),fill=(186,230,253),anchor='ma')
 return im
scene(1600,900,1950).save(os.path.join(A,'hero.png'))
scene(1280,640,1900).save(os.path.join(A,'social-preview.png'))
frames=[scene(800,450,y,s) for y,s in [(1750,'sepia'),(1850,'sepia'),(1950,'sepia'),(2026,'real')]]
frames[0].save(os.path.join(A,'demo.gif'),save_all=True,append_images=frames[1:],duration=700,loop=0)
print('visuals ok')
