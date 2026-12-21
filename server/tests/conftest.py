import pytest

from safiri_api import create_app, db


@pytest.fixture
def app():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-secret-key-that-is-long-enough",
        "JWT_SECRET_KEY": "test-jwt-secret-key-that-is-long-enough",
        "SQLALCHEMY_DATABASE_URI": "sqlite://",
        "JWT_COOKIE_SECURE": False,
        "RATELIMIT_ENABLED": False,
    })
    with app.app_context():
        db.create_all()
        from safiri_api.models import Role

        db.session.add_all([
            Role(name="passenger", description="Passenger account"),
            Role(name="admin", description="Administrator account"),
            Role(name="operator", description="Transport operator account"),
        ])
        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def make_user(app):
    def create(name, email, role="passenger", active=True):
        from safiri_api.models import User

        user = User(name=name, email=email, role=role, is_active=active)
        user.set_password("secure-test-password")
        db.session.add(user)
        db.session.commit()
        return user

    return create


def login(client, email, password="secure-test-password"):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    csrf_cookie = client.get_cookie("csrf_access_token")
    assert csrf_cookie is not None
    return csrf_cookie.value


def csrf_headers(token):
    return {"X-CSRF-TOKEN": token}
