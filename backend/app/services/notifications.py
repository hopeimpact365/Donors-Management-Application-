from __future__ import annotations

import base64
import html
import json
import logging
import smtplib
from datetime import date, datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr

import requests
from sqlalchemy.orm import Session

from app.models import (
    Donation,
    Donor,
    DonorNotification,
    MaterialDonation,
    NotificationLog,
    Receipt,
)
from app.settings import PROJECT_ROOT, settings

logger = logging.getLogger(__name__)


def load_logo_data_uri() -> str:
    """Return a base64 data URI for the original Hope Foundation logo if present."""
    candidates = [
        PROJECT_ROOT / "public" / "assets" / "logo.jpeg",
        PROJECT_ROOT / "dist" / "assets" / "logo-BgD9HKYX.jpeg",
    ]
    for path in candidates:
        if path.is_file():
            encoded = base64.b64encode(path.read_bytes()).decode("ascii")
            return f"data:image/jpeg;base64,{encoded}"
    return ""


def normalize_whatsapp_phone(raw_phone: str | None) -> str | None:
    digits = "".join(ch for ch in (raw_phone or "") if ch.isdigit())
    if not digits:
        return None
    if len(digits) == 10:
        return f"91{digits}"
    return digits


def _donor_pref_enabled(donor: Donor, key: str, default: bool = True) -> bool:
    if not donor.preferences_json:
        return default
    try:
        parsed = json.loads(donor.preferences_json)
        if isinstance(parsed, dict) and key in parsed:
            return bool(parsed[key])
    except json.JSONDecodeError:
        pass
    return default


def _send_smtp_email(recipient: str, subject: str, text_body: str, html_body: str) -> tuple[str, str]:
    if not settings.email_enabled:
        return "skipped", "Email notifications are disabled."
    if not settings.smtp_configured:
        return "ready", "Email receipt prepared (set SMTP_HOST & credentials in .env for live inbox delivery)."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.smtp_from_name, settings.smtp_from_email))
    msg["To"] = recipient
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    timeout = max(2, int(settings.smtp_timeout_seconds))
    try:
        if settings.smtp_use_ssl:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=timeout) as server:
                if settings.smtp_username:
                    server.login(settings.smtp_username, settings.smtp_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=timeout) as server:
                server.ehlo()
                if settings.smtp_use_tls:
                    server.starttls()
                    server.ehlo()
                if settings.smtp_username:
                    server.login(settings.smtp_username, settings.smtp_password)
                server.send_message(msg)
        return "sent", f"Official email sent to {recipient}."
    except Exception as exc:
        logger.warning("SMTP dispatch failed for %s: %s", recipient, exc)
        return "failed", f"SMTP delivery error: {str(exc)[:220]}"


def _send_whatsapp_message(phone: str | None, message: str) -> tuple[str, str, str]:
    """Send an automated organization WhatsApp confirmation to the donor's phone."""
    target = normalize_whatsapp_phone(phone)
    if not target:
        return "skipped", "No donor phone number on file for WhatsApp confirmation.", "Not provided"

    if settings.twilio_whatsapp_configured:
        url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json"
        from_val = settings.twilio_whatsapp_from
        if not from_val.startswith("whatsapp:"):
            from_val = f"whatsapp:{from_val}"
        try:
            res = requests.post(
                url,
                auth=(settings.twilio_account_sid, settings.twilio_auth_token),
                data={"From": from_val, "To": f"whatsapp:+{target}", "Body": message},
                timeout=10,
            )
            res.raise_for_status()
            return "sent", f"WhatsApp confirmation sent by Hope Foundation to +{target}.", f"+{target}"
        except requests.RequestException as exc:
            logger.warning("Twilio WhatsApp failed for %s: %s", target, exc)
            return "failed", f"Twilio WhatsApp error: {str(exc)[:220]}", f"+{target}"

    if settings.whatsapp_cloud_configured:
        url = f"https://graph.facebook.com/v20.0/{settings.whatsapp_phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {settings.whatsapp_api_token}",
            "Content-Type": "application/json",
        }
        payload = {
            "messaging_product": "whatsapp",
            "to": target,
            "type": "text",
            "text": {"body": message},
        }
        try:
            res = requests.post(url, headers=headers, json=payload, timeout=10)
            res.raise_for_status()
            return "sent", f"WhatsApp confirmation sent by Hope Foundation to +{target}.", f"+{target}"
        except requests.RequestException as exc:
            logger.warning("WhatsApp Cloud API failed for %s: %s", target, exc)
            return "failed", f"WhatsApp API error: {str(exc)[:220]}", f"+{target}"

    return (
        "ready",
        f"WhatsApp receipt queued for +{target} (configure WhatsApp Cloud API or Twilio in .env for live dispatch).",
        f"+{target}",
    )


