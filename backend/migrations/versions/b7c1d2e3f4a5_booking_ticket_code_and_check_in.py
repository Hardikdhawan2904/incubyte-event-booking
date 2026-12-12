"""booking ticket code and check-in time

Revision ID: b7c1d2e3f4a5
Revises: e0fddf9d5335
Create Date: 2026-12-13 01:00:00

"""
import secrets
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7c1d2e3f4a5'
down_revision: Union[str, Sequence[str], None] = 'e0fddf9d5335'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Written by hand: existing bookings need a code before the column can be NOT NULL.
    op.add_column('bookings', sa.Column('ticket_code', sa.String(length=32), nullable=True))
    op.add_column('bookings', sa.Column('checked_in_at', sa.DateTime(timezone=True), nullable=True))
    conn = op.get_bind()
    for (booking_id,) in conn.execute(sa.text("SELECT id FROM bookings")):
        conn.execute(
            sa.text("UPDATE bookings SET ticket_code = :code WHERE id = :id"),
            {"code": secrets.token_urlsafe(16), "id": booking_id},
        )
    op.alter_column('bookings', 'ticket_code', nullable=False)
    op.create_unique_constraint('uq_bookings_ticket_code', 'bookings', ['ticket_code'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('uq_bookings_ticket_code', 'bookings', type_='unique')
    op.drop_column('bookings', 'checked_in_at')
    op.drop_column('bookings', 'ticket_code')
