from app.config.auth_cookies import get_access_token
from app.config.settings import Config
from fastapi import Depends
from supabase import create_client, Client
import logging

logger = logging.getLogger(__name__)


def _base_client(key: str | None = None) -> Client:
    return create_client(
        Config.supabase_url(),
        key or Config.supabase_key(),
    )


if not Config.supabase_url() or not Config.supabase_key():
    raise ValueError("Missing Supabase URL or key in environment.")

supabase: Client = _base_client()


def get_supabase_for_user(
        access_token: str = Depends(get_access_token)
):
    client = _base_client()

    client.postgrest.auth(access_token)

    return client


supabase_admin: Client | None = None

if Config.supabase_privilege_key():
    supabase_admin = _base_client(Config.supabase_privilege_key())
else:
    logger.warning(
        "SUPABASE_PRIVILEGE_KEY (or SELFHOSTED_PRIVILEGE_KEY) is not set: "
        "auth admin operations (create/delete auth users) will fail gracefully. "
        "Set the privilege key to enable them."
    )
