"""Owned synthetic physical pages; reuses documents/generate_corpus.py's
ReportLab/Pillow composition approach. No inference or external source data.
Run with existing document Python (reportlab/Pillow/pypdfium2), not a worker.
"""
import hashlib, json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
import pypdfium2 as pdfium

root=Path(__file__).parent
data=json.loads((root/'content.json').read_text())
assets=root/'assets'; assets.mkdir(exist_ok=True)
font=ImageFont.truetype(sys.argv[1] if len(sys.argv)>1 else 'C:/Windows/Fonts/arial.ttf',30)
pdf=canvas.Canvas(str(assets/'owned-hard-pages.pdf'),pagesize=(612,792),invariant=1)
pdf.setTitle('Owned synthetic hard pages v1 - not civic evidence')
regions=[]
def text(lines,x,y,size=13,step=28,channel='embedded',group='body'):
    pdf.setFont('Helvetica',size)
    for i,line in enumerate(lines):
        yy=y-i*step;pdf.drawString(x,yy,line)
        regions.append({'page':page,'id':f'{group}-{i}','channel':channel,'text':line,'bboxPdfTopLeft':[x,792-yy-size,x+pdf.stringWidth(line,'Helvetica',size),792-yy+4]})
def raster(lines,name,noisy=False):
    image=Image.new('RGB',(1200,300),'white');draw=ImageDraw.Draw(image)
    for i,line in enumerate(lines):draw.text((20,20+i*62),line,font=font,fill='black')
    if noisy:
        rng=random.Random(42)
        for _ in range(1500):
            x,y=rng.randrange(1200),rng.randrange(300);draw.point((x,y),fill=(180,180,180))
        image=image.filter(ImageFilter.GaussianBlur(.35))
    image.save(assets/name)
    return image
for p in data['pages']:
    page=p['page']
    if page==1:text(p['lines'],45,725)
    elif page==2:
        image=raster(p['lines'],'scan-source.png');pdf.drawImage(ImageReader(image),30,550,width=552,height=138)
        regions.append({'page':page,'id':'scan-block','channel':'image-requires-ocr','textLines':p['lines'],'bboxPdfTopLeft':[30,104,582,242]})
    elif page==3:
        text(p['embedded'],45,725);image=raster(p['image'],'mixed-source.png');pdf.drawImage(ImageReader(image),30,475,width=552,height=138)
        regions.append({'page':page,'id':'attachment-block','channel':'image-requires-ocr','textLines':p['image'],'bboxPdfTopLeft':[30,179,582,317]})
    elif page==4:
        image=raster(p['lines'],'rotation-source-upright.png',True).transpose(Image.Transpose.ROTATE_270);image.save(assets/'rotated-noisy-source.png');pdf.drawImage(ImageReader(image),230,110,width=138,height=552)
        regions.append({'page':page,'id':'rotated-block','channel':'image-requires-ocr','textLines':p['lines'],'bboxPdfTopLeft':[230,130,368,682],'rotationClockwiseDegrees':90})
    elif page==5:
        text([p['heading']],35,730,14,group='heading');text(p['left'],35,665,10,32,group='left');text(p['right'],320,665,10,32,group='right')
        pdf.setStrokeColorRGB(.7,.7,.7);pdf.line(305,490,305,690)
    else:
        text([p['heading']],35,730,14,group='heading');edges=[35,190,310,430,577];top=680;rh=38
        pdf.setStrokeColorRGB(0,0,0)
        for x in edges:pdf.line(x,top,x,top-rh*len(p['table']))
        for r in range(len(p['table'])+1):pdf.line(edges[0],top-r*rh,edges[-1],top-r*rh)
        for r,row in enumerate(p['table']):
            for col,value in enumerate(row):
                pdf.setFont('Helvetica',11);pdf.drawString(edges[col]+6,top-r*rh-24,value)
                regions.append({'page':page,'id':f'cell-{r}-{col}','channel':'embedded','text':value,'row':r,'column':col,'header':p['table'][0][col],'rowHeader':row[0],'bboxPdfTopLeft':[edges[col],792-top+r*rh,edges[col+1],792-top+(r+1)*rh]})
        for i,(label,value) in enumerate(p['form']):
            y=475-i*45;text([label],35,y,11,group=f'label-{i}');text([value],175,y,11,group=f'value-{i}')
    pdf.showPage()
pdf.save()
document=pdfium.PdfDocument(str(assets/'owned-hard-pages.pdf'))
for i in range(len(document)):
    page=document[i];bitmap=page.render(scale=2);bitmap.to_pil().save(assets/f'page-{i+1}.png');bitmap.close();page.close()
document.close()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest={'version':'owned-hard-pages-v1','synthetic':True,'notCivicTruth':True,'independentAdjudication':False,'independentHoldout':False,'ocrOrModelExecuted':False,'scoringPerformed':False,'authoringGroundTruth':'content.json recorded before generation; intended content plus inspected page geometry, not extraction results','pdf':'assets/owned-hard-pages.pdf','pageCount':6,'render':{'scale':2,'dpi':144,'dimensions':[1224,1584],'renderer':'pypdfium2'},'coordinates':'PDF points, top-left origin; multiply2 for retained PNG pixel coordinates','pages':data['pages'],'regions':regions,'hashes':{p.relative_to(root).as_posix():sha(p) for p in [root/'content.json',root/'generate.py',*sorted(assets.iterdir())]},'visualInspection':{'status':'PENDING','independentHumanAudit':False},'reuse':{'source':'packages/documents/generate_corpus.py','sha256':sha(root.parents[2]/'packages/documents/generate_corpus.py'),'scope':'ReportLab canvas, Pillow font/image and embedded-versus-raster composition pattern; no borrowed civic facts'}}
(root/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'pdf':str(assets/'owned-hard-pages.pdf'),'pages':6,'assetBytes':sum(p.stat().st_size for p in assets.iterdir())}))
