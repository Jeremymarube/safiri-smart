from flask import Blueprint, jsonify
from sqlalchemy import case

from safiri_api.errors import ApiError
from safiri_api.models import (
    Fare,
    Journey,
    JourneySearch,
    OperatingUpdate,
    Operator,
    Report,
    Route,
    RouteSubmission,
    SavedRoute,
    TravelAlert,
    User,
    utc_now,
)
from safiri_api.security import current_user, roles_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/v1/dashboards")


def display_time(value):
    if not value:
        return "—"
    return value.strftime("%d %b %Y, %H:%M")


def display_fare(fare):
    if not fare:
        return "Unverified"
    if fare.min_fare == fare.max_fare:
        return f"KSh {fare.min_fare}"
    return f"KSh {fare.min_fare}–{fare.max_fare}"


def report_status(status):
    return {
        "pending": "Needs review",
        "in_review": "In progress",
        "resolved": "Resolved",
        "rejected": "Rejected",
    }.get(status, status.title())


def overview(role, stats, activity_title, activity):
    return {
        "title": {
            "passenger": "Your journeys, made easier.",
            "admin": "Platform overview",
            "operator": "Your operator workspace",
        }[role],
        "intro": {
            "passenger": "Here’s what’s happening across your regular Nairobi routes today.",
            "admin": "Here’s how SafiriSmart is doing across Nairobi today.",
            "operator": "Your latest service and passenger activity.",
        }[role],
        "stats": stats,
        "activity_title": activity_title,
        "activity": activity,
    }


def passenger_dashboard(user):
    now = utc_now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    journeys = Journey.query.filter_by(user_id=user.id).order_by(Journey.created_at.desc()).limit(12).all()
    saved_routes = SavedRoute.query.filter_by(user_id=user.id).order_by(SavedRoute.created_at.desc()).limit(12).all()
    alerts = TravelAlert.query.filter_by(status="live").order_by(TravelAlert.published_at.desc()).limit(5).all()
    reports = Report.query.filter_by(reporter_id=user.id).order_by(Report.created_at.desc()).limit(12).all()
    searches = JourneySearch.query.filter_by(user_id=user.id).order_by(JourneySearch.created_at.desc()).limit(12).all()
    recent_journeys = Journey.query.filter_by(user_id=user.id).filter(Journey.created_at >= month_start).count()
    resolved_reports = Report.query.filter_by(reporter_id=user.id, moderation_status="resolved").count()
    recent_alerts = [
        {
            "title": alert.title,
            "detail": alert.area,
            "time": display_time(alert.published_at or alert.created_at),
            "icon": "warning",
        }
        for alert in alerts[:3]
    ]
    return {
        "role": "passenger",
        "user": user.to_dict(),
        "overview": overview("passenger", [
            {"label": "Journeys this month", "value": recent_journeys, "note": "Recorded in your account", "icon": "route"},
            {"label": "Saved routes", "value": SavedRoute.query.filter_by(user_id=user.id).count(), "note": "Your frequent journeys", "icon": "bookmark"},
            {"label": "Active travel alerts", "value": TravelAlert.query.filter_by(status="live").count(), "note": "Community updates", "icon": "bell"},
            {"label": "Reports resolved", "value": resolved_reports, "note": "Community reports closed", "icon": "check"},
        ], "Latest travel updates", recent_alerts),
        "tables": {
            "journeys": [
                {
                    "journey": f"{journey.origin} → {journey.destination}",
                    "date": display_time(journey.travel_date),
                    "fare": f"KSh {journey.fare_min}–{journey.fare_max}" if journey.fare_min is not None else "Unverified",
                    "status": journey.status.title(),
                    "journey_id": journey.id,
                    "route_id": journey.route_id,
                }
                for journey in journeys
            ],
            "saved": [
                {
                    "route": saved.route.name,
                    "stages": " · ".join(stage.name for stage in saved.route.stages),
                    "fare": display_fare(saved.route.current_fare()),
                    "updated": display_time(saved.created_at),
                    "saved_route_id": saved.id,
                    "route_id": saved.route_id,
                    "route_slug": saved.route.slug,
                }
                for saved in saved_routes
            ],
            "alerts": [
                {
                    "alert": alert.title,
                    "route": alert.route.name if alert.route else alert.area,
                    "time": display_time(alert.published_at or alert.created_at),
                    "status": alert.severity.title(),
                    "alert_id": alert.id,
                }
                for alert in alerts
            ],
            "searches": [
                {
                    "journey": f"{search.origin} → {search.destination}",
                    "searched": display_time(search.created_at),
                    "options": "Search again",
                    "fare": "View options",
                    "search_id": search.id,
                }
                for search in searches
            ],
            "reports": [
                {
                    "issue": report.report_type.replace("_", " ").title(),
                    "location": report.location,
                    "details": report.details,
                    "submitted": display_time(report.created_at),
                    "status": report_status(report.moderation_status),
                    "report_id": report.id,
                }
                for report in reports
            ],
        },
    }


