from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config.auth_cookies import (
    REFRESH_TOKEN_COOKIE,
    clear_auth_cookies,
    get_access_token,
    set_auth_cookies,
)
from app.config.security import get_current_user
from app.schemas.auth import RefreshTokenRequest, LoginRequest
from app.schemas.response_dto.responses import LoginResponse, RefreshResponse, LogoutResponse
from app.schemas.user import CurrentUser
from app.services.auth.login import login_user
from app.services.auth.session import logout_user
from app.services.auth.staff import auth_refresh_token


auth_router = APIRouter(
    prefix="/auth",
    tags=["Auth"]
)

# Rate limiter keyed by client IP for auth endpoints.
limiter = Limiter(key_func=get_remote_address)

def _is_web_client(request: Request) -> bool:
    """True when the caller is the browser app.

    The web app sends X-Auth-Transport: cookie. A browser also sends
    Origin on every unsafe request. Both mean the tokens must stay out
    of the JSON body (they travel only in httpOnly cookies). Postman,
    mobile and scripts send neither and still get body tokens.
    """
    if request.headers.get("x-auth-transport", "").lower() == "cookie":
        return True

    return bool(request.headers.get("origin"))


@auth_router.post(
    "/login/",
    response_model=LoginResponse,
    response_model_exclude_none=True,
)
@limiter.limit("5/minute")
def login(request: Request, login_request: LoginRequest, response: Response):
    result = login_user(login_request)

    # Tokens go into httpOnly cookies so browser JavaScript never holds them.
    set_auth_cookies(
        response,
        access_token=result.get("access_token"),
        refresh_token=result.get("refresh_token"),
    )

    if _is_web_client(request):
        result.pop("access_token", None)
        result.pop("refresh_token", None)

    return result


@auth_router.post(
    "/refresh/",
    response_model=RefreshResponse,
    response_model_exclude_none=True,
)
def refresh(
    request: Request,
    response: Response,
    refresh_request: RefreshTokenRequest | None = None,
):
    body_token = refresh_request.refresh_token if refresh_request else None
    refresh_token = body_token or request.cookies.get(REFRESH_TOKEN_COOKIE)

    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing refresh token",
        )

    result = auth_refresh_token(refresh_token)

    set_auth_cookies(
        response,
        access_token=result.get("access_token"),
        refresh_token=result.get("refresh_token"),
    )

    # Body tokens are returned only to callers that presented the refresh
    # token themselves. A cookie-sourced refresh (browser) never gets
    # tokens in the body, so page JavaScript can never read them here.
    if not body_token:
        return {"success": True}

    return result


@auth_router.post("/logout/", response_model=LogoutResponse)
def logout(
    response: Response,
    access_token: str = Depends(get_access_token),
    _current_user: CurrentUser = Depends(get_current_user),
):
    result = logout_user(access_token)
    clear_auth_cookies(response)
    return result
