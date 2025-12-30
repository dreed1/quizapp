

from alembic import op
import sqlalchemy as sa

revision = '20251227_add_order_index'
down_revision = '20251227_base_schema'
branch_labels = None
depends_on = None


def upgrade():
    op.execute('ALTER TABLE IF EXISTS questions ADD COLUMN IF NOT EXISTS "orderIndex" INTEGER DEFAULT 0 NOT NULL')



def downgrade():
    op.execute('ALTER TABLE IF EXISTS questions DROP COLUMN IF EXISTS "orderIndex"')
