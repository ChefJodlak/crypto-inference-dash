"""Authenticated request context — Privy verification, JIT provisioning, RBAC.

`current_user` is the dependency every authenticated route uses. It:
  1. extracts + verifies the Privy bearer token (→ a Privy DID),
  2. upserts the matching `users` row, creating a personal org + owner membership
     on first sight (just-in-time provisioning),
  3. resolves the active org (X-Org-Id header, else the user's owner org),
  4. returns an `AuthContext` carrying the user, active org and role.

`require_role(...)` builds a guard dependency for role-gated routes.

Dev mode: when Privy isn't configured (or OBSCURA_AUTH_DEV=true), a request with
no/invalid token is treated as a fixed dev identity — parity with the frontend's
mock account, so the API is usable end-to-end without Privy.
"""

from __future__ import annotations

import secrets
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import Settings, get_settings
from ..db.models import Membership, Organization, Project, User
from ..db.session import get_db
from .privy import TokenError, verify_privy_token

DEV_DID = "did:privy:dev-user"
# Mirrors the frontend's MOCK_ADDRESS so the dev account looks consistent.
DEV_WALLET = "0x7a3f9c4e2f0b1d8a6c5e2f9b0a1d4e2f8c7b4e2f"


@dataclass
class AuthContext:
    user: User
    org: Organization
    role: str
    memberships: list[tuple[Organization, str]]


def new_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(8)}"


def _bearer(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def _resolve_identity(authorization: str | None, settings: Settings) -> tuple[str, dict]:
    """Return (privy_did, claims). Raises 401 when auth is required but missing/invalid."""
    token = _bearer(authorization)
    if settings.privy_configured and token:
        try:
            claims = verify_privy_token(
                token,
                app_id=settings.privy_app_id,
                verification_key=settings.privy_verification_key,
            )
            return claims["sub"], claims
        except TokenError as exc:
            if not settings.auth_dev_enabled:
                raise HTTPException(status_code=401, detail=f"invalid token: {exc}")
    if settings.auth_dev_enabled:
        return DEV_DID, {}
    raise HTTPException(status_code=401, detail="missing or invalid bearer token")


async def _provision(db: AsyncSession, did: str, claims: dict) -> User:
    """Find the user by Privy DID, or create them with a personal org on first login."""
    user = (
        await db.execute(select(User).where(User.privy_user_id == did))
    ).scalar_one_or_none()

    if user is not None:
        user.last_login_at = func.now()
        await db.commit()
        await db.refresh(user)
        return user

    is_dev = did == DEV_DID
    user = User(
        id=new_id("user"),
        privy_user_id=did,
        email=claims.get("email") or ("dev@obscura.local" if is_dev else None),
        name="Dev User" if is_dev else None,
        wallet_address=claims.get("wallet_address") or (DEV_WALLET if is_dev else None),
    )
    org = Organization(id=new_id("org"), name="Personal", slug=f"personal-{secrets.token_hex(4)}")
    db.add_all([user, org])
    await db.flush()  # ensure ids exist for the FKs below
    db.add_all(
        [
            Membership(org_id=org.id, user_id=user.id, role="owner"),
            Project(id=new_id("proj"), org_id=org.id, name="Default", slug="default"),
        ]
    )
    await db.commit()
    await db.refresh(user)
    return user


async def _memberships(db: AsyncSession, user_id: str) -> list[tuple[Organization, str]]:
    rows = (
        await db.execute(
            select(Organization, Membership.role)
            .join(Membership, Membership.org_id == Organization.id)
            .where(Membership.user_id == user_id)
            .order_by(Organization.created_at)
        )
    ).all()
    return [(org, role) for org, role in rows]


async def current_user(
    authorization: str | None = Header(default=None),
    x_org_id: str | None = Header(default=None, alias="X-Org-Id"),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthContext:
    did, claims = _resolve_identity(authorization, settings)
    user = await _provision(db, did, claims)
    memberships = await _memberships(db, user.id)
    if not memberships:
        raise HTTPException(status_code=403, detail="user has no organizations")

    active: tuple[Organization, str] | None = None
    if x_org_id:
        active = next((m for m in memberships if m[0].id == x_org_id), None)
        if active is None:
            raise HTTPException(status_code=403, detail="not a member of the requested org")
    if active is None:
        active = next((m for m in memberships if m[1] == "owner"), memberships[0])

    org, role = active
    return AuthContext(user=user, org=org, role=role, memberships=memberships)


def require_role(*roles: str):
    """Dependency that allows the route only for the given active-org roles."""

    async def guard(ctx: AuthContext = Depends(current_user)) -> AuthContext:
        if ctx.role not in roles:
            raise HTTPException(
                status_code=403, detail=f"requires one of: {', '.join(roles)}"
            )
        return ctx

    return guard
