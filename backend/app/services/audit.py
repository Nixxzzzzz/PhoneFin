import uuid
from typing import Optional
from sqlalchemy.orm import Session

from ..models import AuditLog


def record_audit(
    db: Session,
    *,
    tenant_id: Optional[str],
    actor_id: str,
    action: str,
    entity_type: str,
    entity_id: str,
    source: str = "api",
    reason: Optional[str] = None,
    metadata: Optional[dict] = None,
) -> AuditLog:
    entry = AuditLog(
        id=f"AUD-{uuid.uuid4().hex[:12].upper()}",
        tenant_id=tenant_id,
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        source=source,
        reason=reason,
        metadata_json=metadata or {},
    )
    db.add(entry)
    return entry