def _render_email_shell(title: str, subtitle: str, body_html: str) -> str:
    logo_uri = load_logo_data_uri()
    logo_tag = (
        f'<img src="{logo_uri}" alt="Hope Foundation Logo" '
        'style="width:52px;height:52px;border-radius:12px;object-fit:cover;border:2px solid rgba(255,255,255,0.28);background:#fff;" />'
        if logo_uri
        else ""
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f6f3;font-family:'Inter',Arial,sans-serif;color:#14281f;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d7e3dc;">
          <tr>
            <td style="background:linear-gradient(135deg,#0f3d2e 0%,#14533d 100%);padding:24px 28px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:64px;vertical-align:middle;">{logo_tag}</td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#d6eee2;font-weight:700;">{html.escape(settings.ngo_name)}</div>
                    <h1 style="margin:6px 0 0;font-size:21px;line-height:1.3;font-weight:700;color:#ffffff;">{html.escape(title)}</h1>
                    <p style="margin:4px 0 0;font-size:13px;color:#cfe4d8;">{html.escape(subtitle)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              {body_html}
              <div style="margin-top:24px;padding-top:18px;border-top:1px solid #e1ebe5;font-size:13px;line-height:1.6;color:#4a6357;">
                <strong style="color:#0f3d2e;">{html.escape(settings.ngo_name)}</strong><br />
                {html.escape(settings.ngo_address)}<br />
                Phone: {html.escape(settings.ngo_phone)} · Email: {html.escape(settings.ngo_email)} · {html.escape(settings.ngo_website)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def render_printable_receipt_html(receipt: Receipt) -> str:
    """Render an official printable Bottle-Green receipt with Hope Foundation logo & registered address."""
    logo_uri = load_logo_data_uri()
    logo_html = (
        f'<img src="{logo_uri}" alt="Hope Foundation" class="logo" />'
        if logo_uri
        else '<div class="logo-fallback">HF</div>'
    )
    donor = receipt.donor
    issued_str = receipt.issued_at.strftime("%d %B %Y, %I:%M %p UTC")

    tribute_rows = ""
    if receipt.kind.value == "monetary":
        donation = receipt.donation
        assert donation is not None
        latest_payment = next(
            (p for p in reversed(donation.payments) if p.status.value == "succeeded"),
            donation.payments[-1] if donation.payments else None,
        )
        tx_id = latest_payment.gateway_payment_id if latest_payment else "-"
        method_label = (donation.payment_method or (latest_payment.payment_method if latest_payment else None) or "Online Gateway").upper()
        amount_display = f"INR {donation.amount:,.2f}"
        if donation.occasion_type or donation.honouree_name:
            tribute_rows = (
                f"<tr><th>Special Occasion / Tribute</th><td>{html.escape(donation.occasion_type or 'Dedication')}"
                + (f" — {html.escape(donation.honouree_name)}" if donation.honouree_name else "")
                + (f"<br><small>{html.escape(donation.dedication_message)}</small>" if donation.dedication_message else "")
                + "</td></tr>"
            )
        details_rows = f"""
        <tr><th>Contribution Type</th><td>Monetary Donation ({html.escape(donation.frequency.replace('_', ' ').title())})</td></tr>
        <tr><th>Cause Supported</th><td>{html.escape(donation.cause)}</td></tr>
        <tr><th>Amount Received</th><td><strong>{html.escape(amount_display)}</strong></td></tr>
        <tr><th>Payment Method</th><td>{html.escape(method_label)}</td></tr>
        <tr><th>Transaction Reference</th><td class="mono">{html.escape(str(tx_id or '-'))}</td></tr>
        {tribute_rows}
        """
    else:
        item = receipt.material_donation
        assert item is not None
        if item.occasion_type or item.honouree_name:
            tribute_rows = (
                f"<tr><th>Special Occasion / Tribute</th><td>{html.escape(item.occasion_type or 'Dedication')}"
                + (f" — {html.escape(item.honouree_name)}" if item.honouree_name else "")
                + (f"<br><small>{html.escape(item.dedication_message)}</small>" if item.dedication_message else "")
                + "</td></tr>"
            )
        val_text = f"INR {item.estimated_value:,.2f}" if item.estimated_value is not None else "Not specified"
        details_rows = f"""
        <tr><th>Contribution Type</th><td>Material / In-Kind Donation ({html.escape(item.category)})</td></tr>
        <tr><th>Item Donated</th><td><strong>{html.escape(item.item_name)}</strong> ({html.escape(item.condition)})</td></tr>
        <tr><th>Quantity</th><td>{item.quantity} {html.escape(item.unit)}</td></tr>
        <tr><th>Estimated Value</th><td>{html.escape(val_text)}</td></tr>
        <tr><th>Logistics</th><td>{html.escape(item.pickup_method.value.title())} — {html.escape(item.address)}</td></tr>
        <tr><th>Status</th><td>Confirmed &amp; Received by Hope Foundation</td></tr>
        {tribute_rows}
        """

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Hope Foundation Receipt {html.escape(receipt.receipt_number)}</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      padding: 28px 16px;
      font-family: 'Segoe UI', Inter, Arial, sans-serif;
      background: #f2f6f3;
      color: #14281f;
    }}
    .sheet {{
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cfe0d6;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 18px 40px rgba(15, 61, 46, 0.08);
    }}
    .banner {{
      background: linear-gradient(135deg, #0f3d2e 0%, #14533d 100%);
      color: #ffffff;
      padding: 26px 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
    }}
    .brand {{
      display: flex;
      align-items: center;
      gap: 16px;
    }}
    .logo {{
      width: 64px;
      height: 64px;
      border-radius: 14px;
      object-fit: cover;
      border: 2px solid rgba(255,255,255,0.3);
      background: #fff;
    }}
    .logo-fallback {{
      width: 64px;
      height: 64px;
      border-radius: 14px;
      background: #1b6b4f;
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 22px;
    }}
    .brand h1 {{ margin: 0; font-size: 24px; }}
    .brand p {{ margin: 4px 0 0; font-size: 12.5px; color: #d4e8dc; line-height: 1.45; }}
    .receipt-tag {{ text-align: right; }}
    .receipt-tag span {{
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255,255,255,0.16);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }}
    .receipt-tag strong {{ display: block; margin-top: 8px; font-size: 15px; font-family: monospace; }}
    .content {{ padding: 28px 32px; }}
    .meta-grid {{
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 22px;
      padding: 16px 18px;
      border-radius: 12px;
      background: #f6faf7;
      border: 1px solid #dbe7df;
    }}
    .meta-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #547062; font-weight: 700; }}
    .meta-value {{ margin-top: 4px; font-size: 14px; font-weight: 600; color: #102a20; }}
    table.details {{ width: 100%; border-collapse: collapse; margin-bottom: 22px; }}
    table.details th, table.details td {{
      padding: 11px 12px;
      border-bottom: 1px solid #e2ece6;
      text-align: left;
      font-size: 14px;
      vertical-align: top;
    }}
    table.details th {{ width: 34%; color: #4c695b; font-weight: 600; }}
    .mono {{ font-family: monospace; font-size: 13px; }}
    .footer-note {{
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      padding-top: 18px;
      border-top: 1px dashed #c8dacd;
      font-size: 12.5px;
      color: #4f6a5c;
    }}
    .sig-box {{ text-align: right; }}
    .sig-line {{ font-weight: 700; color: #0f3d2e; font-size: 13.5px; }}
    .actions {{ margin-top: 22px; display: flex; gap: 12px; justify-content: flex-end; }}
    .btn {{
      border: 0;
      border-radius: 10px;
      padding: 10px 18px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      background: #0f3d2e;
      color: #ffffff;
    }}
    @media print {{
      body {{ background: #fff; padding: 0; }}
      .sheet {{ box-shadow: none; border: 0; }}
      .actions {{ display: none; }}
    }}
  </style>
</head>
<body>
  <main class="sheet">
    <header class="banner">
      <div class="brand">
        {logo_html}
        <div>
          <h1>{html.escape(settings.ngo_name)}</h1>
          <p>{html.escape(settings.ngo_address)}<br />
          Phone: {html.escape(settings.ngo_phone)} · {html.escape(settings.ngo_email)} · {html.escape(settings.ngo_website)}</p>
        </div>
      </div>
      <div class="receipt-tag">
        <span>Official Receipt</span>
        <strong>{html.escape(receipt.receipt_number)}</strong>
      </div>
    </header>
    <div class="content">
      <div class="meta-grid">
        <div>
          <div class="meta-label">Donor Name</div>
          <div class="meta-value">{html.escape(donor.full_name)}</div>
        </div>
        <div>
          <div class="meta-label">Issued On</div>
          <div class="meta-value">{html.escape(issued_str)}</div>
        </div>
        <div>
          <div class="meta-label">Email &amp; Phone</div>
          <div class="meta-value">{html.escape(donor.email)}{(' · ' + html.escape(donor.phone)) if donor.phone else ''}</div>
        </div>
        <div>
          <div class="meta-label">PAN (if provided)</div>
          <div class="meta-value">{html.escape(donor.pan_number or 'Not provided')}</div>
        </div>
      </div>
      <table class="details">
        {details_rows}
      </table>
      <div class="footer-note">
        <div>
          Thank you for standing with communities through {html.escape(settings.ngo_name)}.<br />
          This official acknowledgment is generated directly from our verified donor ledger.
        </div>
        <div class="sig-box">
          <div class="sig-line">Authorized Signatory</div>
          <div>{html.escape(settings.ngo_name)}</div>
        </div>
      </div>
      <div class="actions">
        <button class="btn" onclick="window.print()">Print / Save PDF</button>
      </div>
    </div>
  </main>
</body>
</html>"""


def notify_monetary_donation(
    db: Session,
    donor: Donor,
    donation: Donation,
    receipt: Receipt,
    transaction_id: str | None = None,
) -> tuple[str, str]:
    """Send organization-side Email & WhatsApp receipt confirmation to the donor."""
    amount_str = f"INR {donation.amount:,.2f}"
    tribute_text = ""
    if donation.occasion_type or donation.honouree_name:
        tribute_text = f" ({donation.occasion_type or 'Tribute'}: {donation.honouree_name or ''})"

    wa_message = (
        f"Namaste {donor.full_name},\n\n"
        f"Hope Foundation has received your donation of *{amount_str}* towards *{donation.cause}*{tribute_text}.\n"
        f"Receipt No: *{receipt.receipt_number}*\n"
        + (f"Transaction ID: {transaction_id}\n" if transaction_id else "")
        + f"\nThank you for your generous support.\n- {settings.ngo_name}"
    )

    subject = f"Donation Receipt {receipt.receipt_number} — Thank You from Hope Foundation"
    text_body = (
        f"Dear {donor.full_name},\n\n"
        f"Hope Foundation has received your contribution of {amount_str} towards {donation.cause}{tribute_text}.\n"
        f"Receipt Number: {receipt.receipt_number}\n"
        f"Transaction ID: {transaction_id or '-'}\n\n"
        f"Warm regards,\n{settings.ngo_name}"
    )
    tribute_html = (
        f'<tr><td style="padding:8px 0;color:#527061;font-size:13px;">Special Occasion</td>'
        f'<td style="padding:8px 0;color:#14281f;font-size:13px;font-weight:600;text-align:right;">'
        f'{html.escape(donation.occasion_type or "Dedication")} — {html.escape(donation.honouree_name or "")}</td></tr>'
        if (donation.occasion_type or donation.honouree_name)
        else ""
    )
    body_html = f"""
      <p style="margin:0 0 14px;font-size:15px;">Dear <strong>{html.escape(donor.full_name)}</strong>,</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">
        We confirm receipt of your generous contribution of <strong style="color:#0f3d2e;">{html.escape(amount_str)}</strong> towards <strong>{html.escape(donation.cause)}</strong>.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5faf7;border:1px solid #d7e6dd;border-radius:12px;padding:14px 18px;margin-bottom:18px;">
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Receipt Number</td><td style="padding:8px 0;font-weight:700;text-align:right;font-family:monospace;">{html.escape(receipt.receipt_number)}</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Amount Received</td><td style="padding:8px 0;font-weight:700;text-align:right;color:#0f3d2e;">{html.escape(amount_str)}</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Cause</td><td style="padding:8px 0;font-weight:600;text-align:right;">{html.escape(donation.cause)}</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Transaction ID</td><td style="padding:8px 0;font-weight:600;text-align:right;font-family:monospace;">{html.escape(transaction_id or '-')}</td></tr>
        {tribute_html}
      </table>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#355043;">
        Your official receipt is attached in your Hope Foundation Donor Portal and can be printed anytime.
      </p>
    """
    html_body = _render_email_shell("Donation Received — Official Receipt", f"Receipt · {receipt.receipt_number}", body_html)

    if _donor_pref_enabled(donor, "emailUpdates", True) and _donor_pref_enabled(donor, "donationConfirmations", True):
        email_status, email_detail = _send_smtp_email(donor.email, subject, text_body, html_body)
    else:
        email_status, email_detail = "skipped", "Disabled by donor email preference."

    if _donor_pref_enabled(donor, "whatsappUpdates", True):
        wa_status, wa_detail, wa_recipient = _send_whatsapp_message(donor.phone, wa_message)
    else:
        wa_status, wa_detail, wa_recipient = "skipped", "Disabled by donor WhatsApp preference.", donor.phone or "Not provided"

    db.add(
        NotificationLog(
            donor_id=donor.id,
            channel="email",
            event_type="monetary_donation",
            recipient=donor.email,
            subject=subject,
            status=email_status,
            detail=email_detail,
            reference_id=receipt.receipt_number,
        )
    )
    db.add(
        NotificationLog(
            donor_id=donor.id,
            channel="whatsapp",
            event_type="monetary_donation",
            recipient=wa_recipient,
            subject=f"WhatsApp Receipt {receipt.receipt_number}",
            status=wa_status,
            detail=wa_detail,
            reference_id=receipt.receipt_number,
        )
    )
    db.add(
        DonorNotification(
            donor_id=donor.id,
            category="Donation",
            title=f"Receipt {receipt.receipt_number} issued",
            body=f"Hope Foundation confirmed {amount_str} towards {donation.cause}. Your official receipt is ready.",
            link=f"/donations/{donation.id}/receipt",
        )
    )
    return email_status, wa_status


def notify_material_donation(
    db: Session,
    donor: Donor,
    item: MaterialDonation,
    *,
    received: bool = False,
) -> tuple[str, str]:
    """Send organization-side Email & WhatsApp notification when material pledge is logged or received."""
    tribute = f" ({item.occasion_type}: {item.honouree_name})" if (item.occasion_type and item.honouree_name) else ""
    stage_label = "confirmed received" if received else "registered"
    wa_message = (
        f"Namaste {donor.full_name},\n\n"
        f"Hope Foundation has {stage_label} your material donation{tribute}:\n"
        f"• Category: *{item.category}*\n"
        f"• Item: *{item.item_name}* ({item.quantity} {item.unit}, {item.condition})\n"
        f"• Handover: {item.pickup_method.value.title()}\n\n"
        f"Thank you for your generous support.\n- {settings.ngo_name}"
    )

    subject = (
        f"Material Donation Received — {item.item_name}"
        if received
        else f"Material Donation Registered — {item.item_name} ({item.quantity} {item.unit})"
    )
    text_body = (
        f"Dear {donor.full_name},\n\n"
        f"Hope Foundation has {stage_label} your material donation of {item.quantity} {item.unit} of {item.item_name} ({item.category}).\n\n"
        f"Warm regards,\n{settings.ngo_name}"
    )
    body_html = f"""
      <p style="margin:0 0 14px;font-size:15px;">Dear <strong>{html.escape(donor.full_name)}</strong>,</p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">
        Hope Foundation has {html.escape(stage_label)} your material contribution. Thank you for supporting our community programmes.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5faf7;border:1px solid #d7e6dd;border-radius:12px;padding:14px 18px;margin-bottom:18px;">
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Category</td><td style="padding:8px 0;font-weight:600;text-align:right;">{html.escape(item.category)}</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Item</td><td style="padding:8px 0;font-weight:700;text-align:right;color:#0f3d2e;">{html.escape(item.item_name)}</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Quantity</td><td style="padding:8px 0;font-weight:600;text-align:right;">{item.quantity} {html.escape(item.unit)} ({html.escape(item.condition)})</td></tr>
        <tr><td style="padding:8px 0;color:#527061;font-size:13px;">Logistics</td><td style="padding:8px 0;font-weight:600;text-align:right;">{html.escape(item.pickup_method.value.title())}</td></tr>
      </table>
    """
    html_body = _render_email_shell(
        "Material Contribution Confirmed" if received else "Material Contribution Registered",
        "Hope Foundation In-Kind Support",
        body_html,
    )
    email_status, email_detail = (
        _send_smtp_email(donor.email, subject, text_body, html_body)
        if _donor_pref_enabled(donor, "emailUpdates", True)
        else ("skipped", "Disabled by donor email preference.")
    )
    if _donor_pref_enabled(donor, "whatsappUpdates", True):
        wa_status, wa_detail, wa_recipient = _send_whatsapp_message(donor.phone, wa_message)
    else:
        wa_status, wa_detail, wa_recipient = "skipped", "Disabled by donor WhatsApp preference.", donor.phone or "Not provided"

    db.add(
        NotificationLog(
            donor_id=donor.id,
            channel="email",
            event_type="material_donation",
            recipient=donor.email,
            subject=subject,
            status=email_status,
            detail=email_detail,
            reference_id=str(item.id),
        )
    )
    db.add(
        NotificationLog(
            donor_id=donor.id,
            channel="whatsapp",
            event_type="material_donation",
            recipient=wa_recipient,
            subject=f"WhatsApp Material Confirmation: {item.item_name}",
            status=wa_status,
            detail=wa_detail,
            reference_id=str(item.id),
        )
    )
    db.add(
        DonorNotification(
            donor_id=donor.id,
            category="Material",
            title=f"Material contribution {stage_label}: {item.item_name}",
            body=f"Your pledge of {item.quantity} {item.unit} ({item.category}) has been {stage_label}.",
            link="/donations?tab=material",
        )
    )
    return email_status, wa_status


def compute_birthday_status(dob: date | None, today: date | None = None) -> tuple[bool, int | None]:
    if dob is None:
        return False, None
    ref = today or datetime.now(timezone.utc).date()
    is_today = (dob.month == ref.month and dob.day == ref.day) or (
        dob.month == 2 and dob.day == 29 and ref.month == 2 and ref.day == 28 and not _is_leap(ref.year)
    )
    if is_today:
        return True, 0
    for year in (ref.year, ref.year + 1):
        try:
            candidate = date(year, dob.month, dob.day)
        except ValueError:
            candidate = date(year, 2, 28)
        if candidate >= ref:
            return False, (candidate - ref).days
    return False, None


def _is_leap(year: int) -> bool:
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)


def ensure_birthday_notification(db: Session, donor: Donor) -> tuple[bool, int | None]:
    today = datetime.now(timezone.utc).date()
    is_today, days_until = compute_birthday_status(donor.date_of_birth, today)
    if is_today and donor.last_birthday_wish_year != today.year and _donor_pref_enabled(
        donor, "birthdayWishes", True
    ):
        donor.last_birthday_wish_year = today.year
        db.add(
            DonorNotification(
                donor_id=donor.id,
                category="Birthday",
                title=f"Happy Birthday, {donor.full_name}!",
                body=(
                    "Wishing you a joyful birthday filled with warmth and purpose! "
                    "Thank you for making Hope Foundation's community work possible."
                ),
                link="/donate?occasion=Birthday",
            )
        )
        subject = f"Happy Birthday {donor.full_name} — Warm Wishes from Hope Foundation!"
        text_body = (
            f"Dear {donor.full_name},\n\n"
            f"Wishing you a very Happy Birthday from everyone at Hope Foundation!\n"
            f"Your compassion continues to uplift families and children in our community.\n\n"
            f"Warmest wishes,\n{settings.ngo_name}"
        )
        body_html = f"""
          <p style="margin:0 0 14px;font-size:16px;">Dear <strong>{html.escape(donor.full_name)}</strong>,</p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;">
            Wishing you a wonderful, healthy, and joyful birthday! Everyone at <strong>{html.escape(settings.ngo_name)}</strong> is deeply grateful for your kindness and support.
          </p>
          <p style="margin:0;font-size:14px;color:#0f3d2e;font-weight:600;">
            May the year ahead bring you abundant happiness.
          </p>
        """
        html_body = _render_email_shell("Happy Birthday!", "Warm Wishes from Hope Foundation", body_html)
        email_status, email_detail = _send_smtp_email(donor.email, subject, text_body, html_body)
        db.add(
            NotificationLog(
                donor_id=donor.id,
                channel="email",
                event_type="birthday_wish",
                recipient=donor.email,
                subject=subject,
                status=email_status,
                detail=email_detail,
                reference_id=str(today.year),
            )
        )
        db.commit()
    return is_today, days_until
