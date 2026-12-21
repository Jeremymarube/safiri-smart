from safiri_api import db
from safiri_api.models import Fare, Operator, Report, Route, Stage, User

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


def test_seed_demo_keeps_illustrative_routes_and_fares_unpublished(app, monkeypatch):
    monkeypatch.delenv("BOOTSTRAP_ADMIN_EMAIL", raising=False)
    monkeypatch.delenv("BOOTSTRAP_ADMIN_PASSWORD", raising=False)

    result = app.test_cli_runner().invoke(args=["seed-demo"])

    assert result.exit_code == 0
    assert Route.query.count() == 6
    assert all(route.status == "pending" for route in Route.query.all())
    assert Fare.query.count() == 6
    assert all(fare.status == "pending" for fare in Fare.query.all())
    assert Operator.query.count() == 1
    assert all(not operator.user.is_active for operator in Operator.query.all())
    client = app.test_client()
    assert client.get("/api/v1/routes").json["items"] == []
    assert client.get("/api/v1/fares").json["items"] == []
