import re
from datetime import date, datetime, timezone

from flask import request

from safiri_api.errors import ApiError

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def json_object():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ApiError("Request body must be a JSON object.", 400)
    return payload


def text(payload, key, required=True, max_length=500, default=None):
    value = payload.get(key)
    if value is None or value == "":
        if required:
            raise ApiError(f"'{key}' is required.", 400)
        return default
    if not isinstance(value, str):
        raise ApiError(f"'{key}' must be text.", 400)
    value = value.strip()
    if not value and required:
        raise ApiError(f"'{key}' cannot be empty.", 400)
    if len(value) > max_length:
        raise ApiError(f"'{key}' must be at most {max_length} characters.", 400)
    return value


def email_address(payload, key="email"):
    value = text(payload, key, max_length=254).lower()
    if not EMAIL_PATTERN.match(value):
        raise ApiError("Enter a valid email address.", 400)
    return value


def integer(payload, key, required=True, minimum=0, maximum=None, default=None):
    value = payload.get(key)
    if value is None or value == "":
        if required:
            raise ApiError(f"'{key}' is required.", 400)
        return default
    if isinstance(value, bool):
        raise ApiError(f"'{key}' must be an integer.", 400)
    if isinstance(value, float) and not value.is_integer():
        raise ApiError(f"'{key}' must be an integer.", 400)
    try:
        result = int(value)
    except (TypeError, ValueError):
        raise ApiError(f"'{key}' must be an integer.", 400) from None
    if result < minimum or (maximum is not None and result > maximum):
        raise ApiError(f"'{key}' is outside the allowed range.", 400)
    return result


def boolean(payload, key, default=False):
    value = payload.get(key, default)
    if not isinstance(value, bool):
        raise ApiError(f"'{key}' must be true or false.", 400)
    return value


def choice(payload, key, allowed, default=None):
    value = text(payload, key, required=default is None, max_length=40, default=default)
    if value not in allowed:
        raise ApiError(f"'{key}' must be one of: {', '.join(allowed)}.", 400)
    return value


def parse_iso_datetime(value, key="travel_date"):
    if value in (None, ""):
        return datetime.now(timezone.utc)
    if not isinstance(value, str):
        raise ApiError(f"'{key}' must be an ISO 8601 date/time.", 400)
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise ApiError(f"'{key}' must be an ISO 8601 date/time.", 400) from None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def parse_iso_date(value, key="source_date"):
    if value in (None, ""):
        return None
    if not isinstance(value, str):
        raise ApiError(f"'{key}' must be an ISO 8601 date.", 400)
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ApiError(f"'{key}' must be an ISO 8601 date.", 400) from None


def slugify(value):
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    if not slug:
        raise ApiError("A route name must contain letters or numbers.", 400)
    return slug[:180]


def pagination_args(default_per_page=25, max_per_page=100):
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(max_per_page, max(1, int(request.args.get("per_page", default_per_page))))
    except ValueError:
        raise ApiError("'page' and 'per_page' must be integers.", 400) from None
    return page, per_page


def paginated(query, serializer):
    page, per_page = pagination_args()
    result = query.paginate(page=page, per_page=per_page, error_out=False)
    return {
        "items": [serializer(item) for item in result.items],
        "page": result.page,
        "per_page": result.per_page,
        "total": result.total,
        "pages": result.pages,
    }
