from functools import lru_cache
from pathlib import Path
from typing import Literal
from uuid import NAMESPACE_URL, UUID, uuid5

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    gemini_api_key: SecretStr | None = Field(default=None, validation_alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.1-flash-lite", validation_alias="GEMINI_MODEL")
    gemini_timeout_seconds: float = Field(
        default=15, gt=0, le=60, validation_alias="GEMINI_TIMEOUT_SECONDS"
    )
    app_env: str = Field(default="development", validation_alias="APP_ENV")
    api_v1_prefix: str = Field(default="/api/v1", validation_alias="API_V1_PREFIX")
    database_url: str | None = Field(default=None, validation_alias="DATABASE_URL")
    database_pool_mode: Literal["standard", "transaction"] = Field(
        default="standard", validation_alias="DATABASE_POOL_MODE"
    )
    data_source: Literal["local", "campo"] = Field(default="local", validation_alias="DATA_SOURCE")
    campo_database_url: str | None = Field(default=None, validation_alias="CAMPO_DATABASE_URL")
    campo_api_url: str | None = Field(default=None, validation_alias="CAMPO_API_URL")
    campo_api_username: str | None = Field(default=None, validation_alias="CAMPO_API_USERNAME")
    campo_api_password: SecretStr | None = Field(
        default=None, validation_alias="CAMPO_API_PASSWORD"
    )
    campo_api_device_id: UUID = Field(
        default=uuid5(NAMESPACE_URL, "sitrack:administracion:dispositivo"),
        validation_alias="CAMPO_API_DEVICE_ID",
    )
    cors_origins: str = Field(default="http://localhost:5173", validation_alias="CORS_ORIGINS")
    jwt_secret: str | None = Field(default=None, validation_alias="JWT_SECRET")
    jwt_algorithm: Literal["HS256"] = Field(default="HS256", validation_alias="JWT_ALGORITHM")
    jwt_access_token_expire_minutes: int = Field(
        default=720,
        validation_alias="JWT_ACCESS_TOKEN_EXPIRE_MINUTES",
    )
    seed_admin_email: str | None = Field(default=None, validation_alias="SEED_ADMIN_EMAIL")
    seed_admin_password: str | None = Field(default=None, validation_alias="SEED_ADMIN_PASSWORD")
    temporary_registered_by_user_id: UUID = Field(
        default=UUID("00000000-0000-0000-0000-000000000301"),
        validation_alias="TEMPORARY_REGISTERED_BY_USER_ID",
    )

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def admin_seed_is_configured(self) -> bool:
        return bool(self.seed_admin_email and self.seed_admin_password)


@lru_cache
def get_settings() -> Settings:
    return Settings()
