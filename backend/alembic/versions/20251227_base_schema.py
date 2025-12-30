from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '20251227_base_schema'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    # Enums
    quiz_status = postgresql.ENUM('LOBBY','IN_PROGRESS','PAUSED','FINISHED', name='quizstatus')
    quiz_status.create(op.get_bind(), checkfirst=True)
    question_type = postgresql.ENUM('TRUE_FALSE','MULTIPLE_CHOICE', name='questiontype')
    question_type.create(op.get_bind(), checkfirst=True)
    status_col_type = postgresql.ENUM('LOBBY','IN_PROGRESS','PAUSED','FINISHED', name='quizstatus', create_type=False)
    qtype_col_type = postgresql.ENUM('TRUE_FALSE','MULTIPLE_CHOICE', name='questiontype', create_type=False)


    bind = op.get_bind()
    insp = sa.inspect(bind)

    # quizzes
    if not insp.has_table('quizzes'):
        op.create_table(
        'quizzes',
        sa.Column('quizId', sa.String(), primary_key=True),
        sa.Column('title', sa.String(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('status', status_col_type, nullable=False, server_default='LOBBY'),
        sa.Column('currentQuestionIndex', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('startTime', sa.DateTime(), nullable=True),
        sa.Column('endTime', sa.DateTime(), nullable=True),
        sa.Column('questionTimeLimitMillis', sa.Integer(), nullable=False, server_default='30000'),
    )

    # questions
    if not insp.has_table('questions'):
        op.create_table(
        'questions',
        sa.Column('questionId', sa.String(), primary_key=True),
        sa.Column('quizId', sa.String(), sa.ForeignKey('quizzes.quizId', ondelete='CASCADE'), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('type', qtype_col_type, nullable=False),
        sa.Column('options', sa.Text(), nullable=True),
        sa.Column('correctAnswer', sa.String(), nullable=False),
        sa.Column('orderIndex', sa.Integer(), nullable=False, server_default='0'),
    )

    # participants
    if not insp.has_table('participants'):
        op.create_table(
        'participants',
        sa.Column('participantId', sa.String(), primary_key=True),
        sa.Column('quizId', sa.String(), sa.ForeignKey('quizzes.quizId', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('totalScore', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('lastAnswerTime', sa.DateTime(), nullable=True),
    )

    # answers
    if not insp.has_table('answers'):
        op.create_table(
        'answers',
        sa.Column('answerId', sa.String(), primary_key=True),
        sa.Column('participantId', sa.String(), sa.ForeignKey('participants.participantId', ondelete='CASCADE'), nullable=False),
        sa.Column('questionId', sa.String(), sa.ForeignKey('questions.questionId', ondelete='CASCADE'), nullable=False),
        sa.Column('submittedAnswer', sa.String(), nullable=False),
        sa.Column('isCorrect', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('scoreAwarded', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('submissionTime', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
    )

    # performance records
    if not insp.has_table('quiz_performance_records'):
        op.create_table(
        'quiz_performance_records',
        sa.Column('performanceId', sa.String(), primary_key=True),
        sa.Column('quizId', sa.String(), sa.ForeignKey('quizzes.quizId', ondelete='CASCADE'), nullable=False),
        sa.Column('participantID', sa.String(), nullable=False),
        sa.Column('totalScore', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('timestamp', sa.DateTime(), nullable=False, server_default=sa.text('now()')),
    )

    if not insp.has_table('question_performance_records'):
        op.create_table(
        'question_performance_records',
        sa.Column('qprId', sa.String(), primary_key=True),
        sa.Column('performanceId', sa.String(), sa.ForeignKey('quiz_performance_records.performanceId', ondelete='CASCADE'), nullable=False),
        sa.Column('questionId', sa.String(), sa.ForeignKey('questions.questionId', ondelete='CASCADE'), nullable=False),
        sa.Column('submittedAnswer', sa.String(), nullable=False),
        sa.Column('isCorrect', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('scoreAwarded', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('submissionTime', sa.Float(), nullable=False, server_default='0'),
    )


def downgrade():
    op.drop_table('question_performance_records')
    op.drop_table('quiz_performance_records')
    op.drop_table('answers')
    op.drop_table('participants')
    op.drop_table('questions')
    op.drop_table('quizzes')
    # Drop enums
    bind = op.get_bind()
    postgresql.ENUM(name='questiontype').drop(bind, checkfirst=True)
    postgresql.ENUM(name='quizstatus').drop(bind, checkfirst=True)
