from datetime import date

import click
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError, ProgrammingError

from safiri_api.extensions import db
from safiri_api.models import (
    Journey,
    OperatingUpdate,
    Report,
    Role,
    Route,
    RouteSubmission,
    SavedRoute,
    Stage,
    TravelAlert,
    User,
)
from safiri_api.provenance import clear_source_verification
from safiri_api.validation import EMAIL_PATTERN

SAMPLE_ROUTE_SLUGS = {
    "cbd-westlands",
    "cbd-karen",
    "cbd-thika",
    "cbd-rongai",
    "cbd-umoja",
    "cbd-kikuyu",
}
SAMPLE_ROUTE_NUMBERS = {f"SAMPLE-{number:03}" for number in range(1, 7)}
SAMPLE_OPERATOR_EMAIL = "demo-operator@example.invalid"
SAMPLE_OPERATOR_NAME = "Illustrative sample operator"
SAMPLE_OPERATOR_LICENSE = "SAMPLE-ONLY-NOT-REAL"
SAMPLE_FARE_NOTE = (
    "Illustrative estimate only. This fare is unverified and is not travel guidance."
)
HISTORICAL_SOURCE = "https://digitalmatatus.com/data/GTFS_FEED_2019.zip"
HISTORICAL_SOURCE_DATE = date(2019, 5, 30)
HISTORICAL_CANDIDATES = (
    {
        "slug": "historical-digital-matatus-2019-11a",
        "route_number": "11A",
        "name": "Odeon-Aga Khan-Highridge",
        "stages": [
            "Highridge/Kwa Mosque/Mwisho",
            "Nish Raaj Estate",
            "Nish Raaj Estate/Kusi Lane",
            "Amani Plaza",
            "Coca Cola Depot",
            "Nakumatt Stage",
            "Arya Girls' Secondary School",
            "Doctor's Park",
            "Aga Khan Hospital Entrance",
            "Aga Khan Hospital Stage",
            "Aga Khan Hospital Stage 2",
            "3rd Parklands Avenue/Aga Kan Hospital Junction",
            "2nd Parklands Avenue",
            "Aga Khan Academy",
            "Stima Plaza",
            "Jamhuri High School",
            "Ngara",
            "Globe",
            "Odeon",
        ],
    },
    {
        "slug": "historical-digital-matatus-2019-23w",
        "route_number": "23W",
        "name": "Nation Building-Museum Hill-Graffins College-Westlands",
        "stages": [
            "Westlands Terminal",
            "Mpaka road",
            "Grafins College",
            "Aga Khan hospital",
            "Kobil/K1",
            "Parklands Sports Club",
            "Red Ruby",
            "Museum",
            "Shirika House",
            "Globe",
            "Koja",
        ],
    },
    {
        "slug": "historical-digital-matatus-2019-45k",
        "route_number": "45K",
        "name": "Odeon-Pangani-Roysabu-Githurai-KU",
        "stages": [
            "KU",
            "Kahawa Sukari",
            "Kahawa Wendani",
            "Githurai",
            "Car Wash",
            "Roysambu Footbridge",
            "Stadium",
            "Safari Park",
            "Garden City/Homeland Inn",
            "Roasters",
            "Allsops",
            "Drive In",
            "KCA/Survey",
            "Utalii",
            "Muthaiga",
            "Pangani/Muthaiga Footbridge",
            "Guru Nanak",
            "Desai",
            "Ngara Stage",
            "Koja",
            "Odeon",
        ],
    },
)


def has_user_references(user_id):
    for table in db.metadata.tables.values():
        for column in table.columns:
            references_user = any(
                foreign_key.column.table.name == "users"
                and foreign_key.column.name == "id"
                for foreign_key in column.foreign_keys
            )
            if not references_user:
                continue
            if table.name == "operators" and column.name == "user_id":
                continue
            if db.session.execute(
                select(column).where(column == user_id).limit(1)
            ).first():
                return True
    return False


def route_has_user_data(route_id):
    route = db.session.get(Route, route_id)

    if route is None:
        return False

    has_genuine_fare = any(
        fare.note != SAMPLE_FARE_NOTE
        or fare.operator_id is not None
        or fare.submitted_by_id is not None
        or fare.reviewed_by_id is not None
        or fare.source_reference is not None
        or fare.source_verified_at is not None
        for fare in route.fares
    )

    return any((
        route.operator_id,
        has_genuine_fare,
        Journey.query.filter_by(route_id=route_id).first(),
        SavedRoute.query.filter_by(route_id=route_id).first(),
        RouteSubmission.query.filter_by(route_id=route_id).first(),
        OperatingUpdate.query.filter_by(route_id=route_id).first(),
        Report.query.filter_by(route_id=route_id).first(),
        TravelAlert.query.filter_by(route_id=route_id).first(),
    ))


