import httpx


class ProviderError(RuntimeError):
    pass


def provider_json(response: httpx.Response):
    try:
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPStatusError, ValueError) as error:
        raise ProviderError(
            f"A provider response could not be used (HTTP {response.status_code})."
        ) from error


def require_key(key: str, name: str):
    if not key:
        raise ProviderError(f"Configure {name} before selecting this provider.")
    return key
