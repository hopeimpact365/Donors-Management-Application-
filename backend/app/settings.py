from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    database_url: str = (
        "postgresql+psycopg://donor_app:change-me@localhost:5432/donor_management"
    )
    jwt_secret_key: str = ""
    access_token_expire_minutes: int = 30
    frontend_origins: str = "http://localhost:5173,http://localhost:8443"
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""

    # Organization identity
    ngo_name: str = "Hope Foundation"
    ngo_address: str = "Nehru Chowk / Kasar Galli area, Gadhinglaj, Maharashtra - 416502"
    ngo_phone: str = "+91 9307205030"
    ngo_whatsapp_number: str = "919307205030"
    ngo_email: str = "hopefoundationgad@gmail.com"
    ngo_website: str = "ourhopefoundation.com"
    ngo_upi_vpa: str = "hopefoundationgad@okicici"
    ngo_qr_image_url: str = ""

    # SMTP Email settings
    email_enabled: bool = True
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "hopefoundationgad@gmail.com"
    smtp_from_name: str = "Hope Foundation"
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False
    smtp_timeout_seconds: int = 12

    # Optional Meta WhatsApp Cloud API settings
    whatsapp_api_token: str = ""
    whatsapp_phone_number_id: str = ""

    # Optional Twilio WhatsApp API settings
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_from: str = ""

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def razorpay_configured(self) -> bool:
        return self.razorpay_key_id.startswith("rzp_test_") and bool(self.razorpay_key_secret)

    @property
    def smtp_configured(self) -> bool:
        return bool(self.email_enabled and self.smtp_host.strip() and self.smtp_from_email.strip())

    @property
    def whatsapp_cloud_configured(self) -> bool:
        return bool(self.whatsapp_api_token.strip() and self.whatsapp_phone_number_id.strip())

    @property
    def twilio_whatsapp_configured(self) -> bool:
        return bool(
            self.twilio_account_sid.strip()
            and self.twilio_auth_token.strip()
            and self.twilio_whatsapp_from.strip()
        )

    def resolved_qr_image_url(self) -> str | None:
        if self.ngo_qr_image_url.strip():
            return self.ngo_qr_image_url.strip()
        for ext in ("png", "jpg", "jpeg", "webp"):
            candidate = PROJECT_ROOT / "public" / "assets" / f"payment-qr.{ext}"
            if candidate.is_file():
                return f"/assets/payment-qr.{ext}"
        return None


settings = Settings()
