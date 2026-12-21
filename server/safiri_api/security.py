from functools import wraps

from flask import g
from flask_jwt_extended import get_jwt_identity, jwt_required

from safiri_api.errors import ApiError
from safiri_api.extensions import db
from safiri_api.models import Operator, User


def roles_required(*roles):
    def decorate(view):
        @wraps(view)
        @jwt_required()
        def wrapped(*args, **kwargs):
            identity = get_jwt_identity()
            try:
                user_id = int(identity)
            except (TypeError, ValueError):
                raise ApiError("The session is invalid. Sign in again.", 401) from None
            user = db.session.get(User, user_id)
            if not user or not user.is_active:
                raise ApiError("This account is unavailable.", 401)
            if roles and user.role not in roles:
                raise ApiError("You do not have permission to perform this action.", 403)
            g.current_user = user
            return view(*args, **kwargs)
        return wrapped
    return decorate


def current_user():
    user = getattr(g, "current_user", None)
    if user is None:
        raise ApiError("Authentication is required.", 401)
    return user


def approved_operator(user=None):
    user = user or current_user()
    profile = db.session.query(Operator).filter_by(user_id=user.id).first()
    if not profile:
        raise ApiError("This account has no transport operator profile.", 403)
    if profile.approval_status != "approved":
        raise ApiError("Operator access is waiting for administrator approval.", 403)
    return profile


def require_route_owner(route, operator):
    if route.operator_id != operator.id:
        raise ApiError("You can only manage routes assigned to your operator account.", 403)
