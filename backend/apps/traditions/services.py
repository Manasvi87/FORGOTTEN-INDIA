"""Domain services enforcing Forgotten India's editorial publishing rules."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .audit import audit_citation
from .models import Claim, Tradition


class TraditionPublishError(ValidationError):
    """Raised when a tradition violates the source-verification gate."""


@transaction.atomic
def publish_tradition(tradition: Tradition) -> Tradition:
    """
    Transition a Tradition to `published` only if every claim has a verified,
    real source and the tradition's historical origin carries a real citation.
    """
    errors: list[str] = []

    then_audit = audit_citation(tradition.then_citation)
    if not then_audit.is_real_source:
        errors.append(f"Historical origin ('Then') lacks a real source: {then_audit.reason}")

    claims = list(tradition.claims.all())
    if not claims:
        errors.append("Cannot publish a tradition with zero claims.")

    for claim in claims:
        if not claim.citation.strip():
            errors.append(f"Claim '{claim.claim_id}' has no source citation.")
            continue

        audit = audit_citation(claim.citation)
        if not audit.is_real_source:
            errors.append(
                f"Claim '{claim.claim_id}' failed source audit: {audit.reason}"
            )
        elif claim.verification_status != Claim.VerificationStatus.VERIFIED:
            errors.append(
                f"Claim '{claim.claim_id}' is still marked as 'draft' instead of 'verified'."
            )

    if errors:
        raise TraditionPublishError(errors)

    tradition.status = Tradition.Status.PUBLISHED
    if tradition.published_at is None:
        tradition.published_at = timezone.now()
    tradition.save(update_fields=["status", "published_at", "updated_at"])
    return tradition
