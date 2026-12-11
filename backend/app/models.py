import enum
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PaymentStatus(str, enum.Enum):
    created = "created"
    failed = "failed"
    succeeded = "succeeded"


class MaterialStatus(str, enum.Enum):
    pending_approval = "pending_approval"
    approved = "approved"
    rejected = "rejected"
    scheduled = "scheduled"
    received = "received"


class PickupMethod(str, enum.Enum):
    pickup = "pickup"
    dropoff = "dropoff"


class ReceiptKind(str, enum.Enum):
    monetary = "monetary"
    material = "material"


class Donor(Base):
    __tablename__ = "donors"
    __table_args__ = (Index("ix_donors_full_name", "full_name"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32))
    address: Mapped[str | None] = mapped_column(String(500))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    anniversary_date: Mapped[date | None] = mapped_column(Date)
    city: Mapped[str | None] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(120))
    postal_code: Mapped[str | None] = mapped_column(String(20))
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    pan_number: Mapped[str | None] = mapped_column(String(20))
    preferences_json: Mapped[str | None] = mapped_column(Text)
    last_birthday_wish_year: Mapped[int | None] = mapped_column(Integer)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    donations: Mapped[list["Donation"]] = relationship(back_populates="donor")
    material_donations: Mapped[list["MaterialDonation"]] = relationship(back_populates="donor")
    notifications: Mapped[list["DonorNotification"]] = relationship(back_populates="donor")


