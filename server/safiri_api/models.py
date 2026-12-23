from datetime import datetime, timezone

from werkzeug.security import check_password_hash, generate_password_hash

from safiri_api.extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(20), unique=True, nullable=False)
    description = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    users = db.relationship(
        "User",
        foreign_keys="User.role",
        back_populates="role_record",
    )


class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        db.CheckConstraint("role IN ('passenger', 'admin', 'operator')", name="ck_users_role"),
    )

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(254), unique=True, index=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.String(20),
        db.ForeignKey("roles.name", name="fk_users_role_roles", ondelete="RESTRICT"),
        nullable=False,
        default="passenger",
    )
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    preferences = db.Column(
        db.JSON,
        nullable=False,
        default=dict,
        server_default=db.text("'{}'"),
    )
    avatar_data = db.Column(db.LargeBinary)
    avatar_mime_type = db.Column(db.String(32))
    avatar_updated_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    role_record = db.relationship(
        "Role",
        foreign_keys=[role],
        back_populates="users",
    )
    operator_profile = db.relationship(
        "Operator",
        foreign_keys="Operator.user_id",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    journeys = db.relationship("Journey", back_populates="user", cascade="all, delete-orphan")
    saved_routes = db.relationship("SavedRoute", back_populates="user", cascade="all, delete-orphan")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        result = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "is_active": self.is_active,
            "preferences": self.preferences or {},
            "has_avatar": self.avatar_data is not None,
            "avatar_updated_at": self.avatar_updated_at.isoformat() if self.avatar_updated_at else None,
            "created_at": self.created_at.isoformat(),
        }
        if self.operator_profile:
            result["operator"] = self.operator_profile.to_dict()
        return result


