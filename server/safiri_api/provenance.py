from datetime import datetime, timezone

from safiri_api.errors import ApiError
from safiri_api.validation import boolean, parse_iso_date, text


def clear_source_verification(record):
    record.source_verified_at = None
    record.source_verified_by_id = None


def mark_pending_review(record):
    if record.status == "approved":
        record.status = "pending"
        record.reviewed_by_id = None
        record.reviewed_at = None


def set_source_metadata(record, payload, verifier):
    source_changed = False
    if "source_reference" in payload:
        reference = text(
            payload,
            "source_reference",
            required=False,
            max_length=500,
        )
        reference = reference or None
        source_changed = source_changed or reference != record.source_reference
        record.source_reference = reference
    if "source_date" in payload:
        source_date = parse_iso_date(payload["source_date"])
        source_changed = source_changed or source_date != record.source_date
        record.source_date = source_date
    if source_changed:
        clear_source_verification(record)
    verification_invalidated = source_changed
    if "source_verified" in payload:
        verified = boolean(payload, "source_verified")
        if verified:
            if not record.source_reference or not record.source_date:
                raise ApiError(
                    "Add a source reference and verification date before verifying this information.",
                    400,
                )
            record.source_verified_at = datetime.now(timezone.utc)
            record.source_verified_by_id = verifier.id
        else:
            clear_source_verification(record)
            verification_invalidated = True
    return verification_invalidated
