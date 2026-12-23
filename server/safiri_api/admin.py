from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from sqlalchemy import case

from safiri_api.errors import ApiError
from safiri_api.extensions import db
from safiri_api.models import (
    Fare,
    Journey,
    Operator,
    OperatingUpdate,
    Report,
    Route,
    RouteSubmission,
    Stage,
    TravelAlert,
    User,
)
from safiri_api.provenance import (
    clear_source_verification,
    mark_pending_review,
    set_source_metadata,
)
from safiri_api.security import current_user, roles_required
from safiri_api.validation import (
    boolean,
    choice,
    email_address,
    integer,
    json_object,
    paginated,
    slugify,
    text,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1/admin")
REVIEW_STATUSES = {"approved", "rejected"}
REPORT_STATUSES = {"in_review", "resolved", "rejected"}
ROUTE_REVIEW_STATUSES = {"pending", "approved", "rejected", "archived"}
ALERT_SEVERITIES = {"information", "moderate", "high"}
ALERT_STATUSES = {"draft", "live", "archived"}


def user_or_404(user_id):
    user = db.session.get(User, user_id)
    if not user:
        raise ApiError("User not found.", 404)
    return user


def operator_or_404(operator_id):
    operator = db.session.get(Operator, operator_id)
    if not operator:
        raise ApiError("Operator not found.", 404)
    return operator


def fare_or_404(fare_id):
    fare = db.session.get(Fare, fare_id)
    if not fare:
        raise ApiError("Fare not found.", 404)
    return fare


def report_or_404(report_id):
    report = db.session.get(Report, report_id)
    if not report:
        raise ApiError("Report not found.", 404)
    return report


def ensure_admin_remains(user, next_role=None, next_active=None):
    loses_admin_access = (
        user.role == "admin"
        and user.is_active
        and (next_role is not None and next_role != "admin" or next_active is False)
    )
    if loses_admin_access:
        active_admins = User.query.filter_by(role="admin", is_active=True).count()
        if active_admins <= 1:
            raise ApiError("The last active administrator cannot be disabled or demoted.", 409)


@admin_bp.get("/users")
@roles_required("admin")
def list_users():
    query = User.query.order_by(User.created_at.desc())
    role = request.args.get("role")
    if role:
        if role not in {"passenger", "admin", "operator"}:
            raise ApiError("'role' is not a valid account role.", 400)
        query = query.filter_by(role=role)
    return jsonify(paginated(query, lambda user: user.to_dict()))


@admin_bp.post("/users")
@roles_required("admin")
def create_user():
    payload = json_object()
    email = email_address(payload)
    password = text(payload, "password", max_length=128)
    if len(password) < 12:
        raise ApiError("Password must contain at least 12 characters.", 400)
    role = choice(payload, "role", {"passenger", "admin", "operator"}, default="passenger")
    user = User(
        name=text(payload, "name", max_length=120),
        email=email,
        role=role,
        is_active=boolean(payload, "is_active", default=True),
    )
    user.set_password(password)
    db.session.add(user)
    if role == "operator":
        user.operator_profile = Operator(
            name=text(payload, "operator_name", max_length=160),
            license_number=text(payload, "license_number", max_length=80),
            contact_email=email,
            approval_status="pending",
        )
    db.session.commit()
    return jsonify({"user": user.to_dict()}), 201


@admin_bp.patch("/users/<int:user_id>")
@roles_required("admin")
def update_user(user_id):
    user = user_or_404(user_id)
    payload = json_object()
    next_role = choice(payload, "role", {"passenger", "admin", "operator"}) if "role" in payload else None
    next_active = boolean(payload, "is_active") if "is_active" in payload else None
    if next_role == "operator" and not user.operator_profile:
        raise ApiError("Create an operator profile before assigning the operator role.", 400)
    if user.id == current_user().id and (next_role not in (None, "admin") or next_active is False):
        raise ApiError("You cannot disable or demote your own administrator account.", 409)
    ensure_admin_remains(user, next_role, next_active)
    if "name" in payload:
        user.name = text(payload, "name", max_length=120)
    if "email" in payload:
        user.email = email_address(payload)
    if next_role is not None:
        user.role = next_role
    if next_active is not None:
        user.is_active = next_active
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@admin_bp.delete("/users/<int:user_id>")
@roles_required("admin")
def delete_user(user_id):
    user = user_or_404(user_id)
    if user.id == current_user().id:
        raise ApiError("You cannot delete your own administrator account.", 409)
    ensure_admin_remains(user, next_active=False)
    db.session.delete(user)
    db.session.commit()
    return "", 204


@admin_bp.get("/operators")
@roles_required("admin")
def list_operators():
    query = Operator.query.order_by(Operator.created_at.desc())
    status = request.args.get("status")
    if status:
        if status not in {"pending", "approved", "rejected"}:
            raise ApiError("'status' is not a valid operator status.", 400)
        query = query.filter_by(approval_status=status)
    return jsonify(paginated(query, lambda operator: operator.to_dict()))


@admin_bp.patch("/operators/<int:operator_id>/review")
@roles_required("admin")
def review_operator(operator_id):
    operator = operator_or_404(operator_id)
    payload = json_object()
    status = choice(payload, "status", REVIEW_STATUSES)
    operator.approval_status = status
    operator.reviewed_by_id = current_user().id
    operator.reviewed_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({"operator": operator.to_dict()})


@admin_bp.get("/routes")
@roles_required("admin")
def list_admin_routes():
    query = Route.query.order_by(
        case((Route.status == "pending", 0), else_=1),
        Route.created_at.desc(),
    )
    status = request.args.get("status")
    if status:
        if status not in ROUTE_REVIEW_STATUSES:
            raise ApiError("'status' is not a valid route status.", 400)
        query = query.filter_by(status=status)
    return jsonify(paginated(
        query,
        lambda route: route.to_dict(
            include_coordinate_metadata=True,
            include_verification_metadata=True,
        ),
    ))


@admin_bp.get("/routes/<int:route_id>")
@roles_required("admin")
def get_admin_route(route_id):
    route = db.session.get(Route, route_id)
    if not route:
        raise ApiError("Route not found.", 404)
    return jsonify({"route": route.to_dict(
        include_coordinate_metadata=True,
        include_verification_metadata=True,
    )})


@admin_bp.patch("/routes/<int:route_id>/review")
@roles_required("admin")
def review_route(route_id):
    route = db.session.get(Route, route_id)
    if not route:
        raise ApiError("Route not found.", 404)
    payload = json_object()
    status = choice(payload, "status", ROUTE_REVIEW_STATUSES)
    if status == "approved":
        if not route.source_verified_at:
            raise ApiError("Verify the route source before approving this listing.", 409)
        if not route.stages:
            raise ApiError("Add and verify at least one route stage before approval.", 409)
        if any(not stage.source_verified_at for stage in route.stages):
            raise ApiError("Verify every listed stage before approving this route.", 409)
    route.status = status
    route.reviewed_by_id = current_user().id
    route.reviewed_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({"route": route.to_dict(
        include_coordinate_metadata=True,
        include_verification_metadata=True,
    )})


@admin_bp.get("/fares")
@roles_required("admin")
def list_admin_fares():
    query = Fare.query.order_by(
        case((Fare.status == "pending", 0), else_=1),
        Fare.created_at.desc(),
    )
    route_id = request.args.get("route_id")
    if route_id:
        query = query.filter_by(
            route_id=integer({"route_id": route_id}, "route_id", minimum=1)
        )
    status = request.args.get("status")
    if status:
        if status not in {"pending", "approved", "rejected"}:
            raise ApiError("'status' is not a valid fare status.", 400)
        query = query.filter_by(status=status)
    return jsonify(paginated(
        query,
        lambda fare: fare.to_dict(include_verification_metadata=True),
    ))


@admin_bp.patch("/fares/<int:fare_id>/review")
@roles_required("admin")
def review_fare(fare_id):
    fare = fare_or_404(fare_id)
    payload = json_object()
    status = choice(payload, "status", REVIEW_STATUSES)
    if status == "approved" and not fare.source_verified_at:
        raise ApiError("Verify the fare source before approving this fare.", 409)
    fare.status = status
    fare.reviewed_by_id = current_user().id
    fare.reviewed_at = datetime.now(timezone.utc)
    if "note" in payload:
        fare.note = text(payload, "note", required=False, max_length=500, default="")
    db.session.commit()
    return jsonify({"fare": fare.to_dict(include_verification_metadata=True)})


@admin_bp.patch("/fares/<int:fare_id>")
@roles_required("admin")
def update_fare(fare_id):
    fare = fare_or_404(fare_id)
    payload = json_object()
    min_fare = integer(payload, "min_fare", minimum=1, maximum=100000) if "min_fare" in payload else fare.min_fare
    max_fare = integer(payload, "max_fare", minimum=1, maximum=100000) if "max_fare" in payload else fare.max_fare
    if max_fare < min_fare:
        raise ApiError("'max_fare' must be greater than or equal to 'min_fare'.", 400)
    fare_amount_changed = min_fare != fare.min_fare or max_fare != fare.max_fare
    if fare_amount_changed:
        clear_source_verification(fare)
    fare.min_fare = min_fare
    fare.max_fare = max_fare
    note_changed = False
    if "note" in payload:
        note = text(payload, "note", required=False, max_length=500, default="")
        note_changed = note != fare.note
        fare.note = note
    source_changed = set_source_metadata(fare, payload, current_user())
    if fare_amount_changed or note_changed or source_changed:
        mark_pending_review(fare)
    db.session.commit()
    return jsonify({"fare": fare.to_dict(include_verification_metadata=True)})


@admin_bp.delete("/fares/<int:fare_id>")
@roles_required("admin")
def delete_fare(fare_id):
    fare = fare_or_404(fare_id)
    db.session.delete(fare)
    db.session.commit()
    return "", 204


@admin_bp.get("/reports")
@roles_required("admin")
def list_admin_reports():
    query = Report.query.order_by(Report.created_at.desc())
    status = request.args.get("status")
    if status:
        if status not in {"pending", *REPORT_STATUSES}:
            raise ApiError("'status' is not a valid report status.", 400)
        query = query.filter_by(moderation_status=status)
    return jsonify(paginated(query, lambda report: report.to_dict()))


@admin_bp.patch("/reports/<int:report_id>")
@roles_required("admin")
def moderate_report(report_id):
    report = report_or_404(report_id)
    payload = json_object()
    report.moderation_status = choice(payload, "moderation_status", REPORT_STATUSES)
    report.moderator_id = current_user().id
    if "operator_response" in payload:
        report.operator_response = text(payload, "operator_response", required=False, max_length=1000)
    db.session.commit()
    return jsonify({"report": report.to_dict()})


@admin_bp.delete("/reports/<int:report_id>")
@roles_required("admin")
def delete_report(report_id):
    report = report_or_404(report_id)
    db.session.delete(report)
    db.session.commit()
    return "", 204


@admin_bp.get("/alerts")
@roles_required("admin")
def list_admin_alerts():
    query = TravelAlert.query.order_by(TravelAlert.created_at.desc())
    status = request.args.get("status")
    if status:
        if status not in ALERT_STATUSES | {"pending"}:
            raise ApiError("'status' is not a valid alert status.", 400)
        query = query.filter_by(status=status)
    return jsonify(paginated(query, lambda alert: alert.to_dict()))


@admin_bp.patch("/alerts/<int:alert_id>")
@roles_required("admin")
def update_alert(alert_id):
    alert = db.session.get(TravelAlert, alert_id)
    if not alert:
        raise ApiError("Travel alert not found.", 404)
    payload = json_object()
    for key, limit in (("title", 180), ("description", 1000), ("area", 160)):
        if key in payload:
            setattr(alert, key, text(payload, key, max_length=limit))
    if "severity" in payload:
        alert.severity = choice(payload, "severity", ALERT_SEVERITIES)
    if "status" in payload:
        alert.status = choice(payload, "status", ALERT_STATUSES)
        alert.reviewed_by_id = current_user().id
        alert.reviewed_at = datetime.now(timezone.utc)
        alert.published_at = datetime.now(timezone.utc) if alert.status == "live" else None
    if "route_id" in payload:
        route_id = payload["route_id"]
        alert.route = db.session.get(Route, integer({"route_id": route_id}, "route_id", minimum=1)) if route_id else None
        if route_id and alert.route is None:
            raise ApiError("Route not found.", 404)
    db.session.commit()
    return jsonify({"alert": alert.to_dict()})


@admin_bp.delete("/alerts/<int:alert_id>")
@roles_required("admin")
def delete_alert(alert_id):
    alert = db.session.get(TravelAlert, alert_id)
    if not alert:
        raise ApiError("Travel alert not found.", 404)
    db.session.delete(alert)
    db.session.commit()
    return "", 204


@admin_bp.get("/route-submissions")
@roles_required("admin")
def list_route_submissions():
    query = RouteSubmission.query.order_by(RouteSubmission.created_at.desc())
    status = request.args.get("status")
    if status:
        if status not in {"pending", "approved", "rejected"}:
            raise ApiError("'status' is not a valid submission status.", 400)
        query = query.filter_by(status=status)
    return jsonify(paginated(query, lambda submission: submission.to_dict()))


@admin_bp.patch("/route-submissions/<int:submission_id>/review")
@roles_required("admin")
def review_route_submission(submission_id):
    submission = db.session.get(RouteSubmission, submission_id)
    if not submission:
        raise ApiError("Route submission not found.", 404)
    payload = json_object()
    status = choice(payload, "status", REVIEW_STATUSES)
    note = text(payload, "review_note", required=False, max_length=500, default="")
    if status == "approved":
        changes = submission.changes
        if submission.submission_type == "create":
            from safiri_api.routes import build_route

            approved_route = build_route(
                changes,
                operator=submission.operator,
                creator=submission.operator.user,
                status="pending",
            )
            db.session.add(approved_route)
            submission.route = approved_route
        else:
            route = submission.route
            if not route or route.operator_id != submission.operator_id:
                raise ApiError("The route for this submission is no longer available.", 409)
            allowed = {
                "route_number": 30,
                "name": 180,
                "origin": 120,
                "destination": 120,
                "duration": 80,
                "frequency": 80,
                "operating_hours": 120,
                "note": 500,
            }
            for key, max_length in allowed.items():
                if key in changes:
                    setattr(route, key, text(changes, key, max_length=max_length))
            if "slug" in changes:
                route.slug = slugify(text(changes, "slug", max_length=180))
            next_sequence = max((stage.sequence for stage in route.stages), default=0) + 1
            for index, name in enumerate(changes.get("stages", []), start=next_sequence):
                if not isinstance(name, str) or not name.strip():
                    raise ApiError("Submitted stage names must be non-empty text.", 400)
                route.stages.append(Stage(name=name.strip()[:120], sequence=index))
            clear_source_verification(route)
            mark_pending_review(route)
    submission.status = status
    submission.review_note = note
    submission.reviewed_by_id = current_user().id
    submission.reviewed_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({"submission": submission.to_dict()})


@admin_bp.get("/operating-updates")
@roles_required("admin")
def list_operating_updates():
    query = OperatingUpdate.query.order_by(OperatingUpdate.created_at.desc())
    status = request.args.get("status")
    if status:
        if status not in {"pending", "published", "rejected"}:
            raise ApiError("'status' is not a valid operating update status.", 400)
        query = query.filter_by(status=status)
    return jsonify(paginated(query, lambda update: update.to_dict()))


@admin_bp.patch("/operating-updates/<int:update_id>/review")
@roles_required("admin")
def review_operating_update(update_id):
    update = db.session.get(OperatingUpdate, update_id)
    if not update:
        raise ApiError("Operating update not found.", 404)
    payload = json_object()
    status = choice(payload, "status", {"published", "rejected"})
    update.status = status
    update.reviewed_by_id = current_user().id
    update.reviewed_at = datetime.now(timezone.utc)
    update.published_at = datetime.now(timezone.utc) if status == "published" else None
    db.session.commit()
    return jsonify({"operating_update": update.to_dict()})


@admin_bp.get("/analytics")
@roles_required("admin")
def analytics():
    return jsonify({
        "users": User.query.count(),
        "active_routes": Route.query.filter_by(status="approved").count(),
        "pending_routes": Route.query.filter_by(status="pending").count(),
        "pending_fares": Fare.query.filter_by(status="pending").count(),
        "pending_operators": Operator.query.filter_by(approval_status="pending").count(),
        "pending_reports": Report.query.filter_by(moderation_status="pending").count(),
        "reports_resolved": Report.query.filter_by(moderation_status="resolved").count(),
        "published_alerts": TravelAlert.query.filter_by(status="live").count(),
        "journeys": Journey.query.count(),
    })