def admin_dashboard(user):
    routes = Route.query.order_by(
        case((Route.status == "pending", 0), else_=1),
        Route.created_at.desc(),
    ).limit(20).all()
    fares = Fare.query.order_by(
        case((Fare.status == "pending", 0), else_=1),
        Fare.created_at.desc(),
    ).limit(20).all()
    operators = Operator.query.order_by(
        case((Operator.approval_status == "pending", 0), else_=1),
        Operator.created_at.desc(),
    ).limit(20).all()
    reports = Report.query.order_by(Report.created_at.desc()).limit(20).all()
    alerts = TravelAlert.query.order_by(TravelAlert.created_at.desc()).limit(20).all()
    users = User.query.order_by(User.created_at.desc()).limit(20).all()
    pending_operators = Operator.query.filter_by(approval_status="pending").count()
    pending_routes = Route.query.filter_by(status="pending").count()
    pending_route_submissions = RouteSubmission.query.filter_by(status="pending").count()
    pending_fares = Fare.query.filter_by(status="pending").count()
    pending_reports = Report.query.filter_by(moderation_status="pending").count()
    active_routes = Route.query.filter_by(status="approved").count()
    active_users = User.query.filter_by(is_active=True).count()
    resolved_reports = Report.query.filter_by(moderation_status="resolved").count()
    activity = []
    for fare in fares:
        if fare.status == "pending":
            activity.append({
                "title": f"Fare update · {fare.route.name}",
                "detail": f"Submitted by {fare.operator.name if fare.operator else 'an operator'} · Awaiting review",
                "time": display_time(fare.created_at),
                "icon": "wallet",
            })
            break
    for route in routes:
        if route.status == "pending":
            activity.append({
                "title": f"Route listing · {route.route_number} · {route.name}",
                "detail": "Awaiting administrator review",
                "time": display_time(route.created_at),
                "icon": "map",
            })
            break
    pending_submission = RouteSubmission.query.filter_by(status="pending").order_by(
        RouteSubmission.created_at.desc()
    ).first()
    if pending_submission:
        activity.append({
            "title": (
                f"Route update · {pending_submission.route.route_number}"
                if pending_submission.route
                else f"New route submission · {pending_submission.id}"
            ),
            "detail": f"Submitted by {pending_submission.operator.name} · Awaiting review",
            "time": display_time(pending_submission.created_at),
            "icon": "map",
        })
    for report in reports:
        if report.moderation_status == "pending":
            activity.append({
                "title": f"Passenger report · {report.location}",
                "detail": report.details,
                "time": display_time(report.created_at),
                "icon": "flag",
            })
            break
    for operator in operators:
        if operator.approval_status == "pending":
            activity.append({
                "title": f"Operator verification · {operator.name}",
                "detail": "Operator profile awaiting review",
                "time": display_time(operator.created_at),
                "icon": "bus",
            })
            break
    analytics_rows = [
        {"metric": "Registered users", "thisWeek": active_users, "lastWeek": "—", "change": "Live"},
        {"metric": "Active routes", "thisWeek": active_routes, "lastWeek": "—", "change": "Live"},
        {"metric": "Reports resolved", "thisWeek": resolved_reports, "lastWeek": "—", "change": "Live"},
    ]
    return {
        "role": "admin",
        "user": user.to_dict(),
        "overview": overview("admin", [
            {"label": "Registered users", "value": active_users, "note": "Active accounts", "icon": "users"},
            {"label": "Active routes", "value": active_routes, "note": "Publicly approved listings", "icon": "map"},
            {"label": "New operator sign-ups", "value": pending_operators, "note": "Awaiting administrator approval", "icon": "bus"},
            {"label": "Routes awaiting review", "value": pending_routes, "note": "Pending route listings", "icon": "map"},
            {"label": "Route updates to review", "value": pending_route_submissions, "note": "Operator route changes", "icon": "send"},
            {"label": "Reports to review", "value": pending_reports, "note": "Awaiting moderation", "icon": "flag"},
            {"label": "Fare submissions", "value": pending_fares, "note": "Awaiting verification", "icon": "wallet"},
        ], "Needs your attention", activity),
        "tables": {
            "users": [
                {"name": account.name, "email": account.email, "joined": display_time(account.created_at), "status": "Active" if account.is_active else "Suspended", "user_id": account.id}
                for account in users
            ],
            "routes": [
                {
                    "route": f"{route.route_number} · {route.name}",
                    "stages": f"{len(route.stages)} stages",
                    "operator": route.operator.name if route.operator else "Unassigned",
                    "status": route.status.replace("_", " ").title(),
                    "route_id": route.id,
                    "source_reference": route.source_reference,
                    "source_date": route.source_date.isoformat() if route.source_date else "",
                    "verification_status": (
                        "Verified"
                        if route.source_verified_at
                        and route.stages
                        and all(stage.source_verified_at for stage in route.stages)
                        else "Pending verification"
                    ),
                }
                for route in routes
            ],
            "submissions": [
                {
                    "submission": (
                        submission.route.name
                        if submission.route
                        else f"New route #{submission.id}"
                    ),
                    "type": submission.submission_type.title(),
                    "operator": submission.operator.name,
                    "submitted": display_time(submission.created_at),
                    "status": submission.status.title(),
                    "submission_id": submission.id,
                    "route_id": submission.route_id,
                }
                for submission in RouteSubmission.query.order_by(
                    case((RouteSubmission.status == "pending", 0), else_=1),
                    RouteSubmission.created_at.desc(),
                ).limit(20).all()
            ],
            "fares": [
                {
                    "route": fare.route.name,
                    "operator": fare.operator.name if fare.operator else "SafiriSmart",
                    "fare": display_fare(fare),
                    "submitted": display_time(fare.created_at),
                    "status": fare.status.title(),
                    "fare_id": fare.id,
                    "min_fare": fare.min_fare,
                    "max_fare": fare.max_fare,
                    "note": fare.note,
                    "source_reference": fare.source_reference,
                    "source_date": fare.source_date.isoformat() if fare.source_date else "",
                    "verification_status": "Verified" if fare.source_verified_at else "Pending verification",
                }
                for fare in fares
            ],
            "operators": [
                {"operator": operator.name, "routes": f"{len(operator.routes)} routes", "contact": operator.contact_email, "status": operator.approval_status.title(), "operator_id": operator.id}
                for operator in operators
            ],
            "reports": [
                {"issue": report.report_type.replace("_", " ").title(), "location": report.location, "reporter": report.reporter.name if report.reporter and not report.anonymous else "Anonymous", "submitted": display_time(report.created_at), "status": report_status(report.moderation_status), "report_id": report.id}
                for report in reports
            ],
            "alerts": [
                {"alert": alert.title, "area": alert.area, "published": display_time(alert.published_at or alert.created_at), "status": alert.status.title(), "alert_id": alert.id}
                for alert in alerts
            ],
            "analytics": analytics_rows,
        },
    }


