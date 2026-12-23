from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import or_

from safiri_api.errors import ApiError
from safiri_api.extensions import db, limiter
from safiri_api.models import (
    Fare,
    Journey,
    JourneySearch,
    Operator,
    Report,
    Route,
    SavedRoute,
    Stage,
    TravelAlert,
    User,
)
from safiri_api.provenance import (
    clear_source_verification,
    mark_pending_review,
    set_source_metadata,
)
from safiri_api.security import approved_operator, current_user, roles_required
from safiri_api.validation import (
    boolean,
    choice,
    email_address,
    integer,
    json_object,
    paginated,
    parse_iso_date,
    parse_iso_datetime,
    slugify,
    text,
)

api_bp = Blueprint("api", __name__, url_prefix="/api/v1")
REPORT_TYPES = {"fare", "disruption", "safety", "other"}
ALERT_SEVERITIES = {"information", "moderate", "high"}
ALERT_STATUSES = {"draft", "pending", "live", "archived"}
STAGE_TYPES = {"matatu_stage", "bus_stop"}


def route_or_404(route_id):
    route = db.session.get(Route, route_id)
    if route is None:
        raise ApiError("Route not found.", 404)
    return route


def optional_stage_type(payload, default=None):
    value = payload.get("stop_type", default)
    if value in (None, ""):
        return None
    return choice({"stop_type": value}, "stop_type", STAGE_TYPES)


def set_stage_coordinates(stage, payload, allow_existing=False):
    if "latitude" not in payload and "longitude" not in payload:
        return False
    latitude_value = payload.get("latitude", stage.latitude if allow_existing else None)
    longitude_value = payload.get("longitude", stage.longitude if allow_existing else None)
    if latitude_value is None and longitude_value is None:
        changed = stage.latitude is not None or stage.longitude is not None
        stage.latitude = stage.longitude = None
        return changed
    if latitude_value is None or longitude_value is None:
        raise ApiError("Provide both stage coordinates, or clear both.", 400)
    try:
        latitude = float(latitude_value)
        longitude = float(longitude_value)
    except (TypeError, ValueError):
        raise ApiError("Stage coordinates must be numbers.", 400) from None
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise ApiError("Stage coordinates are outside valid latitude/longitude ranges.", 400)
    changed = latitude != stage.latitude or longitude != stage.longitude
    stage.latitude, stage.longitude = latitude, longitude
    return changed


def set_stage_coordinate_verification(stage, payload, verifier):
    verified = boolean(payload, "coordinates_verified", default=False)
    if not verified:
        stage.coordinates_verified = False
        stage.coordinate_source = None
        stage.coordinates_verified_at = None
        stage.coordinates_verified_by_id = None
        return
    if stage.latitude is None or stage.longitude is None:
        raise ApiError("Add both coordinates before verifying this stop.", 400)
    if not stage.stop_type:
        raise ApiError("Choose whether this stop is a matatu stage or bus stop.", 400)
    stage.coordinate_source = text(payload, "coordinate_source", max_length=300)
    stage.coordinates_verified = True
    stage.coordinates_verified_at = datetime.now(timezone.utc)
    stage.coordinates_verified_by_id = verifier.id


def public_route_query():
    return Route.query.filter_by(status="approved")


def operator_for_user(user):
    return db.session.query(Operator).filter_by(user_id=user.id).first()


def build_route(payload, operator=None, creator=None, status="pending"):
    route_number = text(payload, "route_number", max_length=30)
    name = text(payload, "name", max_length=180)
    origin = text(payload, "origin", max_length=120)
    destination = text(payload, "destination", max_length=120)
    slug = text(payload, "slug", required=False, max_length=180, default=slugify(name))
    route = Route(
        slug=slugify(slug),
        route_number=route_number,
        name=name,
        origin=origin,
        destination=destination,
        duration=text(payload, "duration", required=False, max_length=80, default="Check with operator"),
        frequency=text(payload, "frequency", required=False, max_length=80, default="Check with operator"),
        operating_hours=text(payload, "operating_hours", required=False, max_length=120, default="Check with operator"),
        note=text(payload, "note", required=False, max_length=500, default=""),
        status=status,
        operator=operator,
        creator=creator,
    )
    raw_stages = payload.get("stages", [])
    if not isinstance(raw_stages, list) or len(raw_stages) > 80:
        raise ApiError("'stages' must be a list with no more than 80 entries.", 400)
    for index, stage_payload in enumerate(raw_stages, start=1):
        if not isinstance(stage_payload, dict):
            raise ApiError("Each stage must be a JSON object.", 400)
        name = text(stage_payload, "name", max_length=120)
        sequence = integer(stage_payload, "sequence", required=False, minimum=1, default=index)
        route.stages.append(Stage(name=name, sequence=sequence))
    return route


