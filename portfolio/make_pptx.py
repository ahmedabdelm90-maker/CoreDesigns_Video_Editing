from pptx import Presentation
from pptx.util import Mm, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree
from PIL import Image
INK=RGBColor(0x16,0x18,0x1d);GOLD=RGBColor(0xc8,0x91,0x3a);SAND=RGBColor(0xf6,0xf1,0xe9)
MUT=RGBColor(0x6b,0x6f,0x78);WHITE=RGBColor(255,255,255);LG=RGBColor(0xcf,0xd2,0xd8);G2=RGBColor(0x9a,0xa0,0xab)
FONT='Cairo'
prs=Presentation();prs.slide_width=Mm(210);prs.slide_height=Mm(297)
blank=prs.slide_layouts[6]
def rect(s,x,y,w,h,fill,shape=MSO_SHAPE.RECTANGLE,line=None):
    r=s.shapes.add_shape(shape,Mm(x),Mm(y),Mm(w),Mm(h));r.fill.solid();r.fill.fore_color.rgb=fill
    if line: r.line.color.rgb=line;r.line.width=Mm(.8)
    else: r.line.fill.background()
    r.shadow.inherit=False;return r
def text(s,x,y,w,h,t,size=12,color=INK,bold=False,align='r',ltr=False,anchor=MSO_ANCHOR.TOP,ls=None):
    tb=s.shapes.add_textbox(Mm(x),Mm(y),Mm(w),Mm(h));tf=tb.text_frame;tf.word_wrap=True
    tf.margin_left=tf.margin_right=tf.margin_top=tf.margin_bottom=0;tf.vertical_anchor=anchor
    for i,line in enumerate(t.split('\n')):
        p=tf.paragraphs[0] if i==0 else tf.add_paragraph()
        pPr=p._p.get_or_add_pPr();pPr.set('rtl','0' if ltr else '1')
        p.alignment={'r':PP_ALIGN.RIGHT,'l':PP_ALIGN.LEFT,'c':PP_ALIGN.CENTER}[align]
        if ls: p.line_spacing=ls
        r=p.add_run();r.text=line;f=r.font;f.size=Pt(size);f.bold=bold;f.color.rgb=color;f.name=FONT
        rPr=r._r.get_or_add_rPr();rPr.set('lang','en-US' if ltr else 'ar-EG')
        cs=etree.SubElement(rPr,qn('a:cs'));cs.set('typeface',FONT)
    return tb
def pic(s,path,x,y,w,h,border=False):
    im=Image.open(path);iw,ih=im.size;ar=w/h;ia=iw/ih
    p=s.shapes.add_picture(path,Mm(x),Mm(y),Mm(w),Mm(h))
    if ia>ar: c=(1-ar/ia)/2;p.crop_left=c;p.crop_right=c
    else: c=(1-ia/ar)/2;p.crop_top=c;p.crop_bottom=c
    if border: p.line.color.rgb=GOLD;p.line.width=Mm(.8)
    return p
def page(dark=False):
    s=prs.slides.add_slide(blank);bg=s.background.fill;bg.solid();bg.fore_color.rgb=INK if dark else WHITE
    rect(s,200,0,10,297,GOLD);return s
def title(s,t):
    text(s,32,18,150,14,t,26,INK,True);rect(s,158,34,24,1.6,GOLD)
def foot(s,n):
    text(s,142,287,40,5,'محمد رضا سعد',9,MUT);text(s,18,287,10,5,str(n),9,MUT,align='l')
def card(s,x,y,w,h,head,body=None,sub=None):
    rect(s,x,y,w,h,SAND);rect(s,x,y,w,1.2,GOLD)
    text(s,x+5,y+5,w-10,9,head,11.5,INK,True)
    yy=y+14
    if sub: text(s,x+5,yy,w-10,5,sub,9,MUT,ltr=True,align='r');yy+=6
    if body: text(s,x+5,yy,w-10,h-(yy-y)-4,body,10,MUT,ls=1.35)