class Operator(db.Model):
    __tablename__ = "operators"
    __table_args__ = (
        db.CheckConstraint(
            "approval_status IN ('pending', 'approved', 'rejected')",
            name="ck_operators_approval_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    name = db.Column(db.String(160), nullable=False)
    license_number = db.Column(db.String(80), unique=True, nullable=False)
    contact_email = db.Column(db.String(254), nullable=False)
    approval_status = db.Column(db.String(20), nullable=False, default="pending")
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    user = db.relationship("User", foreign_keys=[user_id], back_populates="operator_profile")
    reviewer = db.relationship("User", foreign_keys=[reviewed_by_id])
    routes = db.relationship("Route", back_populates="operator")
    fares = db.relationship("Fare", back_populates="operator")
    operating_updates = db.relationship("OperatingUpdate", back_populates="operator")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "license_number": self.license_number,
            "contact_email": self.contact_email,
            "approval_status": self.approval_status,
            "created_at": self.created_at.isoformat(),
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
        }


class Route(db.Model):
    __tablename__ = "routes"
    __table_args__ = (
        db.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected', 'archived')",
            name="ck_routes_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(180), unique=True, index=True, nullable=False)
    route_number = db.Column(db.String(30), nullable=False)
    name = db.Column(db.String(180), nullable=False)
    origin = db.Column(db.String(120), nullable=False)
    destination = db.Column(db.String(120), nullable=False)
    duration = db.Column(db.String(80), nullable=False, default="Check with operator")
    frequency = db.Column(db.String(80), nullable=False, default="Check with operator")
    operating_hours = db.Column(db.String(120), nullable=False, default="Check with operator")
    note = db.Column(db.String(500), nullable=False, default="")
    status = db.Column(db.String(20), nullable=False, default="pending")
    source_reference = db.Column(db.String(500))
    source_date = db.Column(db.Date)
    source_verified_at = db.Column(db.DateTime(timezone=True))
    source_verified_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
    )
    operator_id = db.Column(db.Integer, db.ForeignKey("operators.id", ondelete="SET NULL"))
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    operator = db.relationship("Operator", back_populates="routes")
    source_verifier = db.relationship("User", foreign_keys=[source_verified_by_id])
    creator = db.relationship("User", foreign_keys=[created_by_id])
    reviewer = db.relationship("User", foreign_keys=[reviewed_by_id])
    stages = db.relationship(
        "Stage",
        back_populates="route",
        cascade="all, delete-orphan",
        order_by="Stage.sequence",
    )
    fares = db.relationship("Fare", back_populates="route", cascade="all, delete-orphan")
    journeys = db.relationship("Journey", back_populates="route")
    saved_by = db.relationship("SavedRoute", back_populates="route", cascade="all, delete-orphan")

    def to_dict(
        self,
        include_stages=True,
        include_fare=True,
        include_coordinate_metadata=False,
        include_verification_metadata=False,
    ):
        result = {
            "id": self.id,
            "slug": self.slug,
            "route_number": self.route_number,
            "name": self.name,
            "origin": self.origin,
            "destination": self.destination,
            "duration": self.duration,
            "frequency": self.frequency,
            "operating_hours": self.operating_hours,
            "note": self.note,
            "status": self.status,
            "source_reference": self.source_reference,
            "source_date": self.source_date.isoformat() if self.source_date else None,
            "source_verified_at": self.source_verified_at.isoformat() if self.source_verified_at else None,
            "verification_status": "verified" if self.source_verified_at else "pending",
            "operator_id": self.operator_id,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }
        if include_stages:
            result["stages"] = [
                stage.to_dict(
                    include_coordinate_metadata=include_coordinate_metadata,
                    include_verification_metadata=include_verification_metadata,
                )
                for stage in self.stages
            ]
        if include_fare:
            fare = self.current_fare()
            result["fare"] = fare.to_dict(
                include_verification_metadata=include_verification_metadata,
            ) if fare else None
        if include_verification_metadata:
            result["source_verified_by_id"] = self.source_verified_by_id
        return result

    def current_fare(self):
        return (
            Fare.query.filter_by(route_id=self.id, status="approved")
            .order_by(Fare.effective_at.desc(), Fare.id.desc())
            .first()
        )


class Stage(db.Model):
    __tablename__ = "stages"
    __table_args__ = (
        db.UniqueConstraint("route_id", "sequence", name="uq_stage_route_sequence"),
        db.CheckConstraint(
            "stop_type IS NULL OR stop_type IN ('matatu_stage', 'bus_stop')",
            name="ck_stages_stop_type",
        ),
        db.CheckConstraint(
            "coordinates_verified = false OR (latitude IS NOT NULL AND longitude IS NOT NULL "
            "AND stop_type IS NOT NULL AND coordinate_source IS NOT NULL "
            "AND coordinates_verified_at IS NOT NULL)",
            name="ck_stages_verified_coordinates",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    sequence = db.Column(db.Integer, nullable=False)
    latitude = db.Column(db.Numeric(9, 6))
    longitude = db.Column(db.Numeric(9, 6))
    stop_type = db.Column(db.String(20))
    coordinates_verified = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=db.false(),
    )
    coordinate_source = db.Column(db.String(300))
    coordinates_verified_at = db.Column(db.DateTime(timezone=True))
    coordinates_verified_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
    )
    source_reference = db.Column(db.String(500))
    source_date = db.Column(db.Date)
    source_verified_at = db.Column(db.DateTime(timezone=True))
    source_verified_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    route = db.relationship("Route", back_populates="stages")
    coordinates_verified_by = db.relationship("User", foreign_keys=[coordinates_verified_by_id])
    source_verifier = db.relationship("User", foreign_keys=[source_verified_by_id])

    def to_dict(
        self,
        include_coordinate_metadata=False,
        include_verification_metadata=False,
    ):
        is_verified = self.coordinates_verified
        result = {
            "id": self.id,
            "route_id": self.route_id,
            "name": self.name,
            "sequence": self.sequence,
            "latitude": float(self.latitude) if self.latitude is not None and (is_verified or include_coordinate_metadata) else None,
            "longitude": float(self.longitude) if self.longitude is not None and (is_verified or include_coordinate_metadata) else None,
            "stop_type": self.stop_type if is_verified or include_coordinate_metadata else None,
            "coordinates_verified": is_verified,
            "source_reference": self.source_reference,
            "source_date": self.source_date.isoformat() if self.source_date else None,
            "source_verified_at": self.source_verified_at.isoformat() if self.source_verified_at else None,
            "verification_status": "verified" if self.source_verified_at else "pending",
        }
        if include_coordinate_metadata:
            result.update({
                "coordinate_source": self.coordinate_source,
                "coordinates_verified_at": self.coordinates_verified_at.isoformat() if self.coordinates_verified_at else None,
                "coordinates_verified_by_id": self.coordinates_verified_by_id,
            })
        if include_verification_metadata:
            result["source_verified_by_id"] = self.source_verified_by_id
        return result


class Fare(db.Model):
    __tablename__ = "fares"
    __table_args__ = (
        db.CheckConstraint("min_fare > 0 AND max_fare >= min_fare", name="ck_fares_range"),
        db.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_fares_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    operator_id = db.Column(db.Integer, db.ForeignKey("operators.id", ondelete="SET NULL"))
    min_fare = db.Column(db.Integer, nullable=False)
    max_fare = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="pending")
    note = db.Column(db.String(500), nullable=False, default="")
    submitted_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    source_reference = db.Column(db.String(500))
    source_date = db.Column(db.Date)
    source_verified_at = db.Column(db.DateTime(timezone=True))
    source_verified_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
    )
    effective_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    reviewed_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    route = db.relationship("Route", back_populates="fares")
    operator = db.relationship("Operator", back_populates="fares")
    submitter = db.relationship("User", foreign_keys=[submitted_by_id])
    reviewer = db.relationship("User", foreign_keys=[reviewed_by_id])
    source_verifier = db.relationship("User", foreign_keys=[source_verified_by_id])

    def to_dict(self, include_verification_metadata=False):
        result = {
            "id": self.id,
            "route_id": self.route_id,
            "operator_id": self.operator_id,
            "min_fare": self.min_fare,
            "max_fare": self.max_fare,
            "currency": "KES",
            "status": self.status,
            "note": self.note,
            "source_reference": self.source_reference,
            "source_date": self.source_date.isoformat() if self.source_date else None,
            "source_verified_at": self.source_verified_at.isoformat() if self.source_verified_at else None,
            "verification_status": "verified" if self.source_verified_at else "pending",
            "effective_at": self.effective_at.isoformat(),
            "created_at": self.created_at.isoformat(),
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
        }
        if include_verification_metadata:
            result["source_verified_by_id"] = self.source_verified_by_id
        return result


