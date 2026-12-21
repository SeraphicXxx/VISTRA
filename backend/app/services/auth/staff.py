from fastapi import HTTPException, status

from app.database.database_client import supabase
from app.utils.service_helpers import ok
import logging

logger = logging.getLogger(__name__)


def auth_refresh_token(refresh_token: str):
    try:
        auth_response = supabase.auth.refresh_session(
            refresh_token
        )

        session = auth_response.session

        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token"
            )

        return ok(
            access_token=session.access_token,
            refresh_token=session.refresh_token,
        )

    except HTTPException:
        raise

    except Exception as e:
        logger.exception("Token refresh failed: %s", e)

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )
