from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../../.env"), extra="ignore")

    database_url: str = "sqlite:///./storage/shiksha.db"
    asr: str = "mock"
    llm: str = "rule_based"
    backtranslation: str = "mock"
    web_origin: str = "http://localhost:3000"
    jwt_secret: str = ""


settings = Settings()
DATA_DIR = Path(__file__).parent / "data"
