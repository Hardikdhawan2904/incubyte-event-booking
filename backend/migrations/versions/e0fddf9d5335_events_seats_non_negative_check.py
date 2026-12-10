"""events seats non-negative check

Revision ID: e0fddf9d5335
Revises: ffa8a5f0f976
Create Date: 2026-12-11 01:56:44.379249

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e0fddf9d5335'
down_revision: Union[str, Sequence[str], None] = 'ffa8a5f0f976'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Written by hand: Alembic autogenerate does not detect CHECK constraints.
    op.create_check_constraint("seats_available_non_negative", "events", "seats_available >= 0")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("seats_available_non_negative", "events", type_="check")
