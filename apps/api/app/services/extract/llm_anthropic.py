import httpx

from app.services.provider_http import provider_json, require_key


class AnthropicJSON:
    def __init__(self, key: str, model: str):
        self.key = require_key(key, "ANTHROPIC_API_KEY")
        self.model = model

    def generate(self, instruction: str, content: str, schema: dict) -> str:
        result = provider_json(
            httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": self.key, "anthropic-version": "2023-06-01"},
                timeout=20,
                json={
                    "model": self.model,
                    "max_tokens": 4096,
                    "system": instruction,
                    "messages": [{"role": "user", "content": content}],
                    "output_config": {"format": {"type": "json_schema", "schema": schema}},
                },
            )
        )
        return "".join(block["text"] for block in result["content"] if block["type"] == "text")
