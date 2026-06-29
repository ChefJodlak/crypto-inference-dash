"""Privy access-token verification.

Privy issues ES256-signed JWTs (EC P-256). We verify the signature against the
app's public key and validate the standard claims; `sub` is the user's Privy DID.

The signing key comes from Privy's public JWKS endpoint
(`/api/v1/apps/{app_id}/jwks.json`) — keyed off the app id, no secret required.
A statically-pinned PEM (`PRIVY_VERIFICATION_KEY`) is honored if provided.
"""

from __future__ import annotations

from functools import lru_cache

import jwt
from jwt import PyJWKClient

PRIVY_ISSUER = "privy.io"
PRIVY_API = "https://auth.privy.io/api/v1"


class TokenError(Exception):
    """Raised when an access token fails verification."""


def _normalize_key(key: str) -> str:
    # Env vars can carry the PEM with literal "\n" sequences — restore real newlines.
    return key.replace("\\n", "\n").strip()


@lru_cache(maxsize=8)
def _jwks_client(app_id: str) -> PyJWKClient:
    # PyJWKClient caches fetched keys; reuse one client per app id.
    return PyJWKClient(f"{PRIVY_API}/apps/{app_id}/jwks.json", cache_keys=True)


def verify_privy_token(
    token: str, *, app_id: str, verification_key: str | None = None
) -> dict:
    """Return the validated claims, or raise TokenError."""
    try:
        if verification_key:
            key = _normalize_key(verification_key)
        else:
            key = _jwks_client(app_id).get_signing_key_from_jwt(token).key
    except Exception as exc:  # JWKS fetch / key resolution failure
        raise TokenError(f"could not resolve signing key: {exc}") from exc

    try:
        return jwt.decode(
            token,
            key,
            issuer=PRIVY_ISSUER,
            audience=app_id,
            algorithms=["ES256"],
        )
    except jwt.PyJWTError as exc:
        raise TokenError(str(exc)) from exc
