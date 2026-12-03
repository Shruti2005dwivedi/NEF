from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, cards, handovers, teachers

app = FastAPI(title="Shiksha Setu")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.web_origin],
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type", "X-Child-Code"],
)
app.include_router(teachers.router)
app.include_router(handovers.router)
app.include_router(cards.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "asr": settings.asr,
        "llm": settings.llm,
        "backtranslation": settings.backtranslation,
    }
