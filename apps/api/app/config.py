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
    admin_emails: str = "demo@shikshasetu.test"
    eval_results: str = "../../eval/results.json"
    sarvam_api_key: str = ""
    groq_api_key: str = ""
    anthropic_api_key: str = ""
    sarvam_model: str = "saarika:v2.5"
    groq_model: str = "llama-3.3-70b-versatile"
    anthropic_model: str = "claude-haiku-5-5"


settings = Settings()
DATA_DIR = Path(__file__).parent / "data"
