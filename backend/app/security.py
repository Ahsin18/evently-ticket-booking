"""Password hashing (PBKDF2-SHA256) and HS256 JWT token utilities."""

import base64
import binascii
import hashlib
import hmac
import json
import os
import secrets
import time

_raw_secret = os.getenv("SECRET_KEY", "").strip()
if not _raw_secret:
    raise RuntimeError("SECRET_KEY environment variable must be set and non-empty.")
SECRET_KEY: str = _raw_secret
PBKDF2_ITERATIONS: int = 240_000
TOKEN_EXPIRE_SECONDS: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_HOURS", "8")) * 3600


def _b64encode(raw: bytes) -> str:
    """Encode bytes using unpadded URL-safe Base64."""
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    """Decode unpadded URL-safe Base64 text into raw bytes."""
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def hash_pw(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${_b64encode(salt)}${_b64encode(digest)}"


def check_pw(password: str, encoded: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        algorithm, salt, expected = encoded.split("$", 2)
        if algorithm != "pbkdf2_sha256":
            return False
        actual = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            _b64decode(salt),
            PBKDF2_ITERATIONS,
        )
        return hmac.compare_digest(actual, _b64decode(expected))
    except (ValueError, TypeError, binascii.Error):
        return False


def token_for(user_id: int, expires_in: int = TOKEN_EXPIRE_SECONDS) -> str:
    """Create a signed HS256 JWT bearer token for the given user ID."""
    now = int(time.time())
    header = _b64encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8")
    )
    payload = _b64encode(
        json.dumps(
            {"sub": str(user_id), "iat": now, "exp": now + expires_in},
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    signature = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64encode(signature)}"


def token_user(token: str) -> int | None:
    """Validate an HS256 JWT token and return the authenticated user ID, or None if invalid."""
    try:
        header_b64, payload_b64, signature_b64 = token.split(".")
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            SECRET_KEY.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()

        if not hmac.compare_digest(expected_sig, _b64decode(signature_b64)):
            return None

        header = json.loads(_b64decode(header_b64))
        if header.get("alg") != "HS256" or header.get("typ") != "JWT":
            return None

        data = json.loads(_b64decode(payload_b64))
        if int(data["exp"]) <= int(time.time()):
            return None

        return int(data["sub"])
    except (ValueError, TypeError, KeyError, json.JSONDecodeError, binascii.Error):
        return None