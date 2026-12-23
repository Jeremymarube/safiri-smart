from safiri_api.models import Fare, Operator, Route, Stage, User


def test_create_admin_interactively_creates_hashed_admin(app):
    password = "a-strong-admin-password"
    result = app.test_cli_runner().invoke(
        args=["create-admin"],
        input=f"Safiri Admin\nADMIN@example.test\n{password}\n{password}\n",
    )

    assert result.exit_code == 0, result.output
    assert "Administrator account created." in result.output
    assert password not in result.output

    admin = User.query.filter_by(email="admin@example.test").one()
    assert admin.name == "Safiri Admin"
    assert admin.role == "admin"
    assert admin.is_active is True
    assert admin.password_hash != password
    assert admin.check_password(password)


def test_create_admin_rejects_duplicate_email_without_prompting_for_password(
    app, make_user
):
    make_user("Existing User", "existing@example.test")

    result = app.test_cli_runner().invoke(
        args=["create-admin"],
        input="Another Admin\nEXISTING@example.test\n",
    )

    assert result.exit_code != 0
    assert "An account with that email address already exists." in result.output
    assert "Administrator password:" not in result.output
    assert User.query.filter_by(email="existing@example.test").count() == 1


def test_create_admin_validates_email_and_password_length(app):
    invalid_email = app.test_cli_runner().invoke(
        args=["create-admin"],
        input="Safiri Admin\nnot-an-email\n",
    )
    assert invalid_email.exit_code != 0
    assert "Enter a valid administrator email address." in invalid_email.output

    short_password = app.test_cli_runner().invoke(
        args=["create-admin"],
        input="Safiri Admin\nadmin@example.test\ntiny-pass\ntiny-pass\n",
    )
    assert short_password.exit_code != 0
    assert "Password must contain 12 to 128 characters." in short_password.output
    assert User.query.filter_by(email="admin@example.test").first() is None


def test_historical_candidates_import_is_pending_and_idempotent(app):
    runner = app.test_cli_runner()

    first_import = runner.invoke(args=["import-historical-route-candidates"])

    assert first_import.exit_code == 0, first_import.output
    assert Route.query.count() == 3
    assert Stage.query.count() == 51
    assert Fare.query.count() == 0
    assert Operator.query.count() == 0
    routes = Route.query.order_by(Route.route_number).all()
    assert {route.route_number for route in routes} == {"11A", "23W", "45K"}
    assert all(route.status == "pending" for route in routes)
    assert all(route.source_reference and route.source_date for route in routes)
    assert all(route.source_verified_at is None for route in routes)
    assert all(stage.source_verified_at is None for route in routes for stage in route.stages)
    assert all(stage.latitude is None and stage.longitude is None for stage in Stage.query.all())

    repeated_import = runner.invoke(args=["import-historical-route-candidates"])

    assert repeated_import.exit_code == 0, repeated_import.output
    assert Route.query.count() == 3
    assert "0 routes added" in repeated_import.output
