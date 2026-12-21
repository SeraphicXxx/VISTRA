"""Auth token transport.

Browsers get the Supabase tokens as httpOnly cookies (Set-Cookie on
login/refresh, cleared on logout), so page JavaScript never holds them.
The Authorization: Bearer header stays supported for Postman/scripts and
takes precedence when both are sent.
"""
from fastapi import Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config.settings import Config

ACCESS_TOKEN_COOKIE = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"

# Supabase access tokens expire after 1h by default.
ACCESS_COOKIE_MAX_AGE = 60 * 60
# Refresh cookie lifetime; the Supabase session itself is the real limit.
REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

# auto_error=False: a missing Bearer header must fall back to the cookie.
optional_bearer = HTTPBearer(auto_error=False)


def _cookie_options() -> dict:
    samesite = Config.cookie_samesite()
    return {
        "httponly": True,
        # Browsers reject SameSite=None without Secure.
        "secure": Config.IS_PROD or samesite == "none",
        "samesite": samesite,
        "path": "/",
    }


def set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
) -> None:
    options = _cookie_options()
    response.set_cookie(
        ACCESS_TOKEN_COOKIE,
        access_token,
        max_age=ACCESS_COOKIE_MAX_AGE,
        **options,
    )
    response.set_cookie(
        REFRESH_TOKEN_COOKIE,
        refresh_token,
        max_age=REFRESH_COOKIE_MAX_AGE,
        **options,
    )


def clear_auth_cookies(response: Response) -> None:
    options = _cookie_options()
    for name in (ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE):
        response.delete_cookie(name, **options)


def get_access_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer),
) -> str:
    if credentials and credentials.credentials:
        return credentials.credentials

    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if token:
        return token

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
