import base64
from io import BytesIO

import qrcode


def qr_png(url: str) -> str:
    buffer = BytesIO()
    qrcode.make(url).save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("ascii")
