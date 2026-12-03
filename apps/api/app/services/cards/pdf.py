import base64
from html import escape
from io import BytesIO
from pathlib import Path

PROBE_TITLES = {
    "en": "Suggested first activity",
    "hi": "पहली सुझाई गई गतिविधि",
    "mr": "सुचवलेली पहिली कृती",
}
ICONS = {"independent": "✓", "with_help": "◐", "not_assessed": "○"}


def content_rows(card):
    yield "title", card["first_name"]
    date = card["date"][:10] if card["date"] else ""
    yield "meta", " · ".join(filter(None, (card["from_centre"], date)))
    for group in card["groups"]:
        if not group["skills"]:
            continue
        yield group["status"], " / ".join(group["label"].values())
        for skill in group["skills"]:
            yield "skill", " / ".join(skill["label"].values())
    if card["probes"]:
        yield "heading", " / ".join(PROBE_TITLES[language] for language in card["languages"])
        for probe in card["probes"]:
            yield "activity", " / ".join(probe["activity"].values())
    for language in card["languages"]:
        yield "footer", card["footer"][language]


def render_pdf(card, qr: str | None = None) -> bytes:
    content = list(content_rows(card))
    try:
        from weasyprint import HTML

        body = "".join(
            f'<p class="{role}">{escape(ICONS.get(role, ""))} {escape(line)}</p>'
            for role, line in content
        )
        if qr:
            body += f'<img width="96" alt="Scan to open or hear this card" src="data:image/png;base64,{qr}">'
        css = """
          @page{size:A5;margin:12mm}
          body{font:13pt Noto Sans Devanagari,Noto Sans,sans-serif;color:#161616}
          p{margin:.38em 0;orphans:2;widows:2}
          .title{font-size:25pt;font-weight:700}
          .meta,.footer{font-size:10pt}
          .independent,.with_help,.not_assessed,.heading{
            font-weight:700;border-bottom:1px solid #999;padding-bottom:2pt;break-after:avoid
          }
          .skill,.activity{padding-inline-start:9pt}
        """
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
        style = ParagraphStyle(
            "item", fontName=font, fontSize=12, leading=16, spaceAfter=6, shaping=True
        )
        title = ParagraphStyle("title", parent=style, fontSize=23, leading=27, spaceAfter=12)
        heading = ParagraphStyle("heading", parent=style, spaceBefore=8, keepWithNext=True)
        flow = []
        for role, line in content:
            if role in ICONS:
                ascii_icon = {"independent": "[+]", "with_help": "[~]", "not_assessed": "[ ]"}[role]
                line = f"{ascii_icon}  {line}"
            selected = (
                title if role == "title" else heading if role in (*ICONS, "heading") else style
            )
            flow.append(Paragraph(escape(line), selected))
        if qr:
            flow.append(Image(BytesIO(base64.b64decode(qr)), width=85, height=85))
        SimpleDocTemplate(
            buffer, pagesize=A5, leftMargin=30, rightMargin=30, topMargin=32, bottomMargin=32
        ).build(flow)
        return buffer.getvalue()
