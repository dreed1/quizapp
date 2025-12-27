"""add orderIndex to questions

Revision ID: 20251227_add_order_index
Revises: 
Create Date: 2025-12-27 00:00:00
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '20251227_add_order_index'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    with op.batch_alter_table('questions') as batch_op:
        try:
            batch_op.add_column(sa.Column('orderIndex', sa.Integer(), server_default='0', nullable=False))
        except Exception:
            pass

def downgrade():
    with op.batch_alter_table('questions') as batch_op:
        try:
            batch_op.drop_column('orderIndex')
        except Exception:
            pass
