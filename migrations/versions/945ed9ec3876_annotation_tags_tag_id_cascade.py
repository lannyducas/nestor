"""annotation_tags_tag_id_cascade

Revision ID: 945ed9ec3876
Revises: fc906076c7f2
Create Date: 2026-06-03 22:35:49.924034

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '945ed9ec3876'
down_revision = 'fc906076c7f2'
branch_labels = None
depends_on = None


def upgrade():
    # Drop the existing FK (no cascade), recreate with ON DELETE CASCADE.
    # Alembic doesn't auto-detect cascade changes, so this is hand-written.
    op.drop_constraint("annotation_tags_tag_id_fkey", "annotation_tags", type_="foreignkey")
    op.create_foreign_key(
        "annotation_tags_tag_id_fkey",
        "annotation_tags",
        "tags",
        ["tag_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade():
    op.drop_constraint("annotation_tags_tag_id_fkey", "annotation_tags", type_="foreignkey")
    op.create_foreign_key(
        "annotation_tags_tag_id_fkey",
        "annotation_tags",
        "tags",
        ["tag_id"],
        ["id"],
    )
