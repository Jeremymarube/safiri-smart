from io import BytesIO

from PIL import Image
import pytest
from sqlalchemy.exc import OperationalError, ProgrammingError

from safiri_api import db
from safiri_api.models import (
    Fare,
    Operator,
    Report,
    Route,
    RouteSubmission,
    SavedRoute,
    Stage,
    User,
)

from conftest import csrf_headers, login


def test_api_root_describes_service(client):
    response = client.get("/")

    assert response.status_code == 200
    assert response.json == {
        "service": "safiri-smart-api",
        "status": "ok",
        "health": "/health",
        "api_base": "/api/v1",
    }


def test_operator_registration_is_hashed_and_pending(client):
    response = client.post("/api/v1/auth/register", json={
        "name": "Transit Team",
        "email": "operator@example.test",
        "password": "secure-test-password",
        "role": "operator",
        "operator_name": "Transit Team",
        "license_number": "LIC-001",
    })

    assert response.status_code == 201
    user = User.query.filter_by(email="operator@example.test").one()
    assert user.password_hash != "secure-test-password"
    assert user.check_password("secure-test-password")
    assert user.operator_profile.approval_status == "pending"


def test_public_registration_cannot_create_admin(client):
    response = client.post("/api/v1/auth/register", json={
        "name": "Public Admin",
        "email": "public-admin@example.test",
        "password": "secure-test-password",
        "role": "admin",
    })

    assert response.status_code == 400
    assert User.query.filter_by(email="public-admin@example.test").first() is None


@pytest.mark.parametrize("database_error", [OperationalError, ProgrammingError])
def test_login_reports_database_unavailable_without_exposing_driver_error(
    app, client, monkeypatch, caplog, database_error
):
    class UnavailableUserQuery:
        def filter_by(self, **_filters):
            raise database_error("SELECT users", {}, RuntimeError("private db detail"))

    monkeypatch.setattr(User, "query", UnavailableUserQuery())

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "passenger@example.test", "password": "test-password"},
    )

    assert response.status_code == 503
    assert "database" in response.json["message"].lower()
    assert "private db detail" not in response.json["message"]
    assert "private db detail" in caplog.text


def test_admin_dashboard_surfaces_pending_operator_route_and_fare_reviews(
    client, make_user
):
    admin = make_user("Admin User", "admin@example.test", role="admin")
    operator_user = make_user("Operator User", "operator@example.test", role="operator")
    operator = Operator(
        name="Transit Operator",
        license_number="LIC-REVIEW-001",
        contact_email="operator@example.test",
    )
    operator_user.operator_profile = operator
    route = Route(
        slug="review-route",
        route_number="R-1",
        name="Review Route",
        origin="Origin",
        destination="Destination",
        status="pending",
    )
    db.session.add(route)
    db.session.flush()
    db.session.add(Fare(
        route_id=route.id,
        min_fare=50,
        max_fare=80,
        status="pending",
    ))
    db.session.add(RouteSubmission(
        operator=operator,
        route=route,
        submission_type="update",
        changes={"name": "Updated route"},
    ))
    db.session.commit()

    login(client, admin.email)
    response = client.get("/api/v1/dashboards/admin")

    assert response.status_code == 200
    stats = {
        item["label"]: item["value"]
        for item in response.json["overview"]["stats"]
    }
    assert stats["New operator sign-ups"] == 1
    assert stats["Routes awaiting review"] == 1
    assert stats["Route updates to review"] == 1
    assert stats["Fare submissions"] == 1
    assert response.json["tables"]["operators"][0]["status"] == "Pending"
    assert response.json["tables"]["routes"][0]["status"] == "Pending"
    assert response.json["tables"]["routes"][0]["verification_status"] == "Pending verification"
    assert response.json["tables"]["fares"][0]["status"] == "Pending"
    assert response.json["tables"]["submissions"][0]["status"] == "Pending"