class Donation(Base):
    __tablename__ = "donations"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_donations_amount_positive"),
        CheckConstraint("currency = 'INR'", name="ck_donations_currency_inr"),
        Index("ix_donations_donor_created", "donor_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    cause: Mapped[str] = mapped_column(String(160), nullable=False)
    note: Mapped[str | None] = mapped_column(String(1000))
    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    frequency: Mapped[str] = mapped_column(String(32), default="one_time", nullable=False)
    payment_method: Mapped[str | None] = mapped_column(String(40))
    occasion_type: Mapped[str | None] = mapped_column(String(60))
    honouree_name: Mapped[str | None] = mapped_column(String(160))
    occasion_date: Mapped[date | None] = mapped_column(Date)
    dedication_message: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    donor: Mapped[Donor] = relationship(back_populates="donations")
    payments: Mapped[list["Payment"]] = relationship(back_populates="donation")
    receipt: Mapped["Receipt | None"] = relationship(back_populates="donation", uselist=False)

    @property
    def status(self) -> str:
        if self.receipt is not None:
            return "succeeded"
        if any(payment.status == PaymentStatus.created for payment in self.payments):
            return "pending"
        if self.payments and all(payment.status == PaymentStatus.failed for payment in self.payments):
            return "failed"
        return "pending"


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_payments_amount_positive"),
        UniqueConstraint("gateway_payment_id", name="uq_payments_gateway_payment_id"),
        UniqueConstraint("donor_id", "idempotency_key", name="uq_payments_donor_idempotency"),
        Index("ix_payments_status_created", "status", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status"), default=PaymentStatus.created, nullable=False
    )
    payment_method: Mapped[str | None] = mapped_column(String(40))
    payer_reference: Mapped[str | None] = mapped_column(String(160))
    gateway_order_id: Mapped[str | None] = mapped_column(String(128), unique=True)
    gateway_payment_id: Mapped[str | None] = mapped_column(String(128))
    idempotency_key: Mapped[str | None] = mapped_column(String(128))
    failure_reason: Mapped[str | None] = mapped_column(String(500))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    donation: Mapped[Donation] = relationship(back_populates="payments")


class MaterialDonation(Base):
    __tablename__ = "material_donations"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_material_donations_quantity_positive"),
        Index("ix_material_donations_donor_created", "donor_id", "created_at"),
        Index("ix_material_donations_status_created", "status", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(100), default="General Supplies", nullable=False)
    is_custom_item: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    item_name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(String(1000))
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit: Mapped[str] = mapped_column(String(40), nullable=False)
    condition: Mapped[str] = mapped_column(String(40), default="New", nullable=False)
    estimated_value: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    pickup_method: Mapped[PickupMethod] = mapped_column(
        Enum(PickupMethod, name="pickup_method"), nullable=False
    )
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    preferred_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    scheduled_for: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    occasion_type: Mapped[str | None] = mapped_column(String(60))
    honouree_name: Mapped[str | None] = mapped_column(String(160))
    dedication_message: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[MaterialStatus] = mapped_column(
        Enum(MaterialStatus, name="material_status"),
        default=MaterialStatus.pending_approval,
        nullable=False,
    )
    admin_note: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    donor: Mapped[Donor] = relationship(back_populates="material_donations")
    receipt: Mapped["Receipt | None"] = relationship(back_populates="material_donation", uselist=False)


class Receipt(Base):
    __tablename__ = "receipts"
    __table_args__ = (
        UniqueConstraint("donation_id", name="uq_receipts_donation_id"),
        UniqueConstraint("material_donation_id", name="uq_receipts_material_donation_id"),
        CheckConstraint(
            "(donation_id IS NOT NULL AND material_donation_id IS NULL) OR "
            "(donation_id IS NULL AND material_donation_id IS NOT NULL)",
            name="ck_receipts_exactly_one_donation",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    receipt_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    kind: Mapped[ReceiptKind] = mapped_column(Enum(ReceiptKind, name="receipt_kind"), nullable=False)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    donation_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("donations.id", ondelete="RESTRICT")
    )
    material_donation_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_donations.id", ondelete="RESTRICT")
    )
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    donation: Mapped[Donation | None] = relationship(back_populates="receipt")
    material_donation: Mapped[MaterialDonation | None] = relationship(back_populates="receipt")
    donor: Mapped[Donor] = relationship()


class Cause(Base):
    __tablename__ = "causes"
    __table_args__ = (Index("ix_causes_category", "category"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(String(1200), nullable=False)
    impact_summary: Mapped[str] = mapped_column(String(300), nullable=False)
    location: Mapped[str] = mapped_column(String(160), default="Gadhinglaj, Maharashtra", nullable=False)
    goal_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("500000.00"), nullable=False)
    base_raised_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(500))
    is_community_proposed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="active", nullable=False)
    created_by_donor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("donors.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class CauseDiscussion(Base):
    __tablename__ = "cause_discussions"
    __table_args__ = (Index("ix_cause_discussions_donor_created", "donor_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cause_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("causes.id", ondelete="CASCADE"), index=True
    )
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="CASCADE"), nullable=False
    )
    sender_role: Mapped[str] = mapped_column(String(20), default="donor", nullable=False)
    sender_name: Mapped[str] = mapped_column(String(160), nullable=False)
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(String(2000), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class DonorExperience(Base):
    __tablename__ = "donor_experiences"
    __table_args__ = (Index("ix_donor_experiences_created", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    donor_name: Mapped[str] = mapped_column(String(160), nullable=False)
    cause_title: Mapped[str] = mapped_column(String(160), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    story: Mapped[str] = mapped_column(String(2000), nullable=False)
    rating: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class DonorNotification(Base):
    __tablename__ = "donor_notifications"
    __table_args__ = (Index("ix_donor_notifications_donor_created", "donor_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="CASCADE"), nullable=False
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(String(1000), nullable=False)
    link: Mapped[str] = mapped_column(String(300), default="/dashboard", nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    donor: Mapped[Donor] = relationship(back_populates="notifications")


class ContactInquiry(Base):
    __tablename__ = "contact_inquiries"
    __table_args__ = (Index("ix_contact_inquiries_created", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ticket_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    donor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("donors.id", ondelete="SET NULL"), index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32))
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(String(2500), nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="received", nullable=False)
    ngo_reply: Mapped[str | None] = mapped_column(String(2000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class NotificationLog(Base):
    __tablename__ = "notification_logs"
    __table_args__ = (Index("ix_notification_logs_donor_created", "donor_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("donors.id", ondelete="CASCADE"), nullable=False
    )
    channel: Mapped[str] = mapped_column(String(20), nullable=False)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    recipient: Mapped[str] = mapped_column(String(320), nullable=False)
    subject: Mapped[str] = mapped_column(String(250), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    detail: Mapped[str] = mapped_column(String(500), nullable=False)
    reference_id: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
