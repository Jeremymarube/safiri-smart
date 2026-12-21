import os
from secrets import token_urlsafe

import click
from flask import current_app

from safiri_api.extensions import db
from safiri_api.models import Fare, Operator, Route, Stage, User
from safiri_api.validation import EMAIL_PATTERN

NAIROBI_ROUTES = [
    {
        "slug": "cbd-westlands",
        "route_number": "SAMPLE-001",
        "name": "Illustrative sample: CBD to Westlands",
        "origin": "Kencom",
        "destination": "Westlands",
        "fare": (50, 80),
        "stages": ["Kencom", "University Way", "Museum Hill", "Chiromo", "Westlands"],
        "duration": "25–40 min",
        "frequency": "Every 5–10 min",
        "operating_hours": "Approx. 5:30 am – 10:00 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
    {
        "slug": "cbd-karen",
        "route_number": "SAMPLE-002",
        "name": "Illustrative sample: CBD to Karen",
        "origin": "Railways",
        "destination": "Karen",
        "fare": (80, 150),
        "stages": ["Railways", "Ngong Road", "Yaya Centre", "The Junction", "Karen"],
        "duration": "45–70 min",
        "frequency": "Every 10–20 min",
        "operating_hours": "Approx. 5:30 am – 9:00 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
    {
        "slug": "cbd-thika",
        "route_number": "SAMPLE-003",
        "name": "Illustrative sample: CBD to Thika",
        "origin": "Riverview",
        "destination": "Thika",
        "fare": (100, 180),
        "stages": ["Riverview", "Ngara", "Pangani", "Kasarani", "Ruiru", "Thika"],
        "duration": "60–100 min",
        "frequency": "Every 8–15 min",
        "operating_hours": "Approx. 5:00 am – 9:30 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
    {
        "slug": "cbd-rongai",
        "route_number": "SAMPLE-004",
        "name": "Illustrative sample: CBD to Rongai",
        "origin": "Railways",
        "destination": "Rongai",
        "fare": (80, 150),
        "stages": ["Railways", "Mbagathi Way", "Bomas of Kenya", "Galleria", "Rongai"],
        "duration": "45–75 min",
        "frequency": "Every 5–15 min",
        "operating_hours": "Approx. 5:00 am – 10:00 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
    {
        "slug": "cbd-umoja",
        "route_number": "SAMPLE-005",
        "name": "Illustrative sample: CBD to Umoja",
        "origin": "Tom Mboya Street",
        "destination": "Umoja",
        "fare": (50, 100),
        "stages": ["Tom Mboya Street", "Jogoo Road", "Donholm", "Umoja"],
        "duration": "35–60 min",
        "frequency": "Every 5–12 min",
        "operating_hours": "Approx. 5:30 am – 10:00 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
    {
        "slug": "cbd-kikuyu",
        "route_number": "SAMPLE-006",
        "name": "Illustrative sample: CBD to Kikuyu",
        "origin": "Koja",
        "destination": "Kikuyu",
        "fare": (70, 130),
        "stages": ["Koja", "University Way", "Uthiru", "Kinoo", "Kikuyu"],
        "duration": "40–70 min",
        "frequency": "Every 10–20 min",
        "operating_hours": "Approx. 5:30 am – 9:00 pm",
        "note": "Illustrative sample only. Stops, route number, fares and operating details are unverified and are not travel guidance.",
    },
]


def register_seed_command(app):
    @app.cli.command("seed-demo")
    def seed_demo():
        created_routes = 0
        created_fares = 0
        for data in NAIROBI_ROUTES:
            route = Route.query.filter_by(slug=data["slug"]).first()
            if route is None:
                route = Route(
                    slug=data["slug"],
                    route_number=data["route_number"],
                    name=data["name"],
                    origin=data["origin"],
                    destination=data["destination"],
                    duration=data["duration"],
                    frequency=data["frequency"],
                    operating_hours=data["operating_hours"],
                    note=data["note"],
                    status="pending",
                )
                route.stages = [
                    Stage(name=name, sequence=index)
                    for index, name in enumerate(data["stages"], start=1)
                ]
                db.session.add(route)
                created_routes += 1
            else:
                route.route_number = data["route_number"]
                route.name = data["name"]
                route.origin = data["origin"]
                route.destination = data["destination"]
                route.duration = data["duration"]
                route.frequency = data["frequency"]
                route.operating_hours = data["operating_hours"]
                route.note = data["note"]
                route.status = "pending"
                route.operator = None
                route.stages = [
                    Stage(name=name, sequence=index)
                    for index, name in enumerate(data["stages"], start=1)
                ]
            for existing_fare in route.fares:
                existing_fare.status = "pending"
                existing_fare.note = "Illustrative estimate only. This fare is unverified and is not travel guidance."
            fare = Fare.query.filter_by(route_id=route.id).order_by(Fare.created_at.desc()).first()
            if fare is None:
                db.session.add(Fare(
                    route=route,
                    min_fare=data["fare"][0],
                    max_fare=data["fare"][1],
                    status="pending",
                    note="Illustrative estimate only. This fare is unverified and is not travel guidance.",
                ))
                created_fares += 1
            else:
                fare.min_fare, fare.max_fare = data["fare"]
                fare.status = "pending"
                fare.note = "Illustrative estimate only. This fare is unverified and is not travel guidance."

        sample_operator_email = "demo-operator@example.invalid"
        sample_operator_user = User.query.filter_by(email=sample_operator_email).first()
        created_sample_operator = sample_operator_user is None
        if sample_operator_user is None:
            sample_operator_user = User(
                name="Illustrative sample operator (disabled)",
                email=sample_operator_email,
                role="operator",
                is_active=False,
            )
            sample_operator_user.set_password(token_urlsafe(48))
            sample_operator_user.operator_profile = Operator(
                name="Illustrative sample operator",
                license_number="SAMPLE-ONLY-NOT-REAL",
                contact_email=sample_operator_email,
                approval_status="pending",
            )
            db.session.add(sample_operator_user)
        else:
            sample_operator_user.is_active = False
            sample_operator_user.role = "operator"
            if not sample_operator_user.operator_profile:
                sample_operator_user.operator_profile = Operator(
                    name="Illustrative sample operator",
                    license_number="SAMPLE-ONLY-NOT-REAL",
                    contact_email=sample_operator_email,
                    approval_status="pending",
                )
            else:
                sample_operator_user.operator_profile.approval_status = "pending"

        admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
        admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
        if bool(admin_email) != bool(admin_password):
            raise click.ClickException(
                "Set both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD, or neither."
            )
        if admin_email and not EMAIL_PATTERN.match(admin_email):
            raise click.ClickException("BOOTSTRAP_ADMIN_EMAIL must be a valid email address.")
        if admin_email and admin_password:
            admin = User.query.filter_by(email=admin_email).first()
            if admin is None:
                if len(admin_password) < 12:
                    raise click.ClickException(
                        "BOOTSTRAP_ADMIN_PASSWORD must contain at least 12 characters."
                    )
                admin = User(
                    name="SafiriSmart Administrator",
                    email=admin_email,
                    role="admin",
                    is_active=True,
                )
                admin.set_password(admin_password)
                db.session.add(admin)
            elif admin.role != "admin":
                raise click.ClickException(
                    "BOOTSTRAP_ADMIN_EMAIL already belongs to a non-admin account."
                )
        db.session.commit()
        click.echo(
            f"Seed complete: {created_routes} illustrative routes and {created_fares} "
            f"illustrative fares added as pending; sample operator "
            f"{'created' if created_sample_operator else 'already present'} (disabled)."
        )
        if not admin_email or not admin_password:
            current_app.logger.info(
                "No bootstrap admin was created; set BOOTSTRAP_ADMIN_EMAIL and "
                "BOOTSTRAP_ADMIN_PASSWORD before seeding to create one."
            )

    @app.cli.command("create-admin")
    @click.option("--name", prompt="Administrator name")
    @click.option("--email", prompt="Administrator email")
    @click.password_option(prompt="Administrator password", confirmation_prompt=True)
    def create_admin(name, email, password):
        normalized_email = email.strip().lower()
        if not EMAIL_PATTERN.match(normalized_email):
            raise click.ClickException("Enter a valid administrator email address.")
        if not name.strip() or len(name.strip()) > 120:
            raise click.ClickException("Administrator name must contain 1 to 120 characters.")
        if len(password) < 12:
            raise click.ClickException("Administrator password must contain at least 12 characters.")
        if User.query.filter_by(email=normalized_email).first():
            raise click.ClickException("An account with that email address already exists.")

        user = User(
            name=name.strip(),
            email=normalized_email,
            role="admin",
            is_active=True,
        )
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        click.echo("Administrator account created.")
