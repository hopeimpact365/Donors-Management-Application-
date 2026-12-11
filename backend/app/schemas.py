import json
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.models import MaterialStatus, PaymentStatus, PickupMethod, ReceiptKind

DEFAULT_PREFERENCES = {
    "emailUpdates": True,
    "whatsappUpdates": True,
    "birthdayWishes": True,
    "campaignAnnouncements": True,
    "donationConfirmations": True,
    "impactUpdates": True,
}


class DonorCreate(BaseModel):
    email: EmailStr
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    password: Annotated[str, Field(min_length=6, max_length=128)]
    phone: Annotated[str | None, Field(max_length=32)] = None
    address: Annotated[str | None, Field(max_length=500)] = None
    date_of_birth: date | None = None
    anniversary_date: date | None = None
    city: Annotated[str | None, Field(max_length=120)] = None
    state: Annotated[str | None, Field(max_length=120)] = None
    postal_code: Annotated[str | None, Field(max_length=20)] = None
    country: Annotated[str | None, Field(max_length=100)] = "India"
    pan_number: Annotated[str | None, Field(max_length=20)] = None


class DonorUpdate(BaseModel):
    full_name: Annotated[str | None, Field(min_length=2, max_length=160)] = None
    phone: Annotated[str | None, Field(max_length=32)] = None
    address: Annotated[str | None, Field(max_length=500)] = None
    date_of_birth: date | None = None
    anniversary_date: date | None = None
    city: Annotated[str | None, Field(max_length=120)] = None
    state: Annotated[str | None, Field(max_length=120)] = None
    postal_code: Annotated[str | None, Field(max_length=20)] = None
    country: Annotated[str | None, Field(max_length=100)] = None
    pan_number: Annotated[str | None, Field(max_length=20)] = None
    preferences: dict[str, bool] | None = None


class DonorRead(BaseModel):
    id: uuid.UUID
    email: EmailStr
    full_name: str
    phone: str | None
    address: str | None
    date_of_birth: date | None = None
    anniversary_date: date | None = None
    city: str | None = None
    state: str | None = None
    postal_code: str | None = None
    country: str = "India"
    pan_number: str | None = None
    preferences: dict[str, bool] = Field(default_factory=lambda: dict(DEFAULT_PREFERENCES))
    is_admin: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("preferences", mode="before")
    @classmethod
    def parse_preferences(cls, value: object) -> dict[str, bool]:
        if isinstance(value, dict):
            return {**DEFAULT_PREFERENCES, **{k: bool(v) for k, v in value.items()}}
        if isinstance(value, str) and value.strip():
            try:
                parsed = json.loads(value)
                if isinstance(parsed, dict):
                    return {**DEFAULT_PREFERENCES, **{k: bool(v) for k, v in parsed.items()}}
            except json.JSONDecodeError:
                pass
        return dict(DEFAULT_PREFERENCES)

    @classmethod
    def from_donor(cls, donor: object) -> "DonorRead":
        prefs = dict(DEFAULT_PREFERENCES)
        raw_prefs = getattr(donor, "preferences_json", None)
        if isinstance(raw_prefs, str) and raw_prefs.strip():
            try:
                parsed = json.loads(raw_prefs)
                if isinstance(parsed, dict):
                    prefs.update({k: bool(v) for k, v in parsed.items()})
            except json.JSONDecodeError:
                pass
        return cls(
            id=getattr(donor, "id"),
            email=getattr(donor, "email"),
            full_name=getattr(donor, "full_name"),
            phone=getattr(donor, "phone"),
            address=getattr(donor, "address"),
            date_of_birth=getattr(donor, "date_of_birth", None),
            anniversary_date=getattr(donor, "anniversary_date", None),
            city=getattr(donor, "city", None),
            state=getattr(donor, "state", None),
            postal_code=getattr(donor, "postal_code", None),
            country=getattr(donor, "country", "India") or "India",
            pan_number=getattr(donor, "pan_number", None),
            preferences=prefs,
            is_admin=getattr(donor, "is_admin"),
            created_at=getattr(donor, "created_at"),
        )


