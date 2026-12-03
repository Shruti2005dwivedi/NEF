import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.deps import get_db
from app.models import Teacher

SECRET = settings.jwt_secret or secrets.token_hex(32)
bearer = HTTPBearer(auto_error=False)


def password_hash(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return "$".join((salt, digest.hex()))


def verify_password(password: str, encoded: str) -> bool:
    salt, _, _ = encoded.partition("$")
    return hmac.compare_digest(password_hash(password, salt), encoded)


def signed_token(subject: int, purpose: str, lifetime: timedelta) -> str:
    now = datetime.now(UTC)
    return jwt.encode(
        {
            "sub": str(subject),
            "purpose": purpose,
            "iat": now,
            "exp": now + lifetime,
            "jti": secrets.token_urlsafe(12),
        },
        SECRET,
        algorithm="HS256",
    )


def token_subject(token: str, purpose: str) -> int:
    try:
        claims = jwt.decode(
            token, SECRET, algorithms=["HS256"], options={"require": ["exp", "sub"]}
        )
        if claims.get("purpose") != purpose:
            raise ValueError("Incorrect token purpose")
        return int(claims["sub"])
    except (jwt.InvalidTokenError, ValueError) as error:
        raise HTTPException(401, "This link or session has expired.") from error


def current_teacher(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Session, Depends(get_db)],
) -> Teacher:
    if credentials is None:
        raise HTTPException(
            401, "Teacher sign-in is required.", headers={"WWW-Authenticate": "Bearer"}
        )
    teacher = db.get(Teacher, token_subject(credentials.credentials, "teacher"))
    if teacher is None:
        raise HTTPException(401, "Teacher session expired.")
    return teacher


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
