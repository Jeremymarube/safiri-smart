from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

from safiri_api.errors import ApiError
from safiri_api.extensions import db
from safiri_api.models import Fare, OperatingUpdate, Report, Route, RouteSubmission
from safiri_api.routes import build_route
from safiri_api.security import approved_operator, current_user, require_route_owner, roles_required
from safiri_api.validation import (
    choice,
    integer,
    json_object,
    paginated,
    text,
)

operator_bp = Blueprint("operator", __name__, url_prefix="/api/v1/operator")


@operator_bp.get("/dashboard")
@roles_required("operator")
def dashboard():
    user = current_user()
    profile = user.operator_profile
    if not profile:
        raise ApiError("This account has no transport operator profile.", 403)
    if profile.approval_status != "approved":
        return jsonify({
            "operator_status": profile.approval_status,
            "message": "Your operator profile is awaiting administrator approval.",
            "routes": [],
            "fare_updates": [],
            "operating_updates": [],
            "reports": [],
            "submissions": [],
        })
    return jsonify({
        "operator_status": profile.approval_status,
        "routes": [route.to_dict() for route in Route.query.filter_by(operator_id=profile.id).order_by(Route.name)],
        "fare_updates": [
            fare.to_dict()
            for fare in Fare.query.filter_by(operator_id=profile.id).order_by(Fare.created_at.desc())
        ],
        "operating_updates": [
            update.to_dict()
            for update in OperatingUpdate.query.filter_by(operator_id=profile.id).order_by(OperatingUpdate.created_at.desc())
        ],
        "reports": [
            report.to_dict()
            for report in Report.query.join(Route).filter(Route.operator_id == profile.id).order_by(Report.created_at.desc())
        ],
        "submissions": [
            submission.to_dict()
            for submission in RouteSubmission.query.filter_by(operator_id=profile.id).order_by(RouteSubmission.created_at.desc())
        ],
    })


@operator_bp.get("/routes")
@roles_required("operator")
def list_routes():
    profile = approved_operator()
    query = Route.query.filter_by(operator_id=profile.id).order_by(Route.created_at.desc())
    return jsonify(paginated(query, lambda route: route.to_dict()))


@operator_bp.get("/fares")
@roles_required("operator")
def list_fares():
    profile = approved_operator()
    query = Fare.query.filter_by(operator_id=profile.id).order_by(Fare.created_at.desc())
    return jsonify(paginated(query, lambda fare: fare.to_dict()))


@operator_bp.post("/fare-updates")
@roles_required("operator")
def submit_fare_update():
    profile = approved_operator()
    user = current_user()
    payload = json_object()
    route = db.session.get(Route, integer(payload, "route_id", minimum=1))
    if not route:
        raise ApiError("Route not found.", 404)
    require_route_owner(route, profile)
    min_fare = integer(payload, "min_fare", minimum=1, maximum=100000)
    max_fare = integer(payload, "max_fare", minimum=1, maximum=100000)
    if max_fare < min_fare:
        raise ApiError("'max_fare' must be greater than or equal to 'min_fare'.", 400)
    fare = Fare(
        route=route,
        operator=profile,
        min_fare=min_fare,
        max_fare=max_fare,
        note=text(payload, "note", required=False, max_length=500, default=""),
        submitted_by_id=user.id,
        status="pending",
    )
    db.session.add(fare)
    db.session.commit()
    return jsonify({"fare": fare.to_dict()}), 201


@operator_bp.get("/operating-updates")
@roles_required("operator")
def list_operating_updates():
    profile = approved_operator()
    query = OperatingUpdate.query.filter_by(operator_id=profile.id).order_by(OperatingUpdate.created_at.desc())
    return jsonify(paginated(query, lambda update: update.to_dict()))


@operator_bp.post("/operating-updates")
@roles_required("operator")
def submit_operating_update():
    profile = approved_operator()
    payload = json_object()
    route = None
    if payload.get("route_id") is not None:
        route = db.session.get(Route, integer(payload, "route_id", minimum=1))
        if not route:
            raise ApiError("Route not found.", 404)
        require_route_owner(route, profile)
    update = OperatingUpdate(
        operator=profile,
        route=route,
        title=text(payload, "title", max_length=180),
        details=text(payload, "details", max_length=1000),
        service_hours=text(payload, "service_hours", required=False, max_length=120),
        status="pending",
    )
    db.session.add(update)
    db.session.commit()
    return jsonify({"operating_update": update.to_dict()}), 201


@operator_bp.get("/reports")
@roles_required("operator")
def list_reports():
    profile = approved_operator()
    query = Report.query.join(Route).filter(Route.operator_id == profile.id).order_by(Report.created_at.desc())
    return jsonify(paginated(query, lambda report: report.to_dict()))


@operator_bp.patch("/reports/<int:report_id>")
@roles_required("operator")
def respond_to_report(report_id):
    profile = approved_operator()
    report = db.session.get(Report, report_id)
    if not report:
        raise ApiError("Report not found.", 404)
    if not report.route or report.route.operator_id != profile.id:
        raise ApiError("You can only respond to reports on your routes.", 403)
    payload = json_object()
    response = text(payload, "operator_response", max_length=1000)
    if len(response) < 5:
        raise ApiError("'operator_response' must contain at least 5 characters.", 400)
    report.operator_response = response
    if report.moderation_status == "pending":
        report.moderation_status = "in_review"
    db.session.commit()
    return jsonify({"report": report.to_dict()})


@operator_bp.get("/route-submissions")
@roles_required("operator")
def list_route_submissions():
    profile = approved_operator()
    query = RouteSubmission.query.filter_by(operator_id=profile.id).order_by(RouteSubmission.created_at.desc())
    return jsonify(paginated(query, lambda submission: submission.to_dict()))


@operator_bp.post("/route-submissions")
@roles_required("operator")
def submit_route_update():
    profile = approved_operator()
    user = current_user()
    payload = json_object()
    submission_type = choice(payload, "submission_type", {"create", "update"}, default="update")
    route = None
    changes = payload.get("changes")
    if not isinstance(changes, dict):
        raise ApiError("'changes' must be a JSON object.", 400)
    if submission_type == "create":
        if payload.get("route_id") is not None:
            raise ApiError("New route submissions must not include 'route_id'.", 400)
        build_route(changes, operator=profile, creator=user, status="pending")
    else:
        route_id = integer(payload, "route_id", minimum=1)
        route = db.session.get(Route, route_id)
        if not route:
            raise ApiError("Route not found.", 404)
        require_route_owner(route, profile)
        if route.status != "approved":
            raise ApiError("Only approved routes can receive change submissions.", 409)
        allowed = {"route_number", "name", "slug", "origin", "destination", "duration", "frequency", "operating_hours", "note", "stages"}
        if not changes or set(changes) - allowed:
            raise ApiError("'changes' must contain route fields or a 'stages' list.", 400)
        if "stages" in changes and (
            not isinstance(changes["stages"], list)
            or any(not isinstance(stage, str) or not stage.strip() for stage in changes["stages"])
        ):
            raise ApiError("'stages' must be a list of non-empty stage names.", 400)
    submission = RouteSubmission(
        operator=profile,
        route=route,
        submission_type=submission_type,
        changes=changes,
        status="pending",
    )
    db.session.add(submission)
    db.session.commit()
    return jsonify({"submission": submission.to_dict()}), 201


@operator_bp.delete("/route-submissions/<int:submission_id>")
@roles_required("operator")
def withdraw_route_submission(submission_id):
    profile = approved_operator()
    submission = db.session.get(RouteSubmission, submission_id)
    if not submission:
        raise ApiError("Route submission not found.", 404)
    if submission.operator_id != profile.id:
        raise ApiError("You can only withdraw your own submissions.", 403)
    if submission.status != "pending":
        raise ApiError("Only pending submissions can be withdrawn.", 409)
    db.session.delete(submission)
    db.session.commit()
    return "", 204