def operator_dashboard(user):
    profile = user.operator_profile
    if not profile:
        raise ApiError("This account has no transport operator profile.", 403)
    if profile.approval_status != "approved":
        return {
            "role": "operator",
            "user": user.to_dict(),
            "operator_status": profile.approval_status,
            "message": "Your operator profile is awaiting administrator approval.",
            "overview": overview("operator", [
                {"label": "Active routes", "value": 0, "note": "Available after approval", "icon": "map"},
                {"label": "Fare updates", "value": 0, "note": "Available after approval", "icon": "wallet"},
                {"label": "Passenger reports", "value": 0, "note": "Available after approval", "icon": "flag"},
                {"label": "Route views", "value": 0, "note": "Available after approval", "icon": "chart"},
            ], "Operator approval", []),
            "tables": {key: [] for key in ("routes", "fares", "operations", "reports", "submissions")},
        }
    routes = Route.query.filter_by(operator_id=profile.id).order_by(Route.created_at.desc()).limit(20).all()
    fares = Fare.query.filter_by(operator_id=profile.id).order_by(Fare.created_at.desc()).limit(20).all()
    updates = OperatingUpdate.query.filter_by(operator_id=profile.id).order_by(OperatingUpdate.created_at.desc()).limit(20).all()
    reports = Report.query.join(Route).filter(Route.operator_id == profile.id).order_by(Report.created_at.desc()).limit(20).all()
    submissions = RouteSubmission.query.filter_by(operator_id=profile.id).order_by(RouteSubmission.created_at.desc()).limit(20).all()
    pending_fares = Fare.query.filter_by(operator_id=profile.id, status="pending").count()
    pending_reports = Report.query.join(Route).filter(Route.operator_id == profile.id, Report.moderation_status == "pending").count()
    activity = []
    if fares:
        fare = fares[0]
        activity.append({"title": "Latest fare update", "detail": f"{fare.route.name} · {display_fare(fare)}", "time": display_time(fare.created_at), "icon": "wallet"})
    if reports:
        report = reports[0]
        activity.append({"title": f"Passenger report · {report.location}", "detail": report.details, "time": display_time(report.created_at), "icon": "flag"})
    if submissions:
        submission = submissions[0]
        activity.append({"title": "Route submission", "detail": submission.route.name if submission.route else "New route proposal", "time": display_time(submission.created_at), "icon": "check"})
    return {
        "role": "operator",
        "user": user.to_dict(),
        "operator_status": profile.approval_status,
        "overview": overview("operator", [
            {"label": "Active routes", "value": Route.query.filter_by(operator_id=profile.id, status="approved").count(), "note": "Publicly approved listings", "icon": "map"},
            {"label": "Fare updates", "value": pending_fares, "note": "Awaiting verification", "icon": "wallet"},
            {"label": "Passenger reports", "value": pending_reports, "note": "Awaiting response", "icon": "flag"},
            {"label": "Route views", "value": "—", "note": "Analytics coming soon", "icon": "chart"},
        ], "Recent operator activity", activity),
        "tables": {
            "routes": [
                {"route": f"{route.route_number} · {route.name}", "stages": f"{len(route.stages)} stages", "service": route.operating_hours, "status": route.status.title(), "route_id": route.id}
                for route in routes
            ],
            "fares": [
                {"route": fare.route.name, "currentFare": display_fare(fare.route.current_fare()), "proposedFare": display_fare(fare), "submitted": display_time(fare.created_at), "status": fare.status.replace("_", " ").title(), "fare_id": fare.id, "route_id": fare.route_id}
                for fare in fares
            ],
            "operations": [
                {"item": update.title, "route": update.route.name if update.route else "All routes", "updated": display_time(update.created_at), "status": update.status.title(), "update_id": update.id}
                for update in updates
            ],
            "reports": [
                {"issue": report.report_type.replace("_", " ").title(), "route": report.route.name, "received": display_time(report.created_at), "status": "Needs response" if not report.operator_response else "In progress", "report_id": report.id}
                for report in reports
            ],
            "submissions": [
                {"submission": submission.route.name if submission.route else "New route proposal", "type": submission.submission_type.title(), "sent": display_time(submission.created_at), "status": submission.status.title(), "submission_id": submission.id}
                for submission in submissions
            ],
        },
    }


@dashboard_bp.get("/<string:role>")
@roles_required("passenger", "admin", "operator")
def get_dashboard(role):
    if role not in {"passenger", "admin", "operator"}:
        raise ApiError("Dashboard role not found.", 404)
    user = current_user()
    if user.role != role:
        raise ApiError("You do not have permission to access this dashboard.", 403)
    if role == "passenger":
        data = passenger_dashboard(user)
    elif role == "admin":
        data = admin_dashboard(user)
    else:
        data = operator_dashboard(user)
    return jsonify(data)
