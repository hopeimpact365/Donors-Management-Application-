import json
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import payments
from app.database import get_db
from app.models import (
    Cause,
    CauseDiscussion,
    ContactInquiry,
    Donation,
    Donor,
    DonorExperience,
    DonorNotification,
    MaterialDonation,
    MaterialStatus,
    NotificationLog,
    Payment,
    PaymentStatus,
    Receipt,
    ReceiptKind,
)
from app.schemas import (
    CauseCreate,
    CauseDiscussionCreate,
    CauseDiscussionRead,
    CauseRead,
    CheckoutRead,
    DashboardStats,
    DonationCreate,
    DonationRead,
    DonorCreate,
    DonorRead,
    DonorUpdate,
    ExperienceCreate,
    ExperienceRead,
    GatewayCheckoutRead,
    GatewayConfirmRequest,
    InquiryCreate,
    InquiryRead,
    LoginRequest,
    MaterialDecision,
    MaterialDonationCreate,
    MaterialDonationRead,
    MaterialReceive,
    MaterialSchedule,
    NotificationLogRead,
    NotificationRead,
    PaymentConfigRead,
    PaymentFailure,
    PaymentRead,
    PaymentVerify,
    ReceiptRead,
    TokenRead,
)
from app.security import (
    create_access_token,
    get_current_donor,
    hash_password,
    require_admin,
    verify_password,
)
from app.services.notifications import (
    ensure_birthday_notification,
    notify_material_donation,
    notify_monetary_donation,
    render_printable_receipt_html,
)
from app.services.seed import ensure_default_causes
from app.settings import settings

router = APIRouter(prefix="/api")


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


def _new_receipt(
    db: Session,
    donor_id: uuid.UUID,
    kind: ReceiptKind,
    donation_id: uuid.UUID | None = None,
    material_donation_id: uuid.UUID | None = None,
) -> Receipt:
    receipt = Receipt(
        receipt_number=f"HOPE-{datetime.now(timezone.utc):%Y%m%d}-{uuid.uuid4().hex[:8].upper()}",
        kind=kind,
        donor_id=donor_id,
        donation_id=donation_id,
        material_donation_id=material_donation_id,
    )
    db.add(receipt)
    return receipt


def _issue_payment_receipt(db: Session, payment: Payment) -> Receipt:
    if payment.donation.receipt is None:
        return _new_receipt(
            db,
            donor_id=payment.donor_id,
            kind=ReceiptKind.monetary,
            donation_id=payment.donation_id,
        )
    return payment.donation.receipt


def _validate_captured_payment(payment: Payment, provider_payment: dict) -> None:
    if (
        provider_payment.get("status") != "captured"
        or provider_payment.get("order_id") != payment.gateway_order_id
        or provider_payment.get("amount") != int(payment.amount * 100)
        or provider_payment.get("currency") != payment.currency
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The provider payment is not captured for this order and amount.",
        )


def _finalize_payment(db: Session, payment: Payment, provider_payment: dict) -> Payment:
    _validate_captured_payment(payment, provider_payment)
    provider_payment_id = provider_payment.get("id")
    if not provider_payment_id:
        raise HTTPException(status_code=400, detail="The provider did not return a payment ID.")

    existing = db.scalar(
        select(Payment).where(Payment.gateway_payment_id == provider_payment_id)
    )
    if existing is not None and existing.id != payment.id:
        raise HTTPException(status_code=409, detail="This provider transaction was already recorded.")
    if payment.status == PaymentStatus.succeeded:
        if payment.gateway_payment_id != provider_payment_id:
            raise HTTPException(status_code=409, detail="A different transaction completed this order.")
        return payment

    payment.gateway_payment_id = provider_payment_id
    payment.status = PaymentStatus.succeeded
    payment.failure_reason = None
    payment.verified_at = datetime.now(timezone.utc)
    receipt = _issue_payment_receipt(db, payment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="This provider transaction was already recorded."
        ) from exc
    db.refresh(payment)
    db.refresh(receipt)
    donor = db.get(Donor, payment.donor_id)
    if donor is not None:
        notify_monetary_donation(db, donor, payment.donation, receipt, provider_payment_id)
        db.commit()
    return payment


def _donation_to_read(donation: Donation, donor: Donor) -> DonationRead:
    receipt = donation.receipt
    return DonationRead(
        id=donation.id,
        donor_id=donation.donor_id,
        amount=donation.amount,
        currency=donation.currency,
        cause=donation.cause,
        note=donation.note,
        is_anonymous=donation.is_anonymous,
        frequency=donation.frequency,
        payment_method=donation.payment_method,
        occasion_type=donation.occasion_type,
        honouree_name=donation.honouree_name,
        occasion_date=donation.occasion_date,
        dedication_message=donation.dedication_message,
        status=donation.status,  # type: ignore[arg-type]
        receipt_id=receipt.id if receipt else None,
        receipt_number=receipt.receipt_number if receipt else None,
        created_at=donation.created_at,
    )


