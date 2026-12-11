"""Add portal causes, discussions, tributes, experiences, notifications, and inquiries."""

from alembic import op
import sqlalchemy as sa

revision = "0002_portal_features"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("donors", sa.Column("date_of_birth", sa.Date(), nullable=True))
    op.add_column("donors", sa.Column("anniversary_date", sa.Date(), nullable=True))
    op.add_column("donors", sa.Column("city", sa.String(length=120), nullable=True))
    op.add_column("donors", sa.Column("state", sa.String(length=120), nullable=True))
    op.add_column("donors", sa.Column("postal_code", sa.String(length=20), nullable=True))
    op.add_column(
        "donors",
        sa.Column("country", sa.String(length=100), nullable=False, server_default="India"),
    )
    op.add_column("donors", sa.Column("pan_number", sa.String(length=20), nullable=True))
    op.add_column("donors", sa.Column("preferences_json", sa.Text(), nullable=True))
    op.add_column("donors", sa.Column("last_birthday_wish_year", sa.Integer(), nullable=True))

    op.add_column(
        "donations",
        sa.Column("frequency", sa.String(length=32), nullable=False, server_default="one_time"),
    )
    op.add_column("donations", sa.Column("payment_method", sa.String(length=40), nullable=True))
    op.add_column("donations", sa.Column("occasion_type", sa.String(length=60), nullable=True))
    op.add_column("donations", sa.Column("honouree_name", sa.String(length=160), nullable=True))
    op.add_column("donations", sa.Column("occasion_date", sa.Date(), nullable=True))
    op.add_column("donations", sa.Column("dedication_message", sa.String(length=500), nullable=True))

    op.add_column("payments", sa.Column("payment_method", sa.String(length=40), nullable=True))
    op.add_column("payments", sa.Column("payer_reference", sa.String(length=160), nullable=True))

    op.add_column(
        "material_donations",
        sa.Column("category", sa.String(length=100), nullable=False, server_default="General Supplies"),
    )
    op.add_column(
        "material_donations",
        sa.Column("is_custom_item", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "material_donations",
        sa.Column("condition", sa.String(length=40), nullable=False, server_default="New"),
    )
    op.add_column(
        "material_donations", sa.Column("estimated_value", sa.Numeric(12, 2), nullable=True)
    )
    op.add_column("material_donations", sa.Column("occasion_type", sa.String(length=60), nullable=True))
    op.add_column("material_donations", sa.Column("honouree_name", sa.String(length=160), nullable=True))
    op.add_column(
        "material_donations", sa.Column("dedication_message", sa.String(length=500), nullable=True)
    )

    op.create_table(
        "causes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("description", sa.String(length=1200), nullable=False),
        sa.Column("impact_summary", sa.String(length=300), nullable=False),
        sa.Column("location", sa.String(length=160), nullable=False),
        sa.Column("goal_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("base_raised_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("image_url", sa.String(length=500), nullable=True),
        sa.Column("is_community_proposed", sa.Boolean(), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("created_by_donor_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by_donor_id"], ["donors.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_index("ix_causes_category", "causes", ["category"])

    op.create_table(
        "cause_discussions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("cause_id", sa.Uuid(), nullable=True),
        sa.Column("donor_id", sa.Uuid(), nullable=False),
        sa.Column("sender_role", sa.String(length=20), nullable=False),
        sa.Column("sender_name", sa.String(length=160), nullable=False),
        sa.Column("topic", sa.String(length=200), nullable=False),
        sa.Column("message", sa.String(length=2000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["cause_id"], ["causes.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["donor_id"], ["donors.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_cause_discussions_cause_id", "cause_discussions", ["cause_id"])
    op.create_index(
        "ix_cause_discussions_donor_created", "cause_discussions", ["donor_id", "created_at"]
    )

    op.create_table(
        "donor_experiences",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("donor_id", sa.Uuid(), nullable=False),
        sa.Column("donor_name", sa.String(length=160), nullable=False),
        sa.Column("cause_title", sa.String(length=160), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("story", sa.String(length=2000), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("is_anonymous", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["donor_id"], ["donors.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_donor_experiences_donor_id", "donor_experiences", ["donor_id"])
    op.create_index("ix_donor_experiences_created", "donor_experiences", ["created_at"])

    op.create_table(
        "donor_notifications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("donor_id", sa.Uuid(), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("body", sa.String(length=1000), nullable=False),
        sa.Column("link", sa.String(length=300), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["donor_id"], ["donors.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_donor_notifications_donor_created", "donor_notifications", ["donor_id", "created_at"]
    )

    op.create_table(
        "contact_inquiries",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("ticket_number", sa.String(length=40), nullable=False),
        sa.Column("donor_id", sa.Uuid(), nullable=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("subject", sa.String(length=200), nullable=False),
        sa.Column("message", sa.String(length=2500), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("ngo_reply", sa.String(length=2000), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["donor_id"], ["donors.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("ticket_number"),
    )
    op.create_index("ix_contact_inquiries_donor_id", "contact_inquiries", ["donor_id"])
    op.create_index("ix_contact_inquiries_created", "contact_inquiries", ["created_at"])

    op.create_table(
        "notification_logs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("donor_id", sa.Uuid(), nullable=False),
        sa.Column("channel", sa.String(length=20), nullable=False),
        sa.Column("event_type", sa.String(length=60), nullable=False),
        sa.Column("recipient", sa.String(length=320), nullable=False),
        sa.Column("subject", sa.String(length=250), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("detail", sa.String(length=500), nullable=False),
        sa.Column("reference_id", sa.String(length=80), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["donor_id"], ["donors.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_notification_logs_donor_created", "notification_logs", ["donor_id", "created_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_notification_logs_donor_created", table_name="notification_logs")
    op.drop_table("notification_logs")
    op.drop_index("ix_contact_inquiries_created", table_name="contact_inquiries")
    op.drop_index("ix_contact_inquiries_donor_id", table_name="contact_inquiries")
    op.drop_table("contact_inquiries")
    op.drop_index("ix_donor_notifications_donor_created", table_name="donor_notifications")
    op.drop_table("donor_notifications")
    op.drop_index("ix_donor_experiences_created", table_name="donor_experiences")
    op.drop_index("ix_donor_experiences_donor_id", table_name="donor_experiences")
    op.drop_table("donor_experiences")
    op.drop_index("ix_cause_discussions_donor_created", table_name="cause_discussions")
    op.drop_index("ix_cause_discussions_cause_id", table_name="cause_discussions")
    op.drop_table("cause_discussions")
    op.drop_index("ix_causes_category", table_name="causes")
    op.drop_table("causes")

    op.drop_column("material_donations", "dedication_message")
    op.drop_column("material_donations", "honouree_name")
    op.drop_column("material_donations", "occasion_type")
    op.drop_column("material_donations", "estimated_value")
    op.drop_column("material_donations", "condition")
    op.drop_column("material_donations", "is_custom_item")
    op.drop_column("material_donations", "category")

    op.drop_column("payments", "payer_reference")
    op.drop_column("payments", "payment_method")

    op.drop_column("donations", "dedication_message")
    op.drop_column("donations", "occasion_date")
    op.drop_column("donations", "honouree_name")
    op.drop_column("donations", "occasion_type")
    op.drop_column("donations", "payment_method")
    op.drop_column("donations", "frequency")

    op.drop_column("donors", "last_birthday_wish_year")
    op.drop_column("donors", "preferences_json")
    op.drop_column("donors", "pan_number")
    op.drop_column("donors", "country")
    op.drop_column("donors", "postal_code")
    op.drop_column("donors", "state")
    op.drop_column("donors", "city")
    op.drop_column("donors", "anniversary_date")
    op.drop_column("donors", "date_of_birth")