def register_cli_commands(app):
    @app.cli.command("import-historical-route-candidates")
    def import_historical_route_candidates():
        created = 0
        skipped = 0
        for candidate in HISTORICAL_CANDIDATES:
            if Route.query.filter_by(slug=candidate["slug"]).first():
                skipped += 1
                continue
            route = Route(
                slug=candidate["slug"],
                route_number=candidate["route_number"],
                name=candidate["name"],
                origin=candidate["stages"][0],
                destination=candidate["stages"][-1],
                note=(
                    "Historical Digital Matatus 2019 GTFS candidate only. "
                    "Current operation, stage sequence, and service details are pending "
                    "verification; this is not current travel guidance."
                ),
                source_reference=HISTORICAL_SOURCE,
                source_date=HISTORICAL_SOURCE_DATE,
                status="pending",
            )
            route.stages = [
                Stage(
                    name=name,
                    sequence=sequence,
                    source_reference=HISTORICAL_SOURCE,
                    source_date=HISTORICAL_SOURCE_DATE,
                )
                for sequence, name in enumerate(candidate["stages"], start=1)
            ]
            db.session.add(route)
            created += 1

        db.session.commit()
        click.echo(
            f"Historical candidate import complete: {created} routes added as pending "
            f"verification; {skipped} existing route slugs left unchanged. "
            "No fares, operators, or coordinates were added."
        )

    @app.cli.command("remove-sample-data")
    def remove_sample_data():
        sample_routes = Route.query.filter(
            db.or_(
                Route.slug.in_(SAMPLE_ROUTE_SLUGS),
                Route.route_number.in_(SAMPLE_ROUTE_NUMBERS),
                Route.name.startswith("Illustrative sample:"),
            )
        ).all()
        removed_routes = 0
        archived_routes = 0
        removed_fares = 0

        for route in sample_routes:
            if route_has_user_data(route.id):
                route.status = "archived"
                route.route_number = "Archived"
                route.name = "Archived legacy sample route"
                route.origin = "Unavailable"
                route.destination = "Unavailable"
                route.duration = "Not verified"
                route.frequency = "Not verified"
                route.operating_hours = "Not verified"
                route.note = "Archived legacy sample listing; not current service information."
                clear_source_verification(route)
                route.stages.clear()
                archived_routes += 1
                for fare in route.fares:
                    if fare.note == SAMPLE_FARE_NOTE:
                        db.session.delete(fare)
                        removed_fares += 1
                continue

            removed_fares += len(route.fares)
            db.session.delete(route)
            removed_routes += 1

        db.session.flush()
        sample_user = User.query.filter_by(email=SAMPLE_OPERATOR_EMAIL).first()
        removed_operator = False
        if (
            sample_user
            and not sample_user.is_active
            and sample_user.operator_profile
            and sample_user.operator_profile.name == SAMPLE_OPERATOR_NAME
            and sample_user.operator_profile.license_number == SAMPLE_OPERATOR_LICENSE
        ):
            operator = sample_user.operator_profile
            has_operator_data = any((
                Route.query.filter_by(operator_id=operator.id).first(),
                db.session.query(OperatingUpdate.id).filter_by(operator_id=operator.id).first(),
                RouteSubmission.query.filter_by(operator_id=operator.id).first(),
            ))
            if not has_operator_data and not has_user_references(sample_user.id):
                db.session.delete(sample_user)
                removed_operator = True

        db.session.commit()
        click.echo(
            "Sample cleanup complete: "
            f"{removed_routes} route records removed, "
            f"{archived_routes} retained as archived history, "
            f"{removed_fares} sample fare records removed, "
            f"sample operator account {'removed' if removed_operator else 'not removed'}."
        )

    @app.cli.command("create-admin")
    def create_admin():
        try:
            admin_role = Role.query.filter_by(name="admin").first()
        except (OperationalError, ProgrammingError):
            db.session.rollback()
            raise click.ClickException(
                "The database is unavailable or not migrated. Start PostgreSQL and run "
                "'flask --app wsgi:app db upgrade' before creating an administrator."
            ) from None
        if admin_role is None:
            raise click.ClickException(
                "The admin role is missing. Run 'flask --app wsgi:app db upgrade' first."
            )

        name = click.prompt("Administrator full name", type=str).strip()
        if not name or len(name) > 120:
            raise click.ClickException("Full name must contain 1 to 120 characters.")

        normalized_email = click.prompt("Administrator email", type=str).strip().lower()
        if len(normalized_email) > 254 or not EMAIL_PATTERN.fullmatch(normalized_email):
            raise click.ClickException("Enter a valid administrator email address.")

        try:
            existing_user = User.query.filter(
                db.func.lower(User.email) == normalized_email
            ).first()
        except (OperationalError, ProgrammingError):
            db.session.rollback()
            raise click.ClickException(
                "The database is unavailable or not migrated. Start PostgreSQL and run "
                "'flask --app wsgi:app db upgrade' before creating an administrator."
            ) from None
        if existing_user:
            raise click.ClickException("An account with that email address already exists.")

        password = click.prompt(
            "Administrator password",
            hide_input=True,
            confirmation_prompt=True,
            type=str,
        )
        if not 12 <= len(password) <= 128:
            raise click.ClickException("Password must contain 12 to 128 characters.")
        if password != password.strip():
            raise click.ClickException("Password must not start or end with whitespace.")

        user = User(
            name=name,
            email=normalized_email,
            role=admin_role.name,
            is_active=True,
        )
        user.set_password(password)
        db.session.add(user)
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            raise click.ClickException(
                "An account with that email address already exists or conflicts with a database constraint."
            ) from None
        except (OperationalError, ProgrammingError):
            db.session.rollback()
            raise click.ClickException(
                "The administrator could not be saved. Check that PostgreSQL is running "
                "and the database migrations are current."
            ) from None
        click.echo("Administrator account created.")