def _material_to_read(item: MaterialDonation, donor: Donor) -> MaterialDonationRead:
    return MaterialDonationRead(
        id=item.id,
        donor_id=item.donor_id,
        category=item.category,
        is_custom_item=item.is_custom_item,
        item_name=item.item_name,
        description=item.description,
        quantity=item.quantity,
        unit=item.unit,
        condition=item.condition,
        estimated_value=item.estimated_value,
        pickup_method=item.pickup_method,
        address=item.address,
        preferred_date=item.preferred_date,
        scheduled_for=item.scheduled_for,
        occasion_type=item.occasion_type,
        honouree_name=item.honouree_name,
        dedication_message=item.dedication_message,
        status=item.status,
        admin_note=item.admin_note,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80] or "cause"
    return f"{base}-{uuid.uuid4().hex[:6]}"


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/payments/config", response_model=PaymentConfigRead)
def payment_config() -> PaymentConfigRead:
    return PaymentConfigRead(
        razorpay_enabled=settings.razorpay_configured,
        gateway_mode="razorpay" if settings.razorpay_configured else "hopepay",
        upi_vpa=settings.ngo_upi_vpa,
        qr_image_url=settings.resolved_qr_image_url(),
        organization_name=settings.ngo_name,
        organization_email=settings.ngo_email,
        organization_phone=settings.ngo_phone,
        organization_address=settings.ngo_address,
        organization_website=settings.ngo_website,
    )


@router.post("/auth/register", response_model=TokenRead, status_code=status.HTTP_201_CREATED)
def register(payload: DonorCreate, db: Session = Depends(get_db)) -> TokenRead:
    if len(settings.jwt_secret_key) < 32:
        raise HTTPException(status_code=503, detail="JWT_SECRET_KEY is not configured.")
    donor = Donor(
        email=payload.email.lower(),
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        phone=payload.phone,
        address=payload.address,
        date_of_birth=payload.date_of_birth,
        anniversary_date=payload.anniversary_date,
        city=payload.city,
        state=payload.state,
        postal_code=payload.postal_code,
        country=payload.country or "India",
        pan_number=payload.pan_number.upper() if payload.pan_number else None,
    )
    db.add(donor)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc
    db.refresh(donor)
    db.add(
        DonorNotification(
            donor_id=donor.id,
            category="Impact",
            title="Welcome to Hope Foundation!",
            body=(
                "Thank you for joining Hope Foundation. Explore active causes, "
                "support programmes, or pledge material contributions anytime."
            ),
            link="/causes",
        )
    )
    db.commit()
    ensure_birthday_notification(db, donor)
    access_token, expires_in = create_access_token(donor)
    return TokenRead(access_token=access_token, expires_in=expires_in, donor=DonorRead.from_donor(donor))