I='img/'
# 1 cover
s=page(True)
text(s,32,58,150,8,'بورتفوليو أعمال',15,GOLD,True)
text(s,32,68,150,22,'محمد رضا سعد',44,WHITE,True)
text(s,32,92,150,8,'Mohamed Reda Saad',14,G2,ltr=True)
text(s,32,104,150,14,'مقاول دهانات ديكورية متخصص',26,GOLD,True)
text(s,32,118,150,7,'Specialized Decorative Painting Contractor',12,G2,ltr=True)
text(s,57,132,125,16,'تشطيبات كلاسيكية وأنتيك وذهب وفضة ورسم فني، للفيلات والمشاريع الراقية.',12.5,LG,ls=1.4)
pic(s,I+'w4.jpg',18,185,164,90,True)
# 2 about
s=page();title(s,'نبذة عني')
text(s,30,42,152,40,'أنا محمد رضا سعد، من دمياط، وبشتغل في الدهانات الديكورية الفاخرة بخبرة أكتر من 7 سنين. تخصصي إني أحوّل الحيطان والأسقف والأبواب لقطع فنية، بتشطيبات كلاسيكية أوروبية، وأنتيك إيطالي وفرنسي، وورق الذهب والفضة، والرسم اليدوي وتأثيرات الرخام.',12.5,INK,ls=1.45)
text(s,30,84,152,36,'شغلي موجّه لأصحاب الفيلات ورجال الأعمال اللي عايزين مكان يبان فيه الذوق والفخامة، ولشركات التشطيبات والمقاولات اللي محتاجة مقاول متخصص تثق فيه في الجزء الصعب من المشروع. متاح للشغل في كل محافظات مصر وفي دول الخليج.',12.5,INK,ls=1.45)
for i,(a,b) in enumerate([('+7','سنين خبرة'),('4','تخصصات فنية'),('مصر والخليج','نطاق الشغل')]):
    x=182-(i+1)*49-i*3.5+0;x=182-49-i*(49+3.5)
    rect(s,x,128,49,28,SAND);rect(s,x,128,49,1.2,GOLD)
    text(s,x+3,132,43,12,a,26 if i<2 else 16,GOLD,True,'c',anchor=MSO_ANCHOR.MIDDLE);text(s,x+3,146,43,6,b,10,MUT,align='c')
text(s,32,170,150,10,'ليه تختارني؟',20,INK,True);rect(s,158,181,24,1.6,GOLD)
for i,t in enumerate(['تخصص دقيق في الدهانات الديكورية، مش شغل عام','أنفّذ التصميم زي ما اتفقنا بالظبط، بخامات أصلية','تعاون سهل مع المهندس المعماري وشركة التشطيب','التزام بالمواعيد ونضافة في الموقع']):
    y=190+i*17;rect(s,171,y,11,11,GOLD,MSO_SHAPE.OVAL);text(s,40,y,127,11,t,14,INK,anchor=MSO_ANCHOR.MIDDLE)
