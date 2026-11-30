"""Explicitly invalid design PDFs. No store or report database is modified."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'web/media/demo-evidence'
OUT.mkdir(parents=True, exist_ok=True)
PRODUCTS = [('omega-3-fish-oil','Omega-3 Fish Oil'),('vitamin-d3-k2','Vitamin D3 + K2'),('creatine-chews','Creatine Chews'),('iron-bisglycinate','Iron Bisglycinate'),('l-theanine','L-Theanine'),('myo-d-chiro-inositol','Myo & D-Chiro Inositol'),('psyllium-husk','Psyllium Husk')]
INK=HexColor('#1c1b1a'); INDIGO=HexColor('#35306f'); MUTED=HexColor('#5b5d63')
def make(name,title,subject,rows,certificate=False):
    c=canvas.Canvas(str(OUT/name),pagesize=(595.28,841.89))
    c.setTitle(title+' - DEMO NOT VALID'); c.setAuthor('Body Cafe Co. - internal design preview')
    c.setFillColor(HexColor('#f7f4ee')); c.rect(0,0,596,842,fill=1,stroke=0)
    c.setFillColor(INDIGO); c.rect(0,746,596,96,fill=1,stroke=0)
    c.setFillColorRGB(1,1,1); c.setFont('Helvetica-Bold',13); c.drawString(48,805,'BODY CAFE CO. / DESIGN PREVIEW')
    c.setFont('Helvetica-Bold',23); c.drawString(48,770,'DEMO - NOT VALID')
    c.setFillColor(INK); c.setFont('Helvetica-Bold',24); c.drawString(48,699,title)
    c.setFont('Helvetica',18); c.drawString(48,665,subject)
    c.setFillColor(HexColor('#edeaf5')); c.roundRect(48,570,499,67,10,fill=1,stroke=0)
    c.setFillColor(INDIGO); c.setFont('Helvetica-Bold',11); c.drawString(64,614,'PLACEHOLDER ONLY - NO EVIDENCE OF TESTING OR CERTIFICATION')
    c.setFont('Helvetica',11); c.drawString(64,595,'Not issued by a laboratory, certification body or public authority.')
    y=531
    for label,value in rows:
        c.setStrokeColor(HexColor('#d9d6df')); c.line(48,y-11,547,y-11)
        c.setFillColor(MUTED); c.setFont('Helvetica',11); c.drawString(48,y,label)
        c.setFillColor(INK); c.setFont('Helvetica-Bold',11); c.drawString(261,y,value); y-=45
    c.setFillColor(INDIGO); c.setFont('Helvetica-Bold',13); c.drawString(48,y-20,'Before this can be published as evidence')
    msg=('Replace this layout with the original certificate from its issuing body. Check the name, scope, number and validity. ' if certificate else 'Replace this layout with the original signed laboratory report for the correct product and production batch. ')
    msg+='This preview contains no measured results, pass status, official seal or signature.'
    c.setFillColor(MUTED); c.setFont('Helvetica',12); yy=y-47
    for line in simpleSplit(msg,'Helvetica',12,490): c.drawString(48,yy,line); yy-=18
    c.saveState(); c.translate(300,355); c.rotate(34); c.setFillColor(HexColor('#dedbe6')); c.setFont('Helvetica-Bold',44); c.drawCentredString(0,0,'DEMO / NOT VALID'); c.restoreState()
    c.setStrokeColor(HexColor('#d9d6df')); c.line(48,88,547,88)
    c.setFillColor(MUTED); c.setFont('Helvetica',10); c.drawString(48,68,'Design review only | 30 November 2026 | No real batch data')
    c.drawRightString(547,48,'DEMO - NOT VALID / 1 of 1'); c.showPage(); c.save()
for i,(key,title) in enumerate(PRODUCTS,1):
    make(key+'-demo-report.pdf','Batch report layout',title,[('Preview reference',f'DESIGN-ONLY-{i:02d}'),('Production batch','Not provided'),('Laboratory / report number','Not issued'),('Measured test results','Not provided'),('Specification / conclusion','Not evaluated')])
for key,title in [('gmp','GMP certificate layout'),('fssai','FSSAI licence layout')]:
    make(key+'-demo-certificate.pdf',title,'Certificate placeholder',[('Issuing body','Not provided'),('Certificate / licence number','Not issued'),('Entity / scope','Not provided'),('Validity period','Not provided'),('Verification status','Not verified')],True)
print('Built seven demo reports and two invalid certificate layouts.')
# One review packet; the site also links each individual layout.
from pypdf import PdfWriter
writer=PdfWriter()
for key,_ in PRODUCTS: writer.append(str(OUT/(key+'-demo-report.pdf')))
for key in ['gmp','fssai']: writer.append(str(OUT/(key+'-demo-certificate.pdf')))
writer.add_metadata({'/Title':'Design preview packet - DEMO NOT VALID'})
with (OUT/'demo-document-packet.pdf').open('wb') as f: writer.write(f)
writer.close()