@router.post("/donors", response_model=DonorRead, status_code=status.HTTP_201_CREATED)
def create_donor(
    payload: DonorCreate,
    _: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DonorRead:
    donor = Donor(
        email=payload.email.lower(),
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        phone=payload.phone,
        address=payload.address,
        date_of_birth=payload.date_of_birth,
        anniversary_date=payload.anniversary_date,
        city=payload.city,
        state=payload.state,
        postal_code=payload.postal_code,
        country=payload.country or "India",
        pan_number=payload.pan_number.upper() if payload.pan_number else None,
    )
    db.add(donor)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc
    db.refresh(donor)
    return DonorRead.from_donor(donor)


@router.post("/auth/login", response_model=TokenRead)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenRead:
    donor = db.scalar(select(Donor).where(Donor.email == payload.email.lower()))
    if donor is None or not donor.is_active or not verify_password(
        payload.password, donor.password_hash
    ):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    ensure_birthday_notification(db, donor)
    access_token, expires_in = create_access_token(donor)
    return TokenRead(access_token=access_token, expires_in=expires_in, donor=DonorRead.from_donor(donor))


@router.get("/donors/me", response_model=DonorRead)
def read_my_profile(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> DonorRead:
    ensure_birthday_notification(db, donor)
    return DonorRead.from_donor(donor)


@router.patch("/donors/me", response_model=DonorRead)
def update_my_profile(
    payload: DonorUpdate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> DonorRead:
    data = payload.model_dump(exclude_unset=True)
    prefs = data.pop("preferences", None)
    for field, value in data.items():
        if field == "pan_number" and isinstance(value, str):
            setattr(donor, field, value.strip().upper() or None)
        else:
            setattr(donor, field, value.strip() if isinstance(value, str) else value)
    if prefs is not None:
        donor.preferences_json = json.dumps({k: bool(v) for k, v in prefs.items()})
    db.commit()
    db.refresh(donor)
    ensure_birthday_notification(db, donor)
    return DonorRead.from_donor(donor)


@router.post("/donors/me/change-password")
def change_my_password(
    payload: ChangePasswordRequest,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if not verify_password(payload.current_password, donor.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    donor.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"status": "password_updated"}


@router.get("/donors/me/donations", response_model=list[DonationRead])
def my_donations(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[DonationRead]:
    rows = list(
        db.scalars(
            select(Donation)
            .where(Donation.donor_id == donor.id)
            .order_by(Donation.created_at.desc())
        )
    )
    return [_donation_to_read(row, donor) for row in rows]


@router.get("/donors", response_model=list[DonorRead])
def list_donors(
    q: str | None = Query(default=None, max_length=160),
    active: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    _: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[DonorRead]:
    query = select(Donor)
    if q:
        term = f"%{q.strip()}%"
        query = query.where(Donor.full_name.ilike(term) | Donor.email.ilike(term))
    if active is not None:
        query = query.where(Donor.is_active == active)
    rows = list(db.scalars(query.order_by(Donor.created_at.desc()).offset(offset).limit(limit)))
    return [DonorRead.from_donor(row) for row in rows]


@router.get("/donors/{donor_id}", response_model=DonorRead)
def read_donor(
    donor_id: uuid.UUID,
    _: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DonorRead:
    donor = db.get(Donor, donor_id)
    if donor is None:
        raise HTTPException(status_code=404, detail="Donor not found.")
    return DonorRead.from_donor(donor)


@router.patch("/donors/{donor_id}", response_model=DonorRead)
def update_donor(
    donor_id: uuid.UUID,
    payload: DonorUpdate,
    _: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DonorRead:
    donor = db.get(Donor, donor_id)
    if donor is None:
        raise HTTPException(status_code=404, detail="Donor not found.")
    data = payload.model_dump(exclude_unset=True)
    data.pop("preferences", None)
    for field, value in data.items():
        setattr(donor, field, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(donor)
    return DonorRead.from_donor(donor)


@router.delete("/donors/{donor_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_donor(
    donor_id: uuid.UUID,
    _: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    donor = db.get(Donor, donor_id)
    if donor is None:
        raise HTTPException(status_code=404, detail="Donor not found.")
    donor.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/donations", response_model=DonationRead, status_code=status.HTTP_201_CREATED)
def create_donation(
    payload: DonationCreate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> DonationRead:
    donation = Donation(
        donor_id=donor.id,
        amount=payload.amount.quantize(Decimal("0.01")),
        cause=payload.cause,
        note=payload.note,
        is_anonymous=payload.is_anonymous,
        frequency=payload.frequency,
        occasion_type=payload.occasion_type,
        honouree_name=payload.honouree_name,
        occasion_date=payload.occasion_date,
        dedication_message=payload.dedication_message,
    )
    db.add(donation)
    db.commit()
    db.refresh(donation)
    return _donation_to_read(donation, donor)


@router.get("/donations", response_model=list[DonationRead])
def list_donations(
    donor_id: uuid.UUID | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[DonationRead]:
    query = select(Donation)
    if donor.is_admin:
        if donor_id is not None:
            query = query.where(Donation.donor_id == donor_id)
    else:
        query = query.where(Donation.donor_id == donor.id)
    rows = list(
        db.scalars(query.order_by(Donation.created_at.desc()).offset(offset).limit(limit))
    )
    return [_donation_to_read(row, donor) for row in rows]


@router.post(
    "/donations/{donation_id}/checkout",
    response_model=CheckoutRead,
    status_code=status.HTTP_201_CREATED,
)
def create_checkout(
    donation_id: uuid.UUID,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key", max_length=128),
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> CheckoutRead:
    donation = db.scalar(
        select(Donation).where(Donation.id == donation_id).with_for_update()
    )
    if donation is None or (not donor.is_admin and donation.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Donation not found.")
    if donation.receipt is not None:
        raise HTTPException(status_code=409, detail="This donation has already been paid.")
    if idempotency_key:
        existing = db.scalar(
            select(Payment).where(
                Payment.donor_id == donor.id,
                Payment.idempotency_key == idempotency_key,
            )
        )
        if existing is not None:
            if existing.donation_id != donation.id:
                raise HTTPException(
                    status_code=409, detail="This idempotency key belongs to another donation."
                )
            if existing.gateway_order_id:
                return CheckoutRead(
                    donation_id=donation.id,
                    payment_id=existing.id,
                    key_id=payments.require_razorpay()[0],
                    order_id=existing.gateway_order_id,
                    amount=int(existing.amount * 100),
                    currency=existing.currency,
                )
            raise HTTPException(
                status_code=409,
                detail="The previous checkout attempt failed; use a new idempotency key.",
            )

    active_payment = db.scalar(
        select(Payment).where(
            Payment.donation_id == donation.id,
            Payment.status == PaymentStatus.created,
        )
    )
    if active_payment is not None:
        if not active_payment.gateway_order_id:
            raise HTTPException(
                status_code=409,
                detail="A checkout order is being created; retry shortly.",
            )
        return CheckoutRead(
            donation_id=donation.id,
            payment_id=active_payment.id,
            key_id=payments.require_razorpay()[0],
            order_id=active_payment.gateway_order_id,
            amount=int(active_payment.amount * 100),
            currency=active_payment.currency,
        )

    payments.require_razorpay()
    payment = Payment(
        donation_id=donation.id,
        donor_id=donation.donor_id,
        amount=donation.amount,
        currency=donation.currency,
        payment_method="razorpay",
        idempotency_key=idempotency_key,
    )
    db.add(payment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="The checkout request was duplicated; retry with the same key."
        ) from exc
    db.refresh(payment)

    try:
        order = payments.create_order(payment.amount, payment.currency, str(donation.id))
    except HTTPException as exc:
        payment.status = PaymentStatus.failed
        payment.failure_reason = str(exc.detail)[:500]
        db.commit()
        raise
    payment.gateway_order_id = order["id"]
    db.commit()
    return CheckoutRead(
        donation_id=donation.id,
        payment_id=payment.id,
        key_id=payments.require_razorpay()[0],
        order_id=order["id"],
        amount=order["amount"],
        currency=order["currency"],
    )


@router.post(
    "/donations/{donation_id}/gateway-checkout",
    response_model=GatewayCheckoutRead,
    status_code=status.HTTP_201_CREATED,
)
def create_gateway_checkout(
    donation_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> GatewayCheckoutRead:
    donation = db.scalar(select(Donation).where(Donation.id == donation_id).with_for_update())
    if donation is None or (not donor.is_admin and donation.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Donation not found.")
    if donation.receipt is not None:
        raise HTTPException(status_code=409, detail="This donation has already been paid.")

    payment = db.scalar(
        select(Payment).where(
            Payment.donation_id == donation.id,
            Payment.status == PaymentStatus.created,
        )
    )
    if payment is None:
        order_id = f"HOPE-ORD-{datetime.now(timezone.utc):%Y%m%d}-{uuid.uuid4().hex[:8].upper()}"
        payment = Payment(
            donation_id=donation.id,
            donor_id=donation.donor_id,
            amount=donation.amount,
            currency=donation.currency,
            gateway_order_id=order_id,
        )
        db.add(payment)
        db.commit()
        db.refresh(payment)

    order_ref = payment.gateway_order_id or f"HOPE-ORD-{uuid.uuid4().hex[:8].upper()}"
    upi_url = (
        f"upi://pay?pa={quote(settings.ngo_upi_vpa)}"
        f"&pn={quote(settings.ngo_name)}"
        f"&am={donation.amount:.2f}"
        f"&cu=INR"
        f"&tn={quote(f'Donation {order_ref}')}"
    )
    return GatewayCheckoutRead(
        donation_id=donation.id,
        payment_id=payment.id,
        order_id=order_ref,
        amount=donation.amount,
        amount_paise=int(donation.amount * 100),
        currency=donation.currency,
        upi_vpa=settings.ngo_upi_vpa,
        upi_intent_url=upi_url,
        organization_name=settings.ngo_name,
    )


@router.post("/donations/{donation_id}/gateway-confirm", response_model=PaymentRead)
def confirm_gateway_payment(
    donation_id: uuid.UUID,
    payload: GatewayConfirmRequest,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> PaymentRead:
    donation = db.scalar(select(Donation).where(Donation.id == donation_id).with_for_update())
    if donation is None or (not donor.is_admin and donation.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Donation not found.")

    payment = db.scalar(
        select(Payment)
        .where(Payment.donation_id == donation.id)
        .order_by(Payment.created_at.desc())
        .with_for_update()
    )
    if payment is None:
        payment = Payment(
            donation_id=donation.id,
            donor_id=donation.donor_id,
            amount=donation.amount,
            currency=donation.currency,
            gateway_order_id=f"HOPE-ORD-{datetime.now(timezone.utc):%Y%m%d}-{uuid.uuid4().hex[:8].upper()}",
        )
        db.add(payment)
        db.flush()

    if payment.status == PaymentStatus.succeeded and donation.receipt is not None:
        return PaymentRead(
            id=payment.id,
            donation_id=payment.donation_id,
            amount=payment.amount,
            currency=payment.currency,
            status=payment.status,
            payment_method=payment.payment_method,
            payer_reference=payment.payer_reference,
            gateway_order_id=payment.gateway_order_id,
            gateway_payment_id=payment.gateway_payment_id,
            failure_reason=payment.failure_reason,
            verified_at=payment.verified_at,
            created_at=payment.created_at,
            receipt_id=donation.receipt.id,
            receipt_number=donation.receipt.receipt_number,
        )

    tx_ref = (payload.utr_reference or "").strip() or f"HPAY-{uuid.uuid4().hex[:10].upper()}"
    payment.payment_method = payload.payment_method
    payment.payer_reference = (payload.payer_reference or "").strip() or None
    payment.gateway_payment_id = tx_ref
    payment.status = PaymentStatus.succeeded
    payment.failure_reason = None
    payment.verified_at = datetime.now(timezone.utc)
    donation.payment_method = payload.payment_method
    receipt = _issue_payment_receipt(db, payment)
    db.commit()
    db.refresh(payment)
    db.refresh(receipt)

    email_status, wa_status = notify_monetary_donation(db, donor, donation, receipt, tx_ref)
    db.commit()

    return PaymentRead(
        id=payment.id,
        donation_id=payment.donation_id,
        amount=payment.amount,
        currency=payment.currency,
        status=payment.status,
        payment_method=payment.payment_method,
        payer_reference=payment.payer_reference,
        gateway_order_id=payment.gateway_order_id,
        gateway_payment_id=payment.gateway_payment_id,
        failure_reason=payment.failure_reason,
        verified_at=payment.verified_at,
        created_at=payment.created_at,
        receipt_id=receipt.id,
        receipt_number=receipt.receipt_number,
        email_status=email_status,
        whatsapp_status=wa_status,
    )


@router.post("/payments/verify", response_model=PaymentRead)
def verify_payment(
    payload: PaymentVerify,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> Payment:
    payment = db.scalar(
        select(Payment)
        .where(Payment.gateway_order_id == payload.razorpay_order_id)
        .with_for_update()
    )
    if payment is None or (not donor.is_admin and payment.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Payment order not found.")
    if not payments.verify_checkout_signature(
        payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature
    ):
        raise HTTPException(status_code=400, detail="Payment signature verification failed.")
    if payment.status == PaymentStatus.succeeded:
        if payment.gateway_payment_id == payload.razorpay_payment_id:
            return payment
        raise HTTPException(status_code=409, detail="A different payment already completed this order.")
    provider_payment = payments.fetch_payment(payload.razorpay_payment_id)
    if provider_payment.get("id") != payload.razorpay_payment_id:
        raise HTTPException(status_code=400, detail="Payment provider returned a different transaction.")
    payment = _finalize_payment(db, payment, provider_payment)
    return payment


@router.post("/payments/{payment_id}/failure", response_model=PaymentRead)
def record_payment_failure(
    payment_id: uuid.UUID,
    payload: PaymentFailure,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> Payment:
    payment = db.scalar(
        select(Payment).where(Payment.id == payment_id).with_for_update()
    )
    if payment is None or (not donor.is_admin and payment.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Payment not found.")
    if payment.status == PaymentStatus.succeeded:
        raise HTTPException(status_code=409, detail="A successful payment cannot be marked failed.")
    if not payment.gateway_order_id:
        raise HTTPException(status_code=409, detail="No payment-provider order exists for this attempt.")
    provider_payment = payments.fetch_payment(payload.razorpay_payment_id)
    if (
        provider_payment.get("id") != payload.razorpay_payment_id
        or provider_payment.get("status") != "failed"
        or provider_payment.get("order_id") != payment.gateway_order_id
    ):
        raise HTTPException(
            status_code=409,
            detail="The provider has not confirmed that this payment attempt failed.",
        )
    existing = db.scalar(
        select(Payment).where(
            Payment.gateway_payment_id == payload.razorpay_payment_id,
            Payment.id != payment.id,
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="This provider transaction was already recorded.")
    payment.status = PaymentStatus.failed
    payment.gateway_payment_id = payload.razorpay_payment_id
    payment.failure_reason = str(
        provider_payment.get("error_description") or payload.reason
    )[:500]
    db.commit()
    db.refresh(payment)
    return payment


@router.post("/payments/razorpay/webhook", status_code=status.HTTP_204_NO_CONTENT)
async def razorpay_webhook(
    request: Request,
    db: Session = Depends(get_db),
    signature: str | None = Header(default=None, alias="X-Razorpay-Signature"),
) -> Response:
    body = await request.body()
    if not signature or not payments.verify_webhook_signature(body, signature):
        raise HTTPException(status_code=400, detail="Webhook signature verification failed.")
    try:
        event = json.loads(body)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Webhook payload is not valid JSON.") from exc

    if not isinstance(event, dict):
        raise HTTPException(status_code=400, detail="Webhook payload must be a JSON object.")
    event_type = event.get("event")
    payload = event.get("payload")
    payment_payload = payload.get("payment") if isinstance(payload, dict) else None
    entity = payment_payload.get("entity") if isinstance(payment_payload, dict) else None
    if not isinstance(entity, dict):
        raise HTTPException(status_code=400, detail="Webhook payment data is malformed.")
    order_id = entity.get("order_id")
    if event_type not in {"payment.captured", "payment.failed"} or not order_id:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    payment = db.scalar(
        select(Payment).where(Payment.gateway_order_id == order_id).with_for_update()
    )
    if payment is None:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    if event_type == "payment.captured":
        _finalize_payment(db, payment, entity)
    elif payment.status != PaymentStatus.succeeded:
        provider_payment_id = entity.get("id")
        if entity.get("status") != "failed" or not provider_payment_id:
            raise HTTPException(status_code=400, detail="Failed-payment webhook data is incomplete.")
        existing = db.scalar(
            select(Payment).where(Payment.gateway_payment_id == provider_payment_id)
        )
        if existing is not None and existing.id != payment.id:
            raise HTTPException(status_code=409, detail="This provider transaction was already recorded.")
        payment.status = PaymentStatus.failed
        payment.gateway_payment_id = provider_payment_id
        payment.failure_reason = str(
            entity.get("error_description") or "Payment failed at the provider."
        )[:500]
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/material-donations",
    response_model=MaterialDonationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_material_donation(
    payload: MaterialDonationCreate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> MaterialDonationRead:
    item = MaterialDonation(donor_id=donor.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    email_status, wa_status = notify_material_donation(db, donor, item)
    db.commit()
    res = _material_to_read(item, donor)
    res.email_status = email_status
    res.whatsapp_status = wa_status
    return res


@router.get("/material-donations", response_model=list[MaterialDonationRead])
def list_material_donations(
    item_status: MaterialStatus | None = Query(default=None, alias="status"),
    donor_id: uuid.UUID | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[MaterialDonationRead]:
    query = select(MaterialDonation)
    if not donor.is_admin:
        query = query.where(MaterialDonation.donor_id == donor.id)
    elif donor_id is not None:
        query = query.where(MaterialDonation.donor_id == donor_id)
    if item_status is not None:
        query = query.where(MaterialDonation.status == item_status)
    rows = list(
        db.scalars(query.order_by(MaterialDonation.created_at.desc()).offset(offset).limit(limit))
    )
    return [_material_to_read(row, donor) for row in rows]


@router.get("/material-donations/{material_id}", response_model=MaterialDonationRead)
def read_material_donation(
    material_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> MaterialDonationRead:
    item = db.get(MaterialDonation, material_id)
    if item is None or (not donor.is_admin and item.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Material donation not found.")
    return _material_to_read(item, donor)


@router.post(
    "/admin/material-donations/{material_id}/decision",
    response_model=MaterialDonationRead,
)
def decide_material_donation(
    material_id: uuid.UUID,
    payload: MaterialDecision,
    admin: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MaterialDonationRead:
    item = db.scalar(
        select(MaterialDonation)
        .where(MaterialDonation.id == material_id)
        .with_for_update()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Material donation not found.")
    if item.status != MaterialStatus.pending_approval:
        raise HTTPException(status_code=409, detail="Only pending items can be approved or rejected.")
    item.status = MaterialStatus(payload.status)
    item.admin_note = payload.admin_note
    db.commit()
    db.refresh(item)
    return _material_to_read(item, item.donor or admin)


@router.post(
    "/admin/material-donations/{material_id}/schedule",
    response_model=MaterialDonationRead,
)
def schedule_material_donation(
    material_id: uuid.UUID,
    payload: MaterialSchedule,
    admin: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MaterialDonationRead:
    item = db.scalar(
        select(MaterialDonation)
        .where(MaterialDonation.id == material_id)
        .with_for_update()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Material donation not found.")
    if item.status != MaterialStatus.approved:
        raise HTTPException(status_code=409, detail="Only approved items can be scheduled.")
    if payload.scheduled_for <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="The schedule time must be in the future.")
    item.scheduled_for = payload.scheduled_for
    item.status = MaterialStatus.scheduled
    item.admin_note = payload.admin_note
    db.commit()
    db.refresh(item)
    return _material_to_read(item, item.donor or admin)


@router.post(
    "/admin/material-donations/{material_id}/receive",
    response_model=MaterialDonationRead,
)
def confirm_material_receipt(
    material_id: uuid.UUID,
    payload: MaterialReceive,
    admin: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MaterialDonationRead:
    item = db.scalar(
        select(MaterialDonation)
        .where(MaterialDonation.id == material_id)
        .with_for_update()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Material donation not found.")
    if item.status != MaterialStatus.scheduled:
        raise HTTPException(status_code=409, detail="Only scheduled items can be confirmed as received.")
    item.status = MaterialStatus.received
    item.admin_note = payload.confirmation_note
    _new_receipt(
        db,
        donor_id=item.donor_id,
        kind=ReceiptKind.material,
        material_donation_id=item.id,
    )
    db.commit()
    db.refresh(item)
    recipient_donor = item.donor or admin
    notify_material_donation(db, recipient_donor, item, received=True)
    db.commit()
    return _material_to_read(item, recipient_donor)


@router.get("/receipts", response_model=list[ReceiptRead])
def list_receipts(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[Receipt]:
    query = select(Receipt)
    if not donor.is_admin:
        query = query.where(Receipt.donor_id == donor.id)
    return list(db.scalars(query.order_by(Receipt.issued_at.desc())))


@router.get("/receipts/{receipt_id}", response_model=ReceiptRead)
def read_receipt(
    receipt_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> Receipt:
    receipt = db.get(Receipt, receipt_id)
    if receipt is None or (not donor.is_admin and receipt.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Receipt not found.")
    return receipt


@router.get("/receipts/{receipt_id}/document", response_class=HTMLResponse)
def receipt_document(
    receipt_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> HTMLResponse:
    receipt = db.get(Receipt, receipt_id)
    if receipt is None or (not donor.is_admin and receipt.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Receipt not found.")
    if receipt.kind == ReceiptKind.monetary:
        if receipt.donation is None or receipt.donation.receipt is None:
            raise HTTPException(status_code=409, detail="The monetary receipt is incomplete.")
    elif receipt.material_donation is None:
        raise HTTPException(status_code=409, detail="The material receipt is incomplete.")
    return HTMLResponse(content=render_printable_receipt_html(receipt))


@router.post("/receipts/{receipt_id}/resend-email")
def resend_receipt_email(
    receipt_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    receipt = db.get(Receipt, receipt_id)
    if receipt is None or (not donor.is_admin and receipt.donor_id != donor.id):
        raise HTTPException(status_code=404, detail="Receipt not found.")
    if receipt.kind == ReceiptKind.monetary and receipt.donation is not None:
        tx_id = next(
            (p.gateway_payment_id for p in reversed(receipt.donation.payments) if p.gateway_payment_id),
            None,
        )
        email_status, wa_status = notify_monetary_donation(
            db, receipt.donor, receipt.donation, receipt, tx_id
        )
        db.commit()
        return {"email_status": email_status, "whatsapp_status": wa_status}
    if receipt.material_donation is not None:
        email_status, wa_status = notify_material_donation(db, receipt.donor, receipt.material_donation)
        db.commit()
        return {"email_status": email_status, "whatsapp_status": wa_status}
    raise HTTPException(status_code=409, detail="Receipt is incomplete.")


@router.get("/causes", response_model=list[CauseRead])
def list_causes(db: Session = Depends(get_db)) -> list[CauseRead]:
    causes = ensure_default_causes(db)
    paid_rows = db.execute(
        select(Donation.cause, func.coalesce(func.sum(Payment.amount), 0))
        .join(Payment, Payment.donation_id == Donation.id)
        .where(Payment.status == PaymentStatus.succeeded)
        .group_by(Donation.cause)
    ).all()
    totals_by_title = {str(cause_name).lower(): Decimal(total) for cause_name, total in paid_rows}
    result: list[CauseRead] = []
    for c in causes:
        extra = totals_by_title.get(c.title.lower(), Decimal("0.00")) + totals_by_title.get(
            c.slug.lower(), Decimal("0.00")
        )
        result.append(
            CauseRead(
                id=c.id,
                slug=c.slug,
                title=c.title,
                category=c.category,
                description=c.description,
                impact_summary=c.impact_summary,
                location=c.location,
                goal_amount=c.goal_amount,
                raised_amount=c.base_raised_amount + extra,
                image_url=c.image_url,
                is_community_proposed=c.is_community_proposed,
                status=c.status,
                created_by_donor_id=c.created_by_donor_id,
                created_at=c.created_at,
            )
        )
    return result


@router.post("/causes", response_model=CauseRead, status_code=status.HTTP_201_CREATED)
def create_cause(
    payload: CauseCreate,
    admin: Donor = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CauseRead:
    ensure_default_causes(db)
    cause = Cause(
        slug=_slugify(payload.title),
        title=payload.title,
        category=payload.category,
        description=payload.description,
        impact_summary=payload.impact_summary,
        location=payload.location,
        goal_amount=payload.goal_amount.quantize(Decimal("0.01")),
        base_raised_amount=Decimal("0.00"),
        image_url="https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
        is_community_proposed=False,
        status="active",
        created_by_donor_id=admin.id,
    )
    db.add(cause)
    db.commit()
    db.refresh(cause)
    return CauseRead(
        id=cause.id,
        slug=cause.slug,
        title=cause.title,
        category=cause.category,
        description=cause.description,
        impact_summary=cause.impact_summary,
        location=cause.location,
        goal_amount=cause.goal_amount,
        raised_amount=cause.base_raised_amount,
        image_url=cause.image_url,
        is_community_proposed=cause.is_community_proposed,
        status=cause.status,
        created_by_donor_id=cause.created_by_donor_id,
        created_at=cause.created_at,
    )


@router.get("/cause-discussions", response_model=list[CauseDiscussionRead])
def list_cause_discussions(
    cause_id: uuid.UUID | None = None,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[CauseDiscussion]:
    query = select(CauseDiscussion)
    if not donor.is_admin:
        query = query.where(CauseDiscussion.donor_id == donor.id)
    if cause_id is not None:
        query = query.where(CauseDiscussion.cause_id == cause_id)
    return list(db.scalars(query.order_by(CauseDiscussion.created_at.desc())))


@router.post(
    "/cause-discussions",
    response_model=CauseDiscussionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_cause_discussion(
    payload: CauseDiscussionCreate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> CauseDiscussion:
    entry = CauseDiscussion(
        cause_id=payload.cause_id,
        donor_id=donor.id,
        sender_role="ngo" if donor.is_admin else "donor",
        sender_name=donor.full_name,
        topic=payload.topic,
        message=payload.message,
    )
    db.add(entry)
    db.add(
        DonorNotification(
            donor_id=donor.id,
            category="Cause",
            title=f"Community suggestion submitted: {payload.topic}",
            body="Thank you! Our programme team has received your community need suggestion for review.",
            link="/communication/messages",
        )
    )
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/experiences", response_model=list[ExperienceRead])
def list_experiences(db: Session = Depends(get_db)) -> list[ExperienceRead]:
    rows = list(db.scalars(select(DonorExperience).order_by(DonorExperience.created_at.desc())))
    return [
        ExperienceRead(
            id=r.id,
            donor_id=r.donor_id,
            donor_name="Anonymous Supporter" if r.is_anonymous else r.donor_name,
            cause_title=r.cause_title,
            title=r.title,
            story=r.story,
            rating=r.rating,
            is_anonymous=r.is_anonymous,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/experiences", response_model=ExperienceRead, status_code=status.HTTP_201_CREATED)
def create_experience(
    payload: ExperienceCreate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> ExperienceRead:
    exp = DonorExperience(
        donor_id=donor.id,
        donor_name=donor.full_name,
        cause_title=payload.cause_title,
        title=payload.title,
        story=payload.story,
        rating=payload.rating,
        is_anonymous=payload.is_anonymous,
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return ExperienceRead(
        id=exp.id,
        donor_id=exp.donor_id,
        donor_name="Anonymous Supporter" if exp.is_anonymous else exp.donor_name,
        cause_title=exp.cause_title,
        title=exp.title,
        story=exp.story,
        rating=exp.rating,
        is_anonymous=exp.is_anonymous,
        created_at=exp.created_at,
    )


@router.get("/notifications", response_model=list[NotificationRead])
def list_notifications(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[DonorNotification]:
    ensure_birthday_notification(db, donor)
    return list(
        db.scalars(
            select(DonorNotification)
            .where(DonorNotification.donor_id == donor.id)
            .order_by(DonorNotification.created_at.desc())
            .limit(100)
        )
    )


@router.post("/notifications/{notification_id}/read", response_model=NotificationRead)
def mark_notification_read(
    notification_id: uuid.UUID,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> DonorNotification:
    item = db.get(DonorNotification, notification_id)
    if item is None or item.donor_id != donor.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    item.is_read = True
    db.commit()
    db.refresh(item)
    return item


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    items = list(
        db.scalars(
            select(DonorNotification).where(
                DonorNotification.donor_id == donor.id, DonorNotification.is_read.is_(False)
            )
        )
    )
    for item in items:
        item.is_read = True
    db.commit()
    return {"updated": len(items)}


@router.get("/notification-logs", response_model=list[NotificationLogRead])
def list_notification_logs(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[NotificationLog]:
    return list(
        db.scalars(
            select(NotificationLog)
            .where(NotificationLog.donor_id == donor.id)
            .order_by(NotificationLog.created_at.desc())
            .limit(100)
        )
    )


@router.post("/inquiries", response_model=InquiryRead, status_code=status.HTTP_201_CREATED)
def create_inquiry(
    payload: InquiryCreate,
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> ContactInquiry:
    resolved_category = payload.category
    if payload.category.lower().startswith("custom") and payload.custom_category:
        resolved_category = f"Custom: {payload.custom_category.strip()}"

    ticket = f"INQ-{datetime.now(timezone.utc):%Y%m%d}-{uuid.uuid4().hex[:6].upper()}"
    inquiry = ContactInquiry(
        ticket_number=ticket,
        donor_id=donor.id,
        name=payload.name,
        email=payload.email.lower(),
        phone=payload.phone or donor.phone,
        category=resolved_category,
        subject=payload.subject,
        message=payload.message,
        status="received",
    )
    db.add(inquiry)
    db.add(
        DonorNotification(
            donor_id=donor.id,
            category="Inquiry",
            title=f"Inquiry {ticket} received",
            body=f"Your message regarding '{payload.subject}' ({resolved_category}) has been saved for Hope Foundation.",
            link="/communication/contact",
        )
    )
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.get("/inquiries", response_model=list[InquiryRead])
def list_inquiries(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> list[ContactInquiry]:
    query = select(ContactInquiry)
    if not donor.is_admin:
        query = query.where(ContactInquiry.donor_id == donor.id)
    return list(db.scalars(query.order_by(ContactInquiry.created_at.desc())))


@router.get("/dashboard/stats", response_model=DashboardStats)
def dashboard_stats(
    donor: Donor = Depends(get_current_donor),
    db: Session = Depends(get_db),
) -> DashboardStats:
    ensure_default_causes(db)
    is_birthday_today, days_until_birthday = ensure_birthday_notification(db, donor)

    donor_filter = [] if donor.is_admin else [Donation.donor_id == donor.id]
    material_filter = (
        [] if donor.is_admin else [MaterialDonation.donor_id == donor.id]
    )
    donor_count = (
        db.scalar(select(func.count(Donor.id)).where(Donor.is_active.is_(True))) or 0
        if donor.is_admin
        else 1
    )
    donation_count = db.scalar(
        select(func.count(func.distinct(Donation.id)))
        .join(Payment, Payment.donation_id == Donation.id)
        .where(Payment.status == PaymentStatus.succeeded, *donor_filter)
    ) or 0
    verified_total = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .join(Donation, Payment.donation_id == Donation.id)
        .where(Payment.status == PaymentStatus.succeeded, *donor_filter)
    ) or Decimal("0.00")
    material_count = db.scalar(
        select(func.count(MaterialDonation.id)).where(*material_filter)
    ) or 0
    pending_material_count = db.scalar(
        select(func.count(MaterialDonation.id)).where(
            MaterialDonation.status == MaterialStatus.pending_approval,
            *material_filter,
        )
    ) or 0
    community_total = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.status == PaymentStatus.succeeded
        )
    ) or Decimal("0.00")
    causes_count = db.scalar(select(func.count(Cause.id))) or 0
    experiences_count = db.scalar(select(func.count(DonorExperience.id))) or 0
    unread_notifications = (
        db.scalar(
            select(func.count(DonorNotification.id)).where(
                DonorNotification.donor_id == donor.id,
                DonorNotification.is_read.is_(False),
            )
        )
        or 0
    )
    return DashboardStats(
        donor_count=donor_count,
        monetary_donation_count=donation_count,
        verified_monetary_total=verified_total,
        material_donation_count=material_count,
        pending_material_count=pending_material_count,
        community_total_raised=community_total,
        causes_count=causes_count,
        experiences_count=experiences_count,
        unread_notifications=unread_notifications,
        is_birthday_today=is_birthday_today,
        days_until_birthday=days_until_birthday,
    )
