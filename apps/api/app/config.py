"""Runtime configuration, sourced from environment / .env."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # --- provider credentials (all optional) ---
    hetzner_token: str | None = None
    latitude_api_token: str | None = None
    latitude_api_version: str = "2023-06-01"
    huggingface_token: str | None = None
    hf_bill_to: str | None = None
    phala_api_key: str | None = None
    phala_base_url: str = "https://cloud-api.phala.network/api/v1"

    # --- database + auth ---
    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    privy_app_id: str | None = Field(default=None, alias="PRIVY_APP_ID")
    privy_app_secret: str | None = Field(default=None, alias="PRIVY_APP_SECRET")
    # Optional: pin the PEM verification key instead of fetching Privy's JWKS.
    privy_verification_key: str | None = Field(default=None, alias="PRIVY_VERIFICATION_KEY")
    auth_dev: bool | None = Field(default=None, alias="OBSCURA_AUTH_DEV")
    db_auto_create: bool = Field(default=False, alias="OBSCURA_DB_AUTO_CREATE")

    # --- service tuning (OBSCURA_-prefixed) ---
    cache_ttl: int = Field(default=300, alias="OBSCURA_CACHE_TTL")
    request_timeout: float = Field(default=15.0, alias="OBSCURA_REQUEST_TIMEOUT")
    cors_origins: list[str] = Field(
        default=["http://localhost:3000"], alias="OBSCURA_CORS_ORIGINS"
    )
    eur_usd: float = Field(default=1.08, alias="OBSCURA_EUR_USD")
    demo: bool | None = Field(default=None, alias="OBSCURA_DEMO")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @property
    def compute_providers_configured(self) -> bool:
        return bool(self.hetzner_token or self.latitude_api_token or self.phala_api_key)

    @property
    def demo_enabled(self) -> bool:
        """Serve the sample catalog when explicitly on, or when no real compute
        provider is configured (so the marketplace is never empty in dev)."""
        if self.demo is not None:
            return self.demo
        return not self.compute_providers_configured

    @property
    def privy_configured(self) -> bool:
        # The app id alone is enough — tokens verify against Privy's public JWKS.
        return bool(self.privy_app_id)

    @property
    def auth_dev_enabled(self) -> bool:
        """Accept a fixed dev identity when no token is presented. On by default
        until Privy is configured (parity with the frontend's mock account)."""
        if self.auth_dev is not None:
            return self.auth_dev
        return not self.privy_configured


@lru_cache
def get_settings() -> Settings:
    return Settings()