class TokenRead(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    donor: DonorRead


class LoginRequest(BaseModel):
    email: EmailStr
    password: Annotated[str, Field(min_length=1, max_length=128)]


class DonationCreate(BaseModel):
    amount: Annotated[Decimal, Field(gt=0, le=1_000_000, max_digits=12, decimal_places=2)]
    cause: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    note: Annotated[str | None, Field(max_length=1000)] = None
    is_anonymous: bool = False
    frequency: Literal["one_time", "monthly", "quarterly", "annual"] = "one_time"
    occasion_type: Annotated[str | None, Field(max_length=60)] = None
    honouree_name: Annotated[str | None, Field(max_length=160)] = None
    occasion_date: date | None = None
    dedication_message: Annotated[str | None, Field(max_length=500)] = None


class DonationRead(BaseModel):
    id: uuid.UUID
    donor_id: uuid.UUID
    amount: Decimal
    currency: str
    cause: str
    note: str | None
    is_anonymous: bool
    frequency: str = "one_time"
    payment_method: str | None = None
    occasion_type: str | None = None
    honouree_name: str | None = None
    occasion_date: date | None = None
    dedication_message: str | None = None
    status: Literal["pending", "failed", "succeeded"]
    receipt_id: uuid.UUID | None = None
    receipt_number: str | None = None
    email_status: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CheckoutRead(BaseModel):
    donation_id: uuid.UUID
    payment_id: uuid.UUID
    key_id: str
    order_id: str
    amount: int
    currency: str


class GatewayCheckoutRead(BaseModel):
    donation_id: uuid.UUID
    payment_id: uuid.UUID
    order_id: str
    amount: Decimal
    amount_paise: int
    currency: str
    upi_vpa: str
    upi_intent_url: str
    organization_name: str


class GatewayConfirmRequest(BaseModel):
    payment_method: Literal["upi", "card", "netbanking"]
    payer_reference: Annotated[str | None, Field(max_length=160)] = None
    utr_reference: Annotated[str | None, Field(max_length=120)] = None


class PaymentConfigRead(BaseModel):
    razorpay_enabled: bool
    gateway_mode: Literal["razorpay", "hopepay"]
    upi_vpa: str
    qr_image_url: str | None = None
    organization_name: str
    organization_email: str
    organization_phone: str
    organization_address: str
    organization_website: str


class PaymentVerify(BaseModel):
    razorpay_order_id: Annotated[str, Field(min_length=1, max_length=128)]
    razorpay_payment_id: Annotated[str, Field(min_length=1, max_length=128)]
    razorpay_signature: Annotated[str, Field(min_length=1, max_length=256)]


class PaymentFailure(BaseModel):
    reason: Annotated[str, Field(min_length=1, max_length=500)]
    razorpay_payment_id: Annotated[str, Field(min_length=1, max_length=128)]


class PaymentRead(BaseModel):
    id: uuid.UUID
    donation_id: uuid.UUID
    amount: Decimal
    currency: str
    status: PaymentStatus
    payment_method: str | None = None
    payer_reference: str | None = None
    gateway_order_id: str | None
    gateway_payment_id: str | None
    failure_reason: str | None
    verified_at: datetime | None
    created_at: datetime
    receipt_id: uuid.UUID | None = None
    receipt_number: str | None = None
    email_status: str | None = None
    whatsapp_status: str | None = None

    model_config = ConfigDict(from_attributes=True)


class MaterialDonationCreate(BaseModel):
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)] = (
        "General Supplies"
    )
    is_custom_item: bool = False
    item_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    description: Annotated[str | None, Field(max_length=1000)] = None
    quantity: Annotated[int, Field(gt=0, le=100_000)]
    unit: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    condition: Literal["New", "Gently Used", "Packed"] = "New"
    estimated_value: Annotated[Decimal | None, Field(ge=0, le=10_000_000, max_digits=12, decimal_places=2)] = None
    pickup_method: PickupMethod
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=500)]
    preferred_date: AwareDatetime | None = None
    occasion_type: Annotated[str | None, Field(max_length=60)] = None
    honouree_name: Annotated[str | None, Field(max_length=160)] = None
    dedication_message: Annotated[str | None, Field(max_length=500)] = None