def assert_public_route(route):
    if route.status != "approved":
        raise ApiError("Route not found.", 404)


def assert_report_access(report, user):
    if user.role == "admin":
        return
    if user.role == "passenger" and report.reporter_id == user.id:
        return
    if user.role == "operator":
        operator = operator_for_user(user)
        if operator and report.route and report.route.operator_id == operator.id:
            return
    raise ApiError("You do not have permission to view this report.", 403)


@api_bp.get("/routes")
def list_routes():
    query = public_route_query()
    search = request.args.get("q", "").strip()
    if search:
        term = f"%{search}%"
        query = query.filter(or_(
            Route.route_number.ilike(term),
            Route.name.ilike(term),
            Route.origin.ilike(term),
            Route.destination.ilike(term),
        ))
    routes = query.order_by(Route.route_number, Route.name)
    result = paginated(routes, lambda route: route.to_dict())
    return jsonify(result)


@api_bp.get("/routes/<string:slug>")
def get_route(slug):
    route = public_route_query().filter_by(slug=slug).first()
    if not route:
        raise ApiError("Route not found.", 404)
    return jsonify({"route": route.to_dict()})


@api_bp.post("/routes")
@roles_required("admin", "operator")
def create_route():
    payload = json_object()
    user = current_user()
    if user.role == "operator":
        operator = approved_operator(user)
        status = "pending"
    else:
        operator = None
        operator_id = payload.get("operator_id")
        if operator_id is not None:
            operator = db.session.get(Operator, integer({"operator_id": operator_id}, "operator_id", minimum=1))
            if not operator:
                raise ApiError("Operator not found.", 404)
        status = "pending"
    route = build_route(payload, operator=operator, creator=user, status=status)
    db.session.add(route)
    db.session.commit()
    return jsonify({"route": route.to_dict()}), 201


@api_bp.patch("/routes/<int:route_id>")
@roles_required("admin")
def update_route(route_id):
    route = route_or_404(route_id)
    payload = json_object()
    fields = {
        "route_number": (30, False),
        "name": (180, False),
        "origin": (120, False),
        "destination": (120, False),
        "duration": (80, False),
        "frequency": (80, False),
        "operating_hours": (120, False),
        "note": (500, False),
    }
    route_details_changed = False
    for key, (max_length, _) in fields.items():
        if key in payload:
            value = text(payload, key, max_length=max_length)
            route_details_changed = route_details_changed or getattr(route, key) != value
            setattr(route, key, value)
    if "slug" in payload:
        route.slug = slugify(text(payload, "slug", max_length=180))
    if route_details_changed:
        clear_source_verification(route)
    source_changed = set_source_metadata(route, payload, current_user())
    if route_details_changed or source_changed:
        mark_pending_review(route)
    db.session.commit()
    return jsonify({"route": route.to_dict(include_verification_metadata=True)})


@api_bp.delete("/routes/<int:route_id>")
@roles_required("admin")
def delete_route(route_id):
    route = route_or_404(route_id)
    db.session.delete(route)
    db.session.commit()
    return "", 204


@api_bp.get("/routes/<int:route_id>/stages")
def list_stages(route_id):
    route = route_or_404(route_id)
    assert_public_route(route)
    return jsonify({"items": [stage.to_dict() for stage in route.stages]})


@api_bp.post("/routes/<int:route_id>/stages")
@roles_required("admin")
def create_stage(route_id):
    route = route_or_404(route_id)
    payload = json_object()
    sequence = integer(payload, "sequence", minimum=1)
    if Stage.query.filter_by(route_id=route.id, sequence=sequence).first():
        raise ApiError("A stage already uses this sequence number.", 409)
    stage = Stage(
        route=route,
        name=text(payload, "name", max_length=120),
        sequence=sequence,
        stop_type=optional_stage_type(payload),
    )
    set_stage_coordinates(stage, payload)
    set_stage_coordinate_verification(stage, payload, current_user())
    set_source_metadata(stage, payload, current_user())
    mark_pending_review(route)
    db.session.add(stage)
    db.session.commit()
    return jsonify({"stage": stage.to_dict(
        include_coordinate_metadata=True,
        include_verification_metadata=True,
    )}), 201