def test_role_enforcement_and_logout_revokes_session(client, make_user):
    make_user("Passenger", "passenger@example.test")
    login(client, "passenger@example.test")

    forbidden = client.get("/api/v1/admin/analytics")
    assert forbidden.status_code == 403
    refresh_csrf = client.get_cookie("csrf_refresh_token")
    refreshed = client.post(
        "/api/v1/auth/refresh",
        headers=csrf_headers(refresh_csrf.value),
    )
    assert refreshed.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 200

    access_csrf = client.get_cookie("csrf_access_token")
    logged_out = client.post(
        "/api/v1/auth/logout",
        headers=csrf_headers(access_csrf.value),
    )
    assert logged_out.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


def test_authenticated_user_can_update_profile_and_password(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    response = client.patch(
        "/api/v1/auth/me",
        json={
            "name": "Updated Passenger",
            "current_password": "secure-test-password",
            "password": "a-different-secure-password",
        },
        headers=csrf_headers(token),
    )

    assert response.status_code == 200
    assert response.json["user"]["name"] == "Updated Passenger"
    assert user.check_password("a-different-secure-password")


def test_profile_password_update_requires_current_password(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    response = client.patch(
        "/api/v1/auth/me",
        json={
            "current_password": "incorrect-password",
            "password": "a-different-secure-password",
        },
        headers=csrf_headers(token),
    )

    assert response.status_code == 401
    assert user.check_password("secure-test-password")


def test_profile_picture_upload_preview_and_remove(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    image_buffer = BytesIO()
    Image.new("RGB", (2, 2), color="navy").save(image_buffer, format="PNG")
    png = image_buffer.getvalue()

    uploaded = client.post(
        "/api/v1/auth/me/avatar",
        data={"avatar": (BytesIO(png), "profile.png", "image/png")},
        headers=csrf_headers(token),
    )

    assert uploaded.status_code == 200
    assert uploaded.json["user"]["has_avatar"] is True
    image = client.get("/api/v1/auth/me/avatar")
    assert image.status_code == 200
    assert image.mimetype == "image/png"
    assert image.data == png

    removed = client.delete(
        "/api/v1/auth/me/avatar",
        headers=csrf_headers(token),
    )
    assert removed.status_code == 204
    assert client.get("/api/v1/auth/me/avatar").status_code == 404
    assert user.avatar_data is None


def test_profile_picture_rejects_invalid_image_data(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    response = client.post(
        "/api/v1/auth/me/avatar",
        data={"avatar": (BytesIO(b"not a png"), "profile.png", "image/png")},
        headers=csrf_headers(token),
    )

    assert response.status_code == 400
    assert user.avatar_data is None


def test_profile_picture_rejects_files_over_one_megabyte(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    oversized_png = b"\x89PNG\r\n\x1a\n" + b"x" * (1024 * 1024)
    response = client.post(
        "/api/v1/auth/me/avatar",
        data={"avatar": (BytesIO(oversized_png), "profile.png", "image/png")},
        headers=csrf_headers(token),
    )

    assert response.status_code == 400
    assert user.avatar_data is None


def test_notification_preferences_are_validated_and_persisted(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    response = client.patch(
        "/api/v1/auth/me/preferences",
        json={"travel_alerts": False, "service_updates": True},
        headers=csrf_headers(token),
    )

    assert response.status_code == 200
    assert response.json["preferences"]["travel_alerts"] is False
    assert response.json["preferences"]["service_updates"] is True

    invalid = client.patch(
        "/api/v1/auth/me/preferences",
        json={"travel_alerts": "no"},
        headers=csrf_headers(token),
    )
    assert invalid.status_code == 400
    assert user.preferences["travel_alerts"] is False


def test_account_deactivation_checks_password_and_revokes_session(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    response = client.post(
        "/api/v1/auth/me/deactivate",
        json={
            "current_password": "secure-test-password",
            "confirmation": "DEACTIVATE",
        },
        headers=csrf_headers(token),
    )

    assert response.status_code == 200
    assert user.is_active is False
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.post(
        "/api/v1/auth/login",
        json={"email": user.email, "password": "secure-test-password"},
    ).status_code == 403


def test_account_deletion_requires_confirmation_and_removes_user(client, make_user):
    user = make_user("Passenger", "passenger@example.test")
    token = login(client, user.email)
    invalid_password = client.post(
        "/api/v1/auth/me/delete",
        json={
            "current_password": "incorrect-password",
            "confirmation": "DELETE",
        },
        headers=csrf_headers(token),
    )
    assert invalid_password.status_code == 401

    denied = client.post(
        "/api/v1/auth/me/delete",
        json={
            "current_password": "secure-test-password",
            "confirmation": "REMOVE",
        },
        headers=csrf_headers(token),
    )
    assert denied.status_code == 400

    deleted = client.post(
        "/api/v1/auth/me/delete",
        json={
            "current_password": "secure-test-password",
            "confirmation": "DELETE",
        },
        headers=csrf_headers(token),
    )
    assert deleted.status_code == 200
    assert User.query.filter_by(email=user.email).first() is None


def test_admin_cannot_remove_own_account_through_self_service(client, make_user):
    admin = make_user("Admin", "admin@example.test", "admin")
    token = login(client, admin.email)

    for action, confirmation in (("deactivate", "DEACTIVATE"), ("delete", "DELETE")):
        response = client.post(
            f"/api/v1/auth/me/{action}",
            json={
                "current_password": "secure-test-password",
                "confirmation": confirmation,
            },
            headers=csrf_headers(token),
        )
        assert response.status_code == 409

    assert admin.is_active is True
    assert User.query.filter_by(email=admin.email).first() is admin


def test_operator_must_be_approved_and_cannot_submit_for_another_operator(
    app, client, make_user
):
    pending_user = make_user("Pending", "pending@example.test", "operator")
    approved_user = make_user("Approved", "approved@example.test", "operator")
    outsider_user = make_user("Outsider", "outsider@example.test", "operator")
    pending_profile = Operator(
        user=pending_user,
        name="Pending Transit",
        license_number="LIC-PENDING",
        contact_email="pending@example.test",
        approval_status="pending",
    )
    db.session.add(pending_profile)
    approved_profile = Operator(
        user=approved_user,
        name="Approved Transit",
        license_number="LIC-APPROVED",
        contact_email="approved@example.test",
        approval_status="approved",
    )
    db.session.add(approved_profile)
    outsider_profile = Operator(
        user=outsider_user,
        name="Other Transit",
        license_number="LIC-OTHER",
        contact_email="outsider@example.test",
        approval_status="approved",
    )
    db.session.add(outsider_profile)
    route = Route(
        slug="other-route",
        route_number="9",
        name="Other route",
        origin="CBD",
        destination="Eastlands",
        operator=outsider_profile,
        status="approved",
    )
    db.session.add(route)
    db.session.commit()

    login(client, pending_user.email)
    assert client.get("/api/v1/operator/routes").status_code == 403

    token = login(client, approved_user.email)
    response = client.post(
        "/api/v1/operator/fare-updates",
        json={"route_id": route.id, "min_fare": 50, "max_fare": 80},
        headers=csrf_headers(token),
    )
    assert response.status_code == 403


def test_admin_route_submission_appends_stages_sequentially(client, make_user):
    operator_user = make_user("Operator", "operator@example.test", "operator")
    admin_user = make_user("Admin", "admin@example.test", "admin")
    operator = Operator(
        user=operator_user,
        name="Transit",
        license_number="LIC-123",
        contact_email=operator_user.email,
        approval_status="approved",
    )
    route = Route(
        slug="central-west",
        route_number="12",
        name="Central to West",
        origin="Central",
        destination="West",
        operator=operator,
        status="approved",
    )
    route.stages = [
        Stage(name="Central", sequence=1),
        Stage(name="Market", sequence=2),
    ]
    from safiri_api.models import RouteSubmission

    submission = RouteSubmission(
        operator=operator,
        route=route,
        submission_type="update",
        changes={"stages": ["Park", "West"]},
    )
    db.session.add_all([operator, route, submission])
    db.session.commit()
    submission_id = submission.id

    token = login(client, admin_user.email)
    response = client.patch(
        f"/api/v1/admin/route-submissions/{submission_id}/review",
        json={"status": "approved"},
        headers=csrf_headers(token),
    )

    assert response.status_code == 200
    from safiri_api.models import Route as RouteModel

    saved_route = db.session.get(RouteModel, route.id)
    assert [(stage.name, stage.sequence) for stage in saved_route.stages] == [
        ("Central", 1),
        ("Market", 2),
        ("Park", 3),
        ("West", 4),
    ]
    assert saved_route.status == "pending"


def test_report_visibility_and_admin_moderation(client, make_user):
    reporter = make_user("Reporter", "reporter@example.test")
    other_passenger = make_user("Other passenger", "other@example.test")
    admin = make_user("Admin", "admin@example.test", "admin")
    token = login(client, reporter.email)
    response = client.post("/api/v1/reports", json={
        "report_type": "safety",
        "location": "Museum Hill",
        "details": "A clear report with enough detail.",
        "anonymous": False,
    }, headers=csrf_headers(token))
    assert response.status_code == 201
    report_id = response.json["report"]["id"]
    report = db.session.get(Report, report_id)
    assert report.reporter_id == reporter.id

    login(client, other_passenger.email)
    assert client.get(f"/api/v1/reports/{report_id}").status_code == 403

    token = login(client, admin.email)
    moderated = client.patch(
        f"/api/v1/admin/reports/{report_id}",
        json={"moderation_status": "resolved"},
        headers=csrf_headers(token),
    )
    assert moderated.status_code == 200
    assert moderated.json["report"]["moderation_status"] == "resolved"


def test_fractional_integer_input_returns_validation_error(client, make_user):
    admin = make_user("Admin", "admin@example.test", "admin")
    route = Route(
        slug="integer-check",
        route_number="88",
        name="Integer check",
        origin="Central",
        destination="West",
        status="approved",
    )
    db.session.add(route)
    db.session.commit()
    token = login(client, admin.email)

    response = client.post(
        f"/api/v1/routes/{route.id}/stages",
        json={"name": "Market", "sequence": 1.5},
        headers=csrf_headers(token),
    )

    assert response.status_code == 400
    assert "integer" in response.json["message"]


def test_admin_can_add_update_and_clear_stage_coordinates(client, make_user):
    admin = make_user("Admin", "admin@example.test", "admin")
    route = Route(
        slug="coordinate-check",
        route_number="SAMPLE-COORD",
        name="Coordinate check",
        origin="Central",
        destination="West",
        status="approved",
    )
    db.session.add(route)
    db.session.commit()
    token = login(client, admin.email)
    admin_route = client.get(f"/api/v1/admin/routes/{route.id}")
    assert admin_route.status_code == 200
    assert admin_route.json["route"]["id"] == route.id

    created = client.post(
        f"/api/v1/routes/{route.id}/stages",
        json={"name": "Market", "sequence": 1, "latitude": -1.2864, "longitude": 36.8172},
        headers=csrf_headers(token),
    )
    assert created.status_code == 201
    stage_id = created.json["stage"]["id"]
    assert created.json["stage"]["latitude"] == -1.2864
    duplicate = client.post(
        f"/api/v1/routes/{route.id}/stages",
        json={"name": "Duplicate", "sequence": 1},
        headers=csrf_headers(token),
    )
    assert duplicate.status_code == 409

    invalid_clear = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={"latitude": None},
        headers=csrf_headers(token),
    )
    assert invalid_clear.status_code == 400

    cleared = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={"latitude": None, "longitude": None},
        headers=csrf_headers(token),
    )
    assert cleared.status_code == 200
    assert cleared.json["stage"]["latitude"] is None
    assert cleared.json["stage"]["longitude"] is None


def test_route_and_fare_approval_requires_provenance_and_changes_return_to_review(
    client, make_user
):
    admin = make_user("Admin", "admin@example.test", "admin")
    route = Route(
        slug="provenance-route",
        route_number="P-1",
        name="Provenance route",
        origin="Origin",
        destination="Destination",
        status="pending",
    )
    route.stages = [Stage(name="Verified stage", sequence=1)]
    db.session.add(route)
    db.session.commit()
    token = login(client, admin.email)

    route_review = f"/api/v1/admin/routes/{route.id}/review"
    blocked_route = client.patch(
        route_review,
        json={"status": "approved"},
        headers=csrf_headers(token),
    )
    assert blocked_route.status_code == 409

    route_source = {
        "source_reference": "https://transit.example.test/route",
        "source_date": "2025-01-15",
        "source_verified": True,
    }
    updated_route = client.patch(
        f"/api/v1/routes/{route.id}",
        json=route_source,
        headers=csrf_headers(token),
    )
    assert updated_route.status_code == 200
    stage_id = route.stages[0].id
    updated_stage = client.patch(
        f"/api/v1/stages/{stage_id}",
        json=route_source,
        headers=csrf_headers(token),
    )
    assert updated_stage.status_code == 200
    approved_route = client.patch(
        route_review,
        json={"status": "approved"},
        headers=csrf_headers(token),
    )
    assert approved_route.status_code == 200

    changed_stage = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={"name": "Changed stage"},
        headers=csrf_headers(token),
    )
    assert changed_stage.status_code == 200
    assert route.status == "pending"
    assert route.stages[0].source_verified_at is None

    fare_response = client.post(
        f"/api/v1/routes/{route.id}/fares",
        json={
            "min_fare": 40,
            "max_fare": 60,
            **route_source,
        },
        headers=csrf_headers(token),
    )
    assert fare_response.status_code == 201
    fare_id = fare_response.json["fare"]["id"]
    fare_review = client.patch(
        f"/api/v1/admin/fares/{fare_id}/review",
        json={"status": "approved"},
        headers=csrf_headers(token),
    )
    assert fare_review.status_code == 200

    changed_fare = client.patch(
        f"/api/v1/admin/fares/{fare_id}",
        json={"min_fare": 50, "max_fare": 70},
        headers=csrf_headers(token),
    )
    assert changed_fare.status_code == 200
    assert changed_fare.json["fare"]["status"] == "pending"
    assert changed_fare.json["fare"]["verification_status"] == "pending"


def test_public_route_coordinates_require_admin_verification(client, make_user):
    admin = make_user("Admin", "admin@example.test", "admin")
    route = Route(
        slug="verified-map-route",
        route_number="VERIFIED-MAP",
        name="Verified map route",
        origin="Origin",
        destination="Destination",
        status="approved",
    )
    db.session.add(route)
    db.session.commit()
    token = login(client, admin.email)

    created = client.post(
        f"/api/v1/routes/{route.id}/stages",
        json={
            "name": "Verified stop",
            "sequence": 1,
            "latitude": -1.2864,
            "longitude": 36.8172,
            "stop_type": "matatu_stage",
        },
        headers=csrf_headers(token),
    )
    assert created.status_code == 201
    stage_id = created.json["stage"]["id"]

    missing_source = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={"coordinates_verified": True, "stop_type": "matatu_stage"},
        headers=csrf_headers(token),
    )
    assert missing_source.status_code == 400

    verified = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={
            "coordinates_verified": True,
            "stop_type": "matatu_stage",
            "coordinate_source": "Official operator stop reference",
            "source_reference": "https://transit.example.test/route",
            "source_date": "2025-01-15",
            "source_verified": True,
        },
        headers=csrf_headers(token),
    )
    assert verified.status_code == 200
    route_verified = client.patch(
        f"/api/v1/routes/{route.id}",
        json={
            "source_reference": "https://transit.example.test/route",
            "source_date": "2025-01-15",
            "source_verified": True,
        },
        headers=csrf_headers(token),
    )
    assert route_verified.status_code == 200
    approved = client.patch(
        f"/api/v1/admin/routes/{route.id}/review",
        json={"status": "approved"},
        headers=csrf_headers(token),
    )
    assert approved.status_code == 200
    public_stage = client.get(f"/api/v1/routes/{route.id}/stages").json["items"][0]
    assert public_stage["latitude"] == -1.2864
    assert public_stage["stop_type"] == "matatu_stage"
    assert public_stage["coordinates_verified"] is True

    changed = client.patch(
        f"/api/v1/stages/{stage_id}",
        json={"latitude": -1.3, "longitude": 36.8172},
        headers=csrf_headers(token),
    )
    assert changed.status_code == 200
    assert changed.json["stage"]["coordinates_verified"] is False
    assert route.status == "pending"
    assert client.get(f"/api/v1/routes/{route.id}/stages").status_code == 404


def test_sample_cleanup_removes_only_known_unreferenced_demo_records(app):
    route = Route(
        slug="cbd-westlands",
        route_number="SAMPLE-001",
        name="Illustrative sample: CBD to Westlands",
        origin="Kencom",
        destination="Westlands",
        status="pending",
    )
    route.stages = [Stage(name="Kencom", sequence=1)]
    route.fares = [Fare(
        min_fare=50,
        max_fare=80,
        status="pending",
        note="Illustrative estimate only. This fare is unverified and is not travel guidance.",
    )]
    retained_route = Route(
        slug="verified-route",
        route_number="12",
        name="Verified route",
        origin="Origin",
        destination="Destination",
    )
    sample_user = User(
        name="Illustrative sample operator (disabled)",
        email="demo-operator@example.invalid",
        role="operator",
        is_active=False,
    )
    sample_user.set_password("not-a-real-operator-password")
    sample_user.operator_profile = Operator(
        name="Illustrative sample operator",
        license_number="SAMPLE-ONLY-NOT-REAL",
        contact_email="demo-operator@example.invalid",
        approval_status="pending",
    )
    db.session.add_all([route, retained_route, sample_user])
    db.session.commit()

    result = app.test_cli_runner().invoke(args=["remove-sample-data"])

    assert result.exit_code == 0, result.output
    assert Route.query.filter_by(slug="cbd-westlands").first() is None
    assert Route.query.filter_by(slug="verified-route").first() is retained_route
    assert Fare.query.count() == 0
    assert User.query.filter_by(email="demo-operator@example.invalid").first() is None


def test_sample_cleanup_archives_routes_referenced_by_saved_routes(app, make_user):
    user = make_user("Passenger", "passenger@example.test")
    route = Route(
        slug="cbd-karen",
        route_number="SAMPLE-002",
        name="Illustrative sample: CBD to Karen",
        origin="Railways",
        destination="Karen",
        status="pending",
    )
    route.stages = [Stage(name="Fake sample stage", sequence=1)]
    route.fares = [Fare(
        min_fare=50,
        max_fare=80,
        status="approved",
        note="Illustrative estimate only. This fare is unverified and is not travel guidance.",
    )]
    db.session.add(route)
    db.session.flush()
    saved_route = SavedRoute(user_id=user.id, route_id=route.id)
    db.session.add(saved_route)
    db.session.commit()
    route_id = route.id

    result = app.test_cli_runner().invoke(args=["remove-sample-data"])

    assert result.exit_code == 0, result.output
    retained_route = db.session.get(Route, route_id)
    assert retained_route.status == "archived"
    assert retained_route.name == "Archived legacy sample route"
    assert Stage.query.filter_by(route_id=route_id).count() == 0
    assert Fare.query.filter_by(route_id=route_id).count() == 0
    assert SavedRoute.query.filter_by(user_id=user.id, route_id=route_id).one()
def test_sample_cleanup_preserves_genuine_fares(app, make_user):
    user = make_user("Fare Contributor", "fare@example.test")

    route = Route(
        slug="cbd-thika",
        route_number="SAMPLE-003",
        name="Illustrative sample: CBD to Thika",
        origin="CBD",
        destination="Thika",
        status="pending",
    )

    route.fares = [
        Fare(
            min_fare=50,
            max_fare=80,
            status="pending",
            note="Illustrative estimate only. This fare is unverified and is not travel guidance.",
        ),
        Fare(
            min_fare=100,
            max_fare=150,
            status="pending",
            note="Passenger-submitted fare information",
            submitted_by_id=user.id,
        ),
    ]

    db.session.add(route)
    db.session.commit()

    route_id = route.id

    result = app.test_cli_runner().invoke(args=["remove-sample-data"])

    assert result.exit_code == 0, result.output

    retained_route = db.session.get(Route, route_id)
    assert retained_route is not None
    assert retained_route.status == "archived"

    fares = Fare.query.filter_by(route_id=route_id).all()

    assert len(fares) == 1
    assert fares[0].note == "Passenger-submitted fare information"
    assert fares[0].submitted_by_id == user.id