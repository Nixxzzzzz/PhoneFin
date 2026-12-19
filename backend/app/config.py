from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PhoneFin EMI & Device Management API"
    environment: str = "development"
    database_url: str = "sqlite:///./phonefin.db"
    jwt_secret_key: str = "dev-only-change-in-production-phonefin-jwt-secret"
    command_hmac_secret: str = "dev-only-change-in-production-phonefin-hmac-secret"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 7
    enrollment_token_expire_minutes: int = 30
    dpc_package_name: str = "com.phonefin.app"
    dpc_admin_receiver: str = "com.phonefin.app/.dpc.PhoneFinDeviceAdminReceiver"
    dpc_apk_download_url: str = ""
    dpc_apk_sha256_checksum: str = ""
    public_api_base_url: str = "http://10.0.2.2:8000"
    redis_url: str = "redis://localhost:6379/0"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