@api_bp.patch("/stages/<int:stage_id>")
@roles_required("admin")
def update_stage(stage_id):
    stage = db.session.get(Stage, stage_id)
    if not stage:
        raise ApiError("Stage not found.", 404)
    payload = json_object()
    stage_name_changed = False
    sequence_changed = False
    if "name" in payload:
        name = text(payload, "name", max_length=120)
        stage_name_changed = stage.name != name
        stage.name = name
    if "sequence" in payload:
        sequence = integer(payload, "sequence", minimum=1)
        duplicate = Stage.query.filter_by(route_id=stage.route_id, sequence=sequence).filter(
            Stage.id != stage.id
        ).first()
        if duplicate:
            raise ApiError("A stage already uses this sequence number.", 409)
        sequence_changed = sequence != stage.sequence
        stage.sequence = sequence
    coordinates_changed = set_stage_coordinates(stage, payload, allow_existing=True)
    next_stop_type = optional_stage_type(payload, default=stage.stop_type)
    stop_type_changed = next_stop_type != stage.stop_type
    stage.stop_type = next_stop_type
    if stage_name_changed:
        clear_source_verification(stage)
    if coordinates_changed or stop_type_changed:
        stage.coordinates_verified = False
        stage.coordinate_source = None
        stage.coordinates_verified_at = None
        stage.coordinates_verified_by_id = None
    coordinates_verified_before = stage.coordinates_verified
    if "coordinates_verified" in payload:
        set_stage_coordinate_verification(stage, payload, current_user())
    elif "coordinate_source" in payload and stage.coordinates_verified:
        raise ApiError("Re-verify the coordinates when changing their source.", 400)
    source_changed = set_source_metadata(stage, payload, current_user())
    if (
        stage_name_changed
        or sequence_changed
        or coordinates_changed
        or stop_type_changed
        or source_changed
        or coordinates_verified_before != stage.coordinates_verified
    ):
        mark_pending_review(stage.route)
    db.session.commit()
    return jsonify({"stage": stage.to_dict(
        include_coordinate_metadata=True,
        include_verification_metadata=True,
    )})



@api_bp.delete("/stages/<int:stage_id>")
@roles_required("admin")
def delete_stage(stage_id):
    stage = db.session.get(Stage, stage_id)
    if not stage:
        raise ApiError("Stage not found.", 404)
    mark_pending_review(stage.route)
    db.session.delete(stage)
    db.session.commit()
    return "", 204


@api_bp.get("/fares")
def list_fares():
    query = Fare.query.join(Route).filter(
        Fare.status == "approved",
        Route.status == "approved",
    )
    route_id = request.args.get("route_id")
    if route_id:
        query = query.filter(Fare.route_id == route_id)
    result = paginated(query.order_by(Fare.effective_at.desc()), lambda fare: fare.to_dict())
    return jsonify(result)


@api_bp.post("/routes/<int:route_id>/fares")
@roles_required("admin", "operator")
def create_fare(route_id):
    route = route_or_404(route_id)
    user = current_user()
    if user.role == "operator":
        operator = approved_operator(user)
        if route.operator_id != operator.id:
            raise ApiError("You can only submit fares for your own routes.", 403)
        status = "pending"
    else:
        operator = route.operator
        status = "pending"
    payload = json_object()
    min_fare = integer(payload, "min_fare", minimum=1, maximum=100000)
    max_fare = integer(payload, "max_fare", minimum=1, maximum=100000)
    if max_fare < min_fare:
        raise ApiError("'max_fare' must be greater than or equal to 'min_fare'.", 400)
    fare = Fare(
        route=route,
        operator=operator,
        min_fare=min_fare,
        max_fare=max_fare,
        note=text(payload, "note", required=False, max_length=500, default=""),
        submitted_by_id=user.id,
        status=status,
    )
    source_payload = payload if user.role == "admin" else {
        key: value
        for key, value in payload.items()
        if key != "source_verified"
    }
    set_source_metadata(fare, source_payload, user)
    db.session.add(fare)
    db.session.commit()
    return jsonify({"fare": fare.to_dict(
        include_verification_metadata=user.role == "admin",
    )}), 201