class TravelAlert(db.Model):
    __tablename__ = "travel_alerts"
    __table_args__ = (
        db.CheckConstraint(
            "severity IN ('information', 'moderate', 'high')",
            name="ck_travel_alerts_severity",
        ),
        db.CheckConstraint(
            "status IN ('draft', 'pending', 'live', 'archived')",
            name="ck_travel_alerts_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(180), nullable=False)
    description = db.Column(db.String(1000), nullable=False)
    area = db.Column(db.String(160), nullable=False)
    severity = db.Column(db.String(20), nullable=False, default="information")
    status = db.Column(db.String(20), nullable=False, default="pending")
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"))
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    published_at = db.Column(db.DateTime(timezone=True))
    reviewed_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    route = db.relationship("Route")
    creator = db.relationship("User", foreign_keys=[created_by_id])
    reviewer = db.relationship("User", foreign_keys=[reviewed_by_id])

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "area": self.area,
            "severity": self.severity,
            "status": self.status,
            "route_id": self.route_id,
            "route_name": self.route.name if self.route else None,
            "published_at": self.published_at.isoformat() if self.published_at else None,
            "created_at": self.created_at.isoformat(),
        }


class Report(db.Model):
    __tablename__ = "reports"
    __table_args__ = (
        db.CheckConstraint(
            "moderation_status IN ('pending', 'in_review', 'resolved', 'rejected')",
            name="ck_reports_moderation_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    report_type = db.Column(db.String(40), nullable=False)
    location = db.Column(db.String(160), nullable=False)
    details = db.Column(db.String(1000), nullable=False)
    anonymous = db.Column(db.Boolean, nullable=False, default=False)
    moderation_status = db.Column(db.String(24), nullable=False, default="pending")
    operator_response = db.Column(db.String(1000))
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"), index=True)
    reporter_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    moderator_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    route = db.relationship("Route")
    reporter = db.relationship("User", foreign_keys=[reporter_id])
    moderator = db.relationship("User", foreign_keys=[moderator_id])

    def to_dict(self):
        return {
            "id": self.id,
            "report_type": self.report_type,
            "location": self.location,
            "details": self.details,
            "anonymous": self.anonymous,
            "moderation_status": self.moderation_status,
            "operator_response": self.operator_response,
            "route_id": self.route_id,
            "route_name": self.route.name if self.route else None,
            "reporter_name": self.reporter.name if self.reporter and not self.anonymous else "Anonymous",
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class OperatingUpdate(db.Model):
    __tablename__ = "operating_updates"
    __table_args__ = (
        db.CheckConstraint(
            "status IN ('pending', 'published', 'rejected')",
            name="ck_operating_updates_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    operator_id = db.Column(db.Integer, db.ForeignKey("operators.id", ondelete="CASCADE"), nullable=False, index=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"), index=True)
    title = db.Column(db.String(180), nullable=False)
    details = db.Column(db.String(1000), nullable=False)
    service_hours = db.Column(db.String(120))
    status = db.Column(db.String(20), nullable=False, default="pending")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at = db.Column(db.DateTime(timezone=True))
    published_at = db.Column(db.DateTime(timezone=True))

    operator = db.relationship("Operator", back_populates="operating_updates")
    route = db.relationship("Route")
    reviewer = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "operator_id": self.operator_id,
            "route_id": self.route_id,
            "route_name": self.route.name if self.route else None,
            "title": self.title,
            "details": self.details,
            "service_hours": self.service_hours,
            "status": self.status,
            "created_at": self.created_at.isoformat(),
            "published_at": self.published_at.isoformat() if self.published_at else None,
        }


class RouteSubmission(db.Model):
    __tablename__ = "route_submissions"
    __table_args__ = (
        db.CheckConstraint(
            "submission_type IN ('create', 'update')",
            name="ck_route_submissions_type",
        ),
        db.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_route_submissions_status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    operator_id = db.Column(db.Integer, db.ForeignKey("operators.id", ondelete="CASCADE"), nullable=False, index=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"))
    submission_type = db.Column(db.String(20), nullable=False, default="update")
    changes = db.Column(db.JSON, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="pending")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at = db.Column(db.DateTime(timezone=True))
    review_note = db.Column(db.String(500))

    operator = db.relationship("Operator")
    route = db.relationship("Route")
    reviewer = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "operator_id": self.operator_id,
            "route_id": self.route_id,
            "route_name": self.route.name if self.route else None,
            "submission_type": self.submission_type,
            "changes": self.changes,
            "status": self.status,
            "created_at": self.created_at.isoformat(),
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "review_note": self.review_note,
        }


class Journey(db.Model):
    __tablename__ = "journeys"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"))
    origin = db.Column(db.String(120), nullable=False)
    destination = db.Column(db.String(120), nullable=False)
    travel_date = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    fare_min = db.Column(db.Integer)
    fare_max = db.Column(db.Integer)
    status = db.Column(db.String(20), nullable=False, default="planned")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    user = db.relationship("User", back_populates="journeys")
    route = db.relationship("Route", back_populates="journeys")

    def to_dict(self):
        return {
            "id": self.id,
            "route_id": self.route_id,
            "route_name": self.route.name if self.route else None,
            "origin": self.origin,
            "destination": self.destination,
            "travel_date": self.travel_date.isoformat(),
            "fare_min": self.fare_min,
            "fare_max": self.fare_max,
            "status": self.status,
            "created_at": self.created_at.isoformat(),
        }


class SavedRoute(db.Model):
    __tablename__ = "saved_routes"
    __table_args__ = (db.UniqueConstraint("user_id", "route_id", name="uq_saved_route_user_route"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    route_id = db.Column(db.Integer, db.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    user = db.relationship("User", back_populates="saved_routes")
    route = db.relationship("Route", back_populates="saved_by")

    def to_dict(self):
        return {
            "id": self.id,
            "route_id": self.route_id,
            "route": self.route.to_dict() if self.route else None,
            "created_at": self.created_at.isoformat(),
        }


class JourneySearch(db.Model):
    __tablename__ = "journey_searches"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)
    origin = db.Column(db.String(120), nullable=False)
    destination = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "origin": self.origin,
            "destination": self.destination,
            "created_at": self.created_at.isoformat(),
        }


class RevokedSession(db.Model):
    __tablename__ = "revoked_sessions"

    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.String(80), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    revoked_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
