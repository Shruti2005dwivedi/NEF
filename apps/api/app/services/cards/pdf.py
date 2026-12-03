import base64
from html import escape
from io import BytesIO
from pathlib import Path


def lines(card):
    yield card["first_name"]
    yield card["from_centre"]
    for group in card["groups"]:
        if group["skills"]:
            yield " / ".join(group["label"].values())
            for skill in group["skills"]:
                yield " / ".join(skill["label"].values())
    for probe in card["probes"]:
        yield " / ".join(probe["activity"].values())
    for language in card["languages"]:
        yield card["footer"][language]


def render_pdf(card, qr: str | None = None) -> bytes:
    content = list(lines(card))
    try:
        from weasyprint import HTML

        body = "".join(f"<p>{escape(line)}</p>" for line in content)
        if qr:
            body += f'<img width="90" alt="QR" src="data:image/png;base64,{qr}">'
        css = "@page{size:A5;margin:12mm}body{font:13pt Noto Sans Devanagari,sans-serif}p:first-child{font-size:24pt;font-weight:700}"
        return HTML(string=f"<meta charset=utf-8><style>{css}</style>{body}").write_pdf()
    except (ImportError, OSError):
        from reportlab.lib.pagesizes import A5
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.platypus import Image, Paragraph, SimpleDocTemplate

        buffer = BytesIO()
        font = "Helvetica"
        for path in (
            Path("/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"),
            Path("C:/Windows/Fonts/Nirmala.ttf"),
        ):
            if path.is_file():
                font = "Handover"
                if font not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(font, str(path), shapable=True))
                break
        title = ParagraphStyle(
            "title", fontName=font, fontSize=23, leading=27, spaceAfter=12, shaping=True
        )
        item = ParagraphStyle(
            "item", fontName=font, fontSize=12, leading=16, spaceAfter=6, shaping=True
        )
        flow = [
            Paragraph(escape(line), title if i == 0 else item) for i, line in enumerate(content)
        ]
        if qr:
            flow.append(Image(BytesIO(base64.b64decode(qr)), width=80, height=80))
        SimpleDocTemplate(
            buffer, pagesize=A5, leftMargin=30, rightMargin=30, topMargin=32, bottomMargin=32
        ).build(flow)
        return buffer.getvalue()
