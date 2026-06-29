"""Response/request models for the account endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from ..db.models import Membership, Organization, User


class UserOut(BaseModel):
    id: str
    privyUserId: str
    email: str | None
    name: str | None
    walletAddress: str | None
    avatarUrl: str | None
    createdAt: datetime
    lastLoginAt: datetime | None

    @classmethod
    def of(cls, u: User) -> "UserOut":
        return cls(
            id=u.id,
            privyUserId=u.privy_user_id,
            email=u.email,
            name=u.name,
            walletAddress=u.wallet_address,
            avatarUrl=u.avatar_url,
            createdAt=u.created_at,
            lastLoginAt=u.last_login_at,
        )


class OrgRef(BaseModel):
    id: str
    name: str
    slug: str
    role: str
    balanceMicros: int

    @classmethod
    def of(cls, org: Organization, role: str) -> "OrgRef":
        return cls(
            id=org.id, name=org.name, slug=org.slug, role=role,
            balanceMicros=org.balance_micros,
        )


class Me(BaseModel):
    user: UserOut
    activeOrg: OrgRef
    organizations: list[OrgRef]


class MemberOut(BaseModel):
    userId: str
    email: str | None
    name: str | None
    walletAddress: str | None
    role: str

    @classmethod
    def of(cls, u: User, role: str) -> "MemberOut":
        return cls(
            userId=u.id, email=u.email, name=u.name,
            walletAddress=u.wallet_address, role=role,
        )


class RoleUpdate(BaseModel):
    role: Literal["owner", "admin", "member", "billing"]
