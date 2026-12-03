import httpx

from app.services.provider_http import provider_json, require_key


class GroqJSON:
    def __init__(self, key: str, model: str):
        self.key = require_key(key, "GROQ_API_KEY")
        self.model = model

    def generate(self, instruction: str, content: str, schema: dict) -> str:
        result = provider_json(
            httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.key}"},
                timeout=20,
                json={
                    "model": self.model,
                    "temperature": 0,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": instruction + " Return only a JSON object."},
                        {"role": "user", "content": content},
                    ],
                },
            )
        )
        return result["choices"][0]["message"]["content"] or ""
