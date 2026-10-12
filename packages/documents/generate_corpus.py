"""Deterministic generated OCR corpus. No source documents or private data."""
import io
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

target = Path(sys.argv[1])
target.mkdir(parents=True, exist_ok=True)
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 38)
image = Image.new('RGB', (1200, 220), 'white')
draw = ImageDraw.Draw(image)
draw.text((30, 30), 'Scanned ordinance approved October 2026.', font=font, fill='black')
draw.text((30, 100), 'Public record reference SCAN-42.', font=font, fill='black')
image.save(target/'scan.png')
scan_pdf = canvas.Canvas(str(target/'scan.pdf'), pagesize=(612, 792))
scan_pdf.drawImage(ImageReader(image), 35, 580, width=540, height=99)
scan_pdf.showPage()
scan_pdf.save()
pdf = canvas.Canvas(str(target/'mixed.pdf'), pagesize=(612, 792))
pdf.setFont('Helvetica', 16)
pdf.drawString(50, 700, 'Embedded council record TEXT-17.')
pdf.showPage()
pdf.drawImage(ImageReader(image), 35, 580, width=540, height=99)
pdf.showPage()
pdf.setFont('Helvetica', 16)
pdf.drawString(50, 700, 'Mixed page heading MIXED-23.')
pdf.drawImage(ImageReader(image), 35, 500, width=540, height=99)
pdf.showPage()
pdf.showPage()  # Deliberately empty required page must remain in the ledger.
pdf.save()