class MaterialDonationRead(BaseModel):
    id: uuid.UUID
    donor_id: uuid.UUID
    category: str = "General Supplies"
    is_custom_item: bool = False
    item_name: str
    description: str | None
    quantity: int
    unit: str
    condition: str = "New"
    estimated_value: Decimal | None = None
    pickup_method: PickupMethod
    address: str
    preferred_date: datetime | None
    scheduled_for: datetime | None
    occasion_type: str | None = None
    honouree_name: str | None = None
    dedication_message: str | None = None
    status: MaterialStatus
    admin_note: str | None
    email_status: str | None = None
    whatsapp_status: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MaterialDecision(BaseModel):
    status: Literal["approved", "rejected"]
    admin_note: Annotated[str | None, Field(max_length=1000)] = None


class MaterialSchedule(BaseModel):
    scheduled_for: AwareDatetime
    admin_note: Annotated[str | None, Field(max_length=1000)] = None


class MaterialReceive(BaseModel):
    confirmation_note: Annotated[str | None, Field(max_length=1000)] = None


class ReceiptRead(BaseModel):
    id: uuid.UUID
    receipt_number: str
    kind: ReceiptKind
    donor_id: uuid.UUID
    donation_id: uuid.UUID | None
    material_donation_id: uuid.UUID | None
    issued_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CauseCreate(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=160)]
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=1200)]
    impact_summary: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=300)]
    location: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)] = (
        "Gadhinglaj, Maharashtra"
    )
    goal_amount: Annotated[Decimal, Field(gt=0, le=50_000_000, max_digits=12, decimal_places=2)] = Decimal(
        "250000.00"
    )
    initial_discussion_note: Annotated[str | None, Field(max_length=1500)] = None


class CauseRead(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    category: str
    description: str
    impact_summary: str
    location: str
    goal_amount: Decimal
    raised_amount: Decimal
    image_url: str | None
    is_community_proposed: bool
    status: str
    created_by_donor_id: uuid.UUID | None
    created_at: datetime


class CauseDiscussionCreate(BaseModel):
    cause_id: uuid.UUID | None = None
    topic: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=2000)]


class CauseDiscussionRead(BaseModel):
    id: uuid.UUID
    cause_id: uuid.UUID | None
    donor_id: uuid.UUID
    sender_role: str
    sender_name: str
    topic: str
    message: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ExperienceCreate(BaseModel):
    cause_title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=160)]
    story: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)]
    rating: Annotated[int, Field(ge=1, le=5)] = 5
    is_anonymous: bool = False


class ExperienceRead(BaseModel):
    id: uuid.UUID
    donor_id: uuid.UUID
    donor_name: str
    cause_title: str
    title: str
    story: str
    rating: int
    is_anonymous: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationRead(BaseModel):
    id: uuid.UUID
    donor_id: uuid.UUID
    category: str
    title: str
    body: str
    link: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InquiryCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    email: EmailStr
    phone: Annotated[str | None, Field(max_length=32)] = None
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
    custom_category: Annotated[str | None, Field(max_length=100)] = None
    subject: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2500)]


class InquiryRead(BaseModel):
    id: uuid.UUID
    ticket_number: str
    donor_id: uuid.UUID | None
    name: str
    email: EmailStr
    phone: str | None
    category: str
    subject: str
    message: str
    status: str
    ngo_reply: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationLogRead(BaseModel):
    id: uuid.UUID
    channel: str
    event_type: str
    recipient: str
    subject: str
    status: str
    detail: str
    reference_id: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DashboardStats(BaseModel):
    donor_count: int
    monetary_donation_count: int
    verified_monetary_total: Decimal
    material_donation_count: int
    pending_material_count: int
    community_total_raised: Decimal = Decimal("0.00")
    causes_count: int = 0
    experiences_count: int = 0
    unread_notifications: int = 0
    is_birthday_today: bool = False
    days_until_birthday: int | None = None