foot(s,2)
# 3 services
s=page();title(s,'خدماتي')
text(s,32,42,150,8,'أربع تخصصات في التشطيبات الفاخرة، ينفع تطلبهم مع بعض أو كل واحد لوحده.',11,MUT)
sv=[('تشطيبات كلاسيكية أوروبية','Classical Finishes','تشطيبات راقية بطابع القصور الأوروبية للحيطان والأسقف والكرانيش والبانوهات، بألوان وتفاصيل هادية وفخمة.'),
('تشطيبات أنتيك إيطالي وفرنسي','Antique Finishes','تأثيرات Patina وتقادم الألوان اللي بتدّي إحساس القطعة التاريخية، للأثاث والأبواب والحوائط.'),
('ورق ذهب وفضة ولمسات معدنية','Gold & Silver Finishes','تذهيب وتفضيض بورق الذهب والفضة ولمسات معدنية فخمة، تبرز التفاصيل المعمارية وتدّي المكان لمعة مميزة.'),
('رسم فني وتأثيرات الرخام','Artistic Painting','تقليد عروق الرخام ورسم يدوي وجداريات حسب ذوقك، بشكل طبيعي يصعب تفرّقه عن الأصلي.')]
for i,(a,b,c) in enumerate(sv):
    x=182-77-(i%2)*(77+6);y=58+(i//2)*62;card(s,x,y,77,56,a,c,b)
text(s,32,190,150,10,'بشتغل مع مين؟',20,INK,True);rect(s,158,201,24,1.6,GOLD)
for i,t in enumerate(['أصحاب الفيلات','رجال الأعمال','شركات التشطيب والمقاولات']):
    x=182-49-i*52.5;rect(s,x,212,49,22,SAND);rect(s,x,212,49,1.2,GOLD);text(s,x+3,212,43,22,t,12,INK,True,'c',anchor=MSO_ANCHOR.MIDDLE)
foot(s,3)
# 4 classic
def head(s,sty,sub,cap):
    title(s,'نماذج من أعمالي')
    tb=text(s,32,40,150,8,sty,15,GOLD,True)
    if sub: text(s,32,48,150,6,sub,10.5,MUT)
    if cap: text(s,32,48 if not sub else 54,150,6,cap,10.5,MUT)
def head2(s,sty,cap):
    title(s,'نماذج من أعمالي');text(s,32,40,150,8,sty,15,GOLD,True);text(s,32,49,150,6,cap,10.5,MUT)
s=page();head2(s,'نمط كلاسيك','ميداليات سقف بتفاصيل بارزة، وكرانيش وبانوهات حوائط بلمسات ذهبية.')
pic(s,I+'w2.jpg',18,60,164,76);pic(s,I+'w1.jpg',18,141,79.5,112);pic(s,I+'w3.jpg',102.5,141,79.5,112);foot(s,4)
# 5 antique 1
s=page();head2(s,'نمط أنتيك · واجهة محل','واجهة بزخارف بارزة وتأثير أنتيك بدرجات الأزرق الباهت والفضي، مع حديد مذهّب.')
pic(s,I+'a1.jpg',18,60,164,80);pic(s,I+'a2.jpg',18,145,79.5,58);pic(s,I+'a3.jpg',102.5,145,79.5,58);pic(s,I+'a6.jpg',18,208,164,58);foot(s,5)
# 6 antique 2
s=page();head2(s,'نمط أنتيك · تفاصيل وتأثيرات','تذهيب يدوي، وتأثيرات ألوان متدرجة وباتينا، وبانوهات وبراويز بدرجات الوردي والذهبي.')
pic(s,I+'a9.jpg',18,60,164,62)
for i,n in enumerate([4,7,10]): pic(s,I+f'a{n}.jpg',18+i*(52.7+3.3),127,52.7,86)
pic(s,I+'a8.jpg',18,218,79.5,50);pic(s,I+'a5.jpg',102.5,218,79.5,50);foot(s,6)
# 7 before
s=page();head2(s,'قبل التنفيذ · مرحلة الجبس والزخارف','الأعمال الجبسية والزخارف والكرانيش جاهزة قبل مرحلة الدهانات والتشطيب النهائي.')
pic(s,I+'b1.jpg',18,60,79.5,55);pic(s,I+'b4.jpg',102.5,60,79.5,55)
for i,n in enumerate([2,3,5]): pic(s,I+f'b{n}.jpg',18+i*(52.7+3.3),120,52.7,80)
for i,n in enumerate([6,7,8]): pic(s,I+f'b{n}.jpg',18+i*(52.7+3.3),205,52.7,50)
foot(s,7)
# after
CAP='تذهيب بورق الذهب، ورسم يدوي، وزخارف وبراويز بدرجات الأخضر والوردي، بعد اكتمال الشغل.'
s=page();head2(s,'بعد التنفيذ · ذهب وتشطيبات فاخرة',CAP)
pic(s,I+'c4.jpg',18,60,164,70)
for i,n in enumerate([2,5,14]): pic(s,I+f'c{n}.jpg',18+i*(52.7+3.3),135,52.7,85)
for i,n in enumerate([1,3,6]): pic(s,I+f'c{n}.jpg',18+i*(52.7+3.3),225,52.7,40)
foot(s,8)
s=page();head2(s,'بعد التنفيذ · أسقف وميداليات مذهّبة',CAP)
pic(s,I+'c8.jpg',18,60,164,56)
for i,n in enumerate([7,9,10,11,12,13]): pic(s,I+f'c{n}.jpg',18+(i%2)*84.5,121+(i//2)*49,79.5,44)
foot(s,9)
# 8 contact
s=page(True)
text(s,32,48,150,30,'عندك مشروع محتاج لمسة فخمة؟',32,WHITE,True)
text(s,32,78,150,16,'كلمني دلوقتي',32,GOLD,True)
rows=[('واتساب: 01550747494'),('واتساب: 01552924441'),('الإيميل: Maxtito137@gmail.com'),('دمياط، مصر، ومتاح للشغل في مصر والخليج')]
for i,t in enumerate(rows):
    y=118+i*18;rect(s,171,y,11,11,GOLD,MSO_SHAPE.OVAL);text(s,40,y,127,11,t,15,WHITE,anchor=MSO_ANCHOR.MIDDLE)
prs.save('portfolio.pptx')
