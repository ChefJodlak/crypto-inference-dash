"""Account & organization endpoints — the authenticated control surface."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.context import AuthContext, current_user, require_role
from ..auth.schemas import Me, MemberOut, OrgRef, RoleUpdate, UserOut
from ..db.models import AuditLog, Membership, User
from ..db.session import get_db

router = APIRouter(prefix="/v1", tags=["account"])


@router.get("/me", response_model=Me)
async def me(ctx: Annotated[AuthContext, Depends(current_user)]) -> Me:
    """The current user, their organizations + role, and the active org."""
    return Me(
        user=UserOut.of(ctx.user),
        activeOrg=OrgRef.of(ctx.org, ctx.role),
        organizations=[OrgRef.of(org, role) for org, role in ctx.memberships],
    )


@router.get("/orgs/{org_id}/members", response_model=list[MemberOut])
async def list_members(
    org_id: Annotated[str, Path()],
    ctx: Annotated[AuthContext, Depends(current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[MemberOut]:
    if not any(org.id == org_id for org, _ in ctx.memberships):
        raise HTTPException(status_code=403, detail="not a member of this org")
    rows = (
        await db.execute(
            select(User, Membership.role)
            .join(Membership, Membership.user_id == User.id)
            .where(Membership.org_id == org_id)
            .order_by(Membership.created_at)
        )
    ).all()
    return [MemberOut.of(u, role) for u, role in rows]


@router.patch("/orgs/{org_id}/members/{user_id}", response_model=MemberOut)
async def set_member_role(
    org_id: Annotated[str, Path()],
    user_id: Annotated[str, Path()],
    body: RoleUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    ctx: Annotated[AuthContext, Depends(require_role("owner", "admin"))],
) -> MemberOut:
    """Change a member's role. Owners/admins only; only owners may grant `owner`,
    and the last owner can't be demoted."""
    if ctx.org.id != org_id:
        raise HTTPException(status_code=403, detail="active org mismatch (set X-Org-Id)")
    if body.role == "owner" and ctx.role != "owner":
        raise HTTPException(status_code=403, detail="only an owner can grant the owner role")

    membership = (
        await db.execute(
            select(Membership).where(
                Membership.org_id == org_id, Membership.user_id == user_id
            )
        )
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(status_code=404, detail="membership not found")

    if membership.role == "owner" and body.role != "owner":
        owners = (
            await db.execute(
                select(Membership).where(
                    Membership.org_id == org_id, Membership.role == "owner"
                )
            )
        ).scalars().all()
        if len(owners) <= 1:
            raise HTTPException(status_code=409, detail="cannot demote the last owner")

    previous = membership.role
    membership.role = body.role
    db.add(
        AuditLog(
            org_id=org_id,
            actor_id=ctx.user.id,
            action="member.role_changed",
            target=user_id,
            meta={"from": previous, "to": body.role},
        )
    )
    await db.commit()

    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one()
    return MemberOut.of(user, body.role)