@api_bp.get("/alerts")
def list_alerts():
    query = TravelAlert.query.filter_by(status="live")
    area = request.args.get("area", "").strip()
    if area:
        query = query.filter(TravelAlert.area.ilike(f"%{area}%"))
    return jsonify(paginated(
        query.order_by(TravelAlert.published_at.desc()),
        lambda alert: alert.to_dict(),
    ))


@api_bp.get("/alerts/<int:alert_id>")
def get_alert(alert_id):
    alert = db.session.get(TravelAlert, alert_id)
    if not alert or alert.status != "live":
        raise ApiError("Travel alert not found.", 404)
    return jsonify({"alert": alert.to_dict()})


@api_bp.post("/alerts")
@roles_required("admin", "operator")
def create_alert():
    user = current_user()
    payload = json_object()
    route = None
    operator = None
    status = "live"
    if user.role == "operator":
        operator = approved_operator(user)
        status = "pending"
        route_id = integer(payload, "route_id", minimum=1)
        route = route_or_404(route_id)
        if route.operator_id != operator.id:
            raise ApiError("You can only submit alerts for your own routes.", 403)
    elif payload.get("route_id") is not None:
        route = route_or_404(integer(payload, "route_id", minimum=1))
    severity = choice(payload, "severity", ALERT_SEVERITIES, default="information")
    alert = TravelAlert(
        title=text(payload, "title", max_length=180),
        description=text(payload, "description", max_length=1000),
        area=text(payload, "area", max_length=160),
        severity=severity,
        status=status,
        route=route,
        creator=user,
        published_at=datetime.now(timezone.utc) if status == "live" else None,
    )
    db.session.add(alert)
    db.session.commit()
    return jsonify({"alert": alert.to_dict()}), 201


@api_bp.post("/reports")
@limiter.limit("10 per minute")
@jwt_required(optional=True)
def create_report():
    payload = json_object()
    report_type = choice(payload, "report_type", REPORT_TYPES)
    details = text(payload, "details", max_length=1000)
    if len(details) < 10:
        raise ApiError("'details' must contain at least 10 characters.", 400)
    route = None
    route_id = payload.get("route_id")
    if route_id is not None:
        route = route_or_404(integer(payload, "route_id", minimum=1))
        assert_public_route(route)
    identity = get_jwt_identity()
    user = db.session.get(User, int(identity)) if identity else None
    anonymous = boolean(payload, "anonymous", default=False)
    report = Report(
        report_type=report_type,
        location=text(payload, "location", max_length=160),
        details=details,
        anonymous=anonymous,
        route=route,
        reporter_id=None if anonymous or not user else user.id,
        moderation_status="pending",
    )
    db.session.add(report)
    db.session.commit()
    return jsonify({"report": report.to_dict()}), 201


@api_bp.get("/reports")
@roles_required("passenger", "admin")
def list_reports():
    user = current_user()
    query = Report.query
    if user.role != "admin":
        query = query.filter_by(reporter_id=user.id)
    return jsonify(paginated(query.order_by(Report.created_at.desc()), lambda report: report.to_dict()))


@api_bp.get("/reports/<int:report_id>")
@roles_required("passenger", "admin", "operator")
def get_report(report_id):
    report = db.session.get(Report, report_id)
    if not report:
        raise ApiError("Report not found.", 404)
    assert_report_access(report, current_user())
    return jsonify({"report": report.to_dict()})


@api_bp.delete("/reports/<int:report_id>")
@roles_required("passenger", "admin")
def delete_report(report_id):
    report = db.session.get(Report, report_id)
    if not report:
        raise ApiError("Report not found.", 404)
    user = current_user()
    if user.role != "admin":
        if report.reporter_id != user.id:
            raise ApiError("You can only remove your own reports.", 403)
        if report.moderation_status != "pending":
            raise ApiError("Only reports awaiting review can be withdrawn.", 409)
    db.session.delete(report)
    db.session.commit()
    return "", 204


@api_bp.get("/operating-updates")
def list_operating_updates():
    from safiri_api.models import OperatingUpdate

    query = OperatingUpdate.query.filter_by(status="published")
    route_id = request.args.get("route_id")
    if route_id:
        query = query.filter_by(route_id=route_id)
    return jsonify(paginated(
        query.order_by(OperatingUpdate.published_at.desc()),
        lambda update: update.to_dict(),
    ))


