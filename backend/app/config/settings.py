import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    SUPABASE_URL = os.getenv("SUPABASE_URL")
    SUPABASE_KEY = os.getenv("SUPABASE_KEY")
    SUPABASE_PRIVILEGE_KEY = os.getenv("SUPABASE_PRIVILEGE_KEY")

    SELFHOSTED_SUPABASE_URL = os.getenv("SELFHOSTED_SUPABASE_URL")
    SELFHOSTED_SUPABASE_KEY = os.getenv("SELFHOSTED_SUPABASE_KEY")
    SELFHOSTED_PRIVILEGE_KEY = os.getenv("SELFHOSTED_PRIVILEGE_KEY")

    USE_SELFHOSTED_SUPABASE = os.getenv("USE_SELFHOSTED_SUPABASE", "false").lower() == "true"

    IS_PROD = os.getenv("IS_PROD", "false").lower() == "true"

    # SameSite mode for the auth cookies: lax, strict or none. Empty = auto:
    # lax in prod, none in local dev (the web app on localhost:5173 and the
    # API on 127.0.0.1:8000 are different sites, so Lax cookies are not sent).
    AUTH_COOKIE_SAMESITE = os.getenv("AUTH_COOKIE_SAMESITE", "").lower()

    LOCAL_FRONTEND_URL = os.getenv("LOCAL_FRONTEND_URL")
    PROD_FRONTEND_URL = os.getenv("PROD_FRONTEND_URL")

    ML_SERVICE_URL = os.getenv("ML_SERVICE_URL", "http://127.0.0.1:8001")
    ML_SERVICE_API_KEY = os.getenv("ML_SERVICE_API_KEY")

    GMAIL_ADDRESS = os.getenv("GMAIL_ADDRESS")
    GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD")

    @classmethod
    def _pick(cls, cloud_value, selfhosted_value):
        if cls.USE_SELFHOSTED_SUPABASE:
            return selfhosted_value

        return cloud_value

    @classmethod
    def supabase_url(cls):
        return cls._pick(cls.SUPABASE_URL, cls.SELFHOSTED_SUPABASE_URL)

    @classmethod
    def supabase_key(cls):
        return cls._pick(cls.SUPABASE_KEY, cls.SELFHOSTED_SUPABASE_KEY)

    @classmethod
    def supabase_privilege_key(cls):
        return cls._pick(cls.SUPABASE_PRIVILEGE_KEY, cls.SELFHOSTED_PRIVILEGE_KEY)

    @classmethod
    def frontend_url(cls) -> str:
        url = (
            cls.PROD_FRONTEND_URL
            if cls.IS_PROD
            else cls.LOCAL_FRONTEND_URL
        )

        if not url:
            environment = "PROD" if cls.IS_PROD else "LOCAL"
            raise ValueError(
                f"Frontend URL is missing for {environment} environment"
            )

        return url

    @classmethod
    def validate(cls):
        if cls.USE_SELFHOSTED_SUPABASE:
            required = {
                "SELFHOSTED_SUPABASE_URL": cls.SELFHOSTED_SUPABASE_URL,
                "SELFHOSTED_SUPABASE_KEY": cls.SELFHOSTED_SUPABASE_KEY
            }
        else:
            required = {
                "SUPABASE_URL": cls.SUPABASE_URL,
                "SUPABASE_KEY": cls.SUPABASE_KEY
            }

        missing = [
            name for name, value in required.items()
            if not value
        ]

        if missing:
            raise ValueError(
                f"Missing required environment variables: "
                f"{', '.join(missing)}"
            )

        cls.frontend_url()

    @classmethod
    def cookie_samesite(cls) -> str:
        if cls.AUTH_COOKIE_SAMESITE in ("lax", "strict", "none"):
            return cls.AUTH_COOKIE_SAMESITE

        return "lax" if cls.IS_PROD else "none"

    @classmethod
    def ml_service_url(cls) -> str:
        return cls.ML_SERVICE_URL
    
    @classmethod
    def ml_service_api_key(cls) -> str | None:
        return cls.ML_SERVICE_API_KEY


Config.validate()