from flask import Blueprint, current_app, jsonify
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from uuid import uuid4

from safiri_api.errors import ApiError
from safiri_api.extensions import db, limiter
from safiri_api.models import Operator, RevokedSession, User
from safiri_api.security import current_user, roles_required
from safiri_api.validation import email_address, json_object, text

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


def auth_response(user, status=200):
    session_id = uuid4().hex
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "sid": session_id},
    )
    refresh_token = create_refresh_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "sid": session_id},
    )
    response = jsonify({"user": user.to_dict()})
    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)
    return response, status


@auth_bp.post("/register")
@limiter.limit("5 per minute")
def register():
    payload = json_object()
    name = text(payload, "name", max_length=120)
    email = email_address(payload)
    password = text(payload, "password", max_length=128)
    role = payload.get("role", "passenger")
    if role not in {"passenger", "operator"}:
        raise ApiError("Public registration is limited to passenger or operator accounts.", 400)
    if len(password) < 12:
        raise ApiError("Password must contain at least 12 characters.", 400)
    if User.query.filter_by(email=email).first():
        raise ApiError("An account with that email address already exists.", 409)

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    if role == "operator":
        operator_name = text(payload, "operator_name", max_length=160)
        license_number = text(payload, "license_number", max_length=80)
        user.operator_profile = Operator(
            name=operator_name,
            license_number=license_number,
            contact_email=email,
            approval_status="pending",
        )
    db.session.commit()
    return auth_response(user, 201)


@auth_bp.post("/login")
@limiter.limit("10 per minute")
def login():
    payload = json_object()
    email = email_address(payload)
    password = text(payload, "password", max_length=128)
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        raise ApiError("Email or password is incorrect.", 401)
    if not user.is_active:
        raise ApiError("This account has been suspended. Contact SafiriSmart support.", 403)
    return auth_response(user)


@auth_bp.post("/logout")
@roles_required("passenger", "admin", "operator")
def logout():
    claims = get_jwt()
    session_id = claims.get("sid")
    if not session_id:
        raise ApiError("The session is invalid. Sign in again.", 401)
    if not RevokedSession.query.filter_by(session_id=session_id).first():
        db.session.add(RevokedSession(
            session_id=session_id,
            user_id=current_user().id,
        ))
        db.session.commit()
    response = jsonify({"message": "Signed out successfully."})
    unset_jwt_cookies(response)
    return response


@auth_bp.post("/refresh")
@limiter.limit("30 per minute")
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    try:
        user = db.session.get(User, int(identity))
    except (TypeError, ValueError):
        user = None
    if not user or not user.is_active:
        raise ApiError("This account is unavailable.", 401)
    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "sid": get_jwt().get("sid")},
    )
    response = jsonify({"user": user.to_dict()})
    set_access_cookies(response, token)
    return response


@auth_bp.get("/me")
@roles_required("passenger", "admin", "operator")
def me():
    return jsonify({"user": current_user().to_dict()})


@auth_bp.patch("/me")
@roles_required("passenger", "admin", "operator")
def update_me():
    user = current_user()
    payload = json_object()
    allowed_fields = {"name", "email", "current_password", "password"}
    if set(payload) - allowed_fields:
        raise ApiError("Only name, email and password can be updated here.", 400)
    if not any(field in payload for field in ("name", "email", "password")):
        raise ApiError("Provide a profile field to update.", 400)

    next_name = text(payload, "name", max_length=120) if "name" in payload else user.name
    next_email = email_address(payload) if "email" in payload else user.email
    next_password = text(payload, "password", max_length=128) if "password" in payload else None
    if next_password is not None and len(next_password) < 12:
        raise ApiError("Password must contain at least 12 characters.", 400)
    if "email" in payload:
        if next_email != user.email and User.query.filter_by(email=next_email).first():
            raise ApiError("An account with that email address already exists.", 409)
    if "email" in payload or "password" in payload:
        current_password = text(payload, "current_password", max_length=128)
        if not user.check_password(current_password):
            raise ApiError("Current password is incorrect.", 401)

    user.name = next_name
    user.email = next_email
    if next_password is not None:
        user.set_password(next_password)
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@auth_bp.get("/status")
def auth_status():
    return jsonify({
        "authentication": "http-only-cookie",
        "csrf_protection": current_app.config["JWT_COOKIE_CSRF_PROTECT"],
        "cookie_secure": current_app.config["JWT_COOKIE_SECURE"],
    })