@api_bp.get("/journeys/options")
@jwt_required(optional=True)
def journey_options():
    origin = request.args.get("origin", "").strip()
    destination = request.args.get("destination", "").strip()
    if not origin or not destination:
        raise ApiError("'origin' and 'destination' query parameters are required.", 400)
    if origin.casefold() == destination.casefold():
        raise ApiError("Choose two different places for your journey.", 400)

    routes = public_route_query().order_by(Route.route_number).all()

    def place_position(route, query):
        term = query.casefold()
        places = [route.origin, *(stage.name for stage in route.stages), route.destination]
        return next(
            (
                index
                for index, place in enumerate(places)
                if term in place.casefold() or place.casefold() in term
            ),
            None,
        )

    matches = [
        route for route in routes
        if (origin_position := place_position(route, origin)) is not None
        and (destination_position := place_position(route, destination)) is not None
        and origin_position <= destination_position
    ]
    identity = get_jwt_identity()
    if identity:
        search = JourneySearch(
            user_id=int(identity),
            origin=origin[:120],
            destination=destination[:120],
        )
        db.session.add(search)
        db.session.commit()
    return jsonify({"items": [route.to_dict() for route in matches]})


@api_bp.get("/journey-searches")
@roles_required("passenger")
def list_journey_searches():
    user = current_user()
    query = JourneySearch.query.filter_by(user_id=user.id).order_by(JourneySearch.created_at.desc())
    return jsonify(paginated(query, lambda search: search.to_dict()))


@api_bp.get("/journeys")
@roles_required("passenger")
def list_journeys():
    user = current_user()
    query = Journey.query.filter_by(user_id=user.id).order_by(Journey.created_at.desc())
    return jsonify(paginated(query, lambda journey: journey.to_dict()))


@api_bp.post("/journeys")
@roles_required("passenger")
def create_journey():
    user = current_user()
    payload = json_object()
    route = None
    route_id = payload.get("route_id")
    if route_id is not None:
        route = route_or_404(integer(payload, "route_id", minimum=1))
        assert_public_route(route)
    fare = route.current_fare() if route else None
    journey = Journey(
        user=user,
        route=route,
        origin=text(payload, "origin", max_length=120),
        destination=text(payload, "destination", max_length=120),
        travel_date=parse_iso_datetime(payload.get("travel_date")),
        fare_min=fare.min_fare if fare else None,
        fare_max=fare.max_fare if fare else None,
    )
    if journey.origin.casefold() == journey.destination.casefold():
        raise ApiError("Choose two different places for your journey.", 400)
    db.session.add(journey)
    db.session.commit()
    return jsonify({"journey": journey.to_dict()}), 201


@api_bp.delete("/journeys/<int:journey_id>")
@roles_required("passenger")
def delete_journey(journey_id):
    user = current_user()
    journey = db.session.get(Journey, journey_id)
    if not journey:
        raise ApiError("Journey not found.", 404)
    if journey.user_id != user.id:
        raise ApiError("You can only remove your own journeys.", 403)
    db.session.delete(journey)
    db.session.commit()
    return "", 204


@api_bp.get("/saved-routes")
@roles_required("passenger")
def list_saved_routes():
    user = current_user()
    query = SavedRoute.query.filter_by(user_id=user.id).order_by(SavedRoute.created_at.desc())
    return jsonify(paginated(query, lambda saved: saved.to_dict()))


@api_bp.post("/saved-routes")
@roles_required("passenger")
def create_saved_route():
    user = current_user()
    payload = json_object()
    route = route_or_404(integer(payload, "route_id", minimum=1))
    assert_public_route(route)
    if SavedRoute.query.filter_by(user_id=user.id, route_id=route.id).first():
        raise ApiError("This route is already saved.", 409)
    saved = SavedRoute(user=user, route=route)
    db.session.add(saved)
    db.session.commit()
    return jsonify({"saved_route": saved.to_dict()}), 201


@api_bp.delete("/saved-routes/<int:saved_route_id>")
@roles_required("passenger")
def delete_saved_route(saved_route_id):
    user = current_user()
    saved = db.session.get(SavedRoute, saved_route_id)
    if not saved:
        raise ApiError("Saved route not found.", 404)
    if saved.user_id != user.id:
        raise ApiError("You can only remove your own saved routes.", 403)
    db.session.delete(saved)
    db.session.commit()
    return "", 204
