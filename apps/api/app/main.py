from fastapi import FastAPI

from app.config import settings

app = FastAPI(title="Shiksha Setu")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "asr": settings.asr,
        "llm": settings.llm,
        "backtranslation": settings.backtranslation,
    }
