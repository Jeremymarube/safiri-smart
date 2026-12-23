from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import get_jwt
from sqlalchemy.exc import IntegrityError

from config import Config
from safiri_api.errors import ApiError, register_error_handlers
from safiri_api.extensions import db, jwt, limiter, migrate


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    if not app.config.get("TESTING"):
        if not app.config.get("SECRET_KEY") or not app.config.get("JWT_SECRET_KEY"):
            raise RuntimeError("Set SECRET_KEY and JWT_SECRET_KEY in the server environment.")
        if not app.config.get("SQLALCHEMY_DATABASE_URI"):
            raise RuntimeError("Set DATABASE_URL to a PostgreSQL connection string.")

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "X-CSRF-TOKEN"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)

    from safiri_api import models
    from safiri_api.auth import auth_bp
    from safiri_api.routes import api_bp
    from safiri_api.admin import admin_bp
    from safiri_api.dashboard import dashboard_bp
    from safiri_api.models import RevokedSession
    from safiri_api.operator import operator_bp
    from safiri_api.cli import register_cli_commands

    app.register_blueprint(auth_bp)
    app.register_blueprint(api_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(operator_bp)
    register_cli_commands(app)
    register_error_handlers(app)

    @jwt.unauthorized_loader
    def missing_token(_reason):
        return jsonify({"error": "Unauthorized", "message": "Authentication is required."}), 401

    @jwt.expired_token_loader
    def expired_token(_header, _payload):
        return jsonify({"error": "Token Expired", "message": "Your session has expired. Sign in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token(_reason):
        return jsonify({"error": "Invalid Token", "message": "The authentication token is invalid."}), 401

    @jwt.revoked_token_loader
    def revoked_token(_header, _payload):
        return jsonify({"error": "Revoked Token", "message": "This session is no longer active."}), 401

    @jwt.token_in_blocklist_loader
    def session_revoked(_header, payload):
        session_id = payload.get("sid")
        if not session_id:
            return True
        if RevokedSession.query.filter_by(session_id=session_id).first() is not None:
            return True
        try:
            user_id = int(payload.get("sub"))
        except (TypeError, ValueError):
            return True
        user = db.session.get(models.User, user_id)
        return user is None or not user.is_active

    @app.errorhandler(IntegrityError)
    def handle_integrity_error(error):
        db.session.rollback()
        app.logger.info("Rejected conflicting database write.")
        return jsonify({
            "error": "Conflict",
            "message": "The requested record conflicts with existing data.",
        }), 409

    @app.get("/health")
    def health():
        return jsonify({"status": "ok", "service": "safiri-smart-api"})

    @app.get("/")
    def index():
        return jsonify({
            "service": "safiri-smart-api",
            "status": "ok",
            "health": "/health",
            "api_base": "/api/v1",
        })

    return app


__all__ = ["create_app", "db", "ApiError"]
