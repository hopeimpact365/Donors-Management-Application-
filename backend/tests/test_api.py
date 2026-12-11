from datetime import datetime, timedelta, timezone

from app.database import get_db
from app.main import app
from app.models import Donor
from app.security import hash_password


def register(client, email="donor@example.com"):
    response = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "full_name": "Test Donor",
            "password": "Secure-password-123",
            "phone": "555-0101",
        },
    )
    assert response.status_code == 201
    return response.json()


def create_admin(client):
    generator = app.dependency_overrides[get_db]()
    db = next(generator)
    admin = Donor(
        email="admin@example.com",
        full_name="Test Admin",
        password_hash=hash_password("Secure-admin-123"),
        is_admin=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    donor_id = admin.id
    db.close()
    generator.close()
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Secure-admin-123"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, donor_id


def test_registration_login_and_donor_data_are_scoped(client):
    first = register(client)
    second = register(client, "other@example.com")
    first_headers = {"Authorization": f"Bearer {first['access_token']}"}

    profile = client.get("/api/donors/me", headers=first_headers)
    assert profile.status_code == 200
    assert profile.json()["email"] == "donor@example.com"

    created = client.post(
        "/api/donations",
        headers=first_headers,
        json={"amount": "40.00", "cause": "Education"},
    )
    assert created.status_code == 201
    assert created.json()["status"] == "pending"

    other_list = client.get(
        f"/api/donations?donor_id={second['donor']['id']}", headers=first_headers
    )
    assert other_list.status_code == 200
    assert len(other_list.json()) == 1
    assert other_list.json()[0]["donor_id"] == first["donor"]["id"]

    wrong_password = client.post(
        "/api/auth/login",
        json={"email": "donor@example.com", "password": "incorrect-password"},
    )
    assert wrong_password.status_code == 401


def test_donor_admin_crud_and_search(client):
    register(client)
    admin_headers, _ = create_admin(client)
    listing = client.get("/api/donors?q=donor", headers=admin_headers)
    assert listing.status_code == 200
    assert len(listing.json()) == 1
    donor_id = listing.json()[0]["id"]

    changed = client.patch(
        f"/api/donors/{donor_id}",
        headers=admin_headers,
        json={"full_name": "Updated Donor"},
    )
    assert changed.status_code == 200
    assert changed.json()["full_name"] == "Updated Donor"

    deleted = client.delete(f"/api/donors/{donor_id}", headers=admin_headers)
    assert deleted.status_code == 204
    login = client.post(
        "/api/auth/login",
        json={"email": "donor@example.com", "password": "Secure-password-123"},
    )
    assert login.status_code == 401


def test_material_donation_approval_schedule_receipt(client):
    donor = register(client)
    donor_headers = {"Authorization": f"Bearer {donor['access_token']}"}
    admin_headers, _ = create_admin(client)
    created = client.post(
        "/api/material-donations",
        headers=donor_headers,
        json={
            "item_name": "Winter blankets",
            "description": "Clean, folded blankets",
            "quantity": 4,
            "unit": "pieces",
            "pickup_method": "dropoff",
            "address": "12 Hope Street, City",
        },
    )
    assert created.status_code == 201
    material_id = created.json()["id"]

    forbidden = client.post(
        f"/api/admin/material-donations/{material_id}/decision",
        headers=donor_headers,
        json={"status": "approved"},
    )
    assert forbidden.status_code == 403

    approved = client.post(
        f"/api/admin/material-donations/{material_id}/decision",
        headers=admin_headers,
        json={"status": "approved", "admin_note": "Drop-off approved"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    scheduled = client.post(
        f"/api/admin/material-donations/{material_id}/schedule",
        headers=admin_headers,
        json={"scheduled_for": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()},
    )
    assert scheduled.status_code == 200
    assert scheduled.json()["status"] == "scheduled"

    received = client.post(
        f"/api/admin/material-donations/{material_id}/receive",
        headers=admin_headers,
        json={"confirmation_note": "Items received in good condition"},
    )
    assert received.status_code == 200
    assert received.json()["status"] == "received"

    receipts = client.get("/api/receipts", headers=donor_headers)
    assert receipts.status_code == 200
    assert len(receipts.json()) == 1
    document = client.get(
        f"/api/receipts/{receipts.json()[0]['id']}/document", headers=donor_headers
    )
    assert document.status_code == 200
    assert "Winter blankets" in document.text


def test_donor_cannot_change_material_status(client):
    donor = register(client)
    headers = {"Authorization": f"Bearer {donor['access_token']}"}
    created = client.post(
        "/api/material-donations",
        headers=headers,
        json={
            "item_name": "Rice",
            "quantity": 3,
            "unit": "kg",
            "pickup_method": "pickup",
            "address": "5 Main Road, City",
        },
    )
    assert created.status_code == 201
    assert created.json()["status"] == "pending_approval"


def test_admin_can_create_donor_and_dashboard_stats_are_empty(client):
    admin_headers, _ = create_admin(client)
    created = client.post(
        "/api/donors",
        headers=admin_headers,
        json={
            "email": "created@example.com",
            "full_name": "Created Donor",
            "password": "Created-password-123",
        },
    )
    assert created.status_code == 201
    assert created.json()["email"] == "created@example.com"
    stats = client.get("/api/dashboard/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["verified_monetary_total"] == "0.00"
    assert stats.json()["monetary_donation_count"] == 0


def test_registration_allows_passwords_above_five_characters(client):
    too_short = client.post(
        "/api/auth/register",
        json={
            "email": "short@example.com",
            "full_name": "Short Password",
            "password": "Abc12",
        },
    )
    assert too_short.status_code == 422

    accepted = client.post(
        "/api/auth/register",
        json={
            "email": "sixchar@example.com",
            "full_name": "Six Char Donor",
            "password": "Abc123",
        },
    )
    assert accepted.status_code == 201


def test_hopepay_gateway_tribute_receipt_causes_experiences_and_inquiry(client):
    today_iso = datetime.now(timezone.utc).date().isoformat()
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "celebrant@example.com",
            "full_name": "Aarav Patil",
            "password": "DonorPass1",
            "phone": "+91 9876543210",
            "date_of_birth": today_iso,
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Birthday notification automatically issued on registration/login for today's DOB
    notifs = client.get("/api/notifications", headers=headers)
    assert notifs.status_code == 200
    assert any(n["category"] == "Birthday" for n in notifs.json())

    # Browse causes & submit a community need suggestion (user-side flow)
    causes_res = client.get("/api/causes")
    assert causes_res.status_code == 200
    assert len(causes_res.json()) >= 1
    first_cause_id = causes_res.json()[0]["id"]
    first_cause_title = causes_res.json()[0]["title"]

    sugg_res = client.post(
        "/api/cause-discussions",
        headers=headers,
        json={
            "cause_id": first_cause_id,
            "topic": "Community Need: Rural Girls Study Lamps",
            "message": "Students in nearby villages need solar lamps for evening study.",
        },
    )
    assert sugg_res.status_code == 201
    discussions = client.get(f"/api/cause-discussions?cause_id={first_cause_id}", headers=headers)
    assert discussions.status_code == 200
    assert len(discussions.json()) == 1

    # Donate with special occasion tribute via built-in HopePay gateway
    don_res = client.post(
        "/api/donations",
        headers=headers,
        json={
            "amount": "1500.00",
            "cause": first_cause_title,
            "frequency": "one_time",
            "occasion_type": "Birthday",
            "honouree_name": "Self Birthday Gift",
            "dedication_message": "Celebrating with students",
        },
    )
    assert don_res.status_code == 201
    donation_id = don_res.json()["id"]

    gw_order = client.post(f"/api/donations/{donation_id}/gateway-checkout", headers=headers)
    assert gw_order.status_code == 201
    assert gw_order.json()["upi_intent_url"].startswith("upi://pay?")

    confirmed = client.post(
        f"/api/donations/{donation_id}/gateway-confirm",
        headers=headers,
        json={"payment_method": "upi", "payer_reference": "aarav@okicici"},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "succeeded"
    receipt_id = confirmed.json()["receipt_id"]
    assert receipt_id is not None

    receipt_html = client.get(f"/api/receipts/{receipt_id}/document", headers=headers)
    assert receipt_html.status_code == 200
    assert "Gadhinglaj" in receipt_html.text
    assert "Self Birthday Gift" in receipt_html.text

    logs = client.get("/api/notification-logs", headers=headers)
    assert logs.status_code == 200
    channels = {row["channel"] for row in logs.json()}
    assert {"email", "whatsapp"}.issubset(channels)

    # Customizable material donation
    mat_res = client.post(
        "/api/material-donations",
        headers=headers,
        json={
            "category": "Custom Sports Equipment",
            "is_custom_item": True,
            "item_name": "Cricket & Football Kits",
            "quantity": 6,
            "unit": "kits",
            "condition": "New",
            "estimated_value": "4500.00",
            "pickup_method": "dropoff",
            "address": "Nehru Chowk, Gadhinglaj, Maharashtra 416502",
        },
    )
    assert mat_res.status_code == 201
    assert mat_res.json()["is_custom_item"] is True

    # Donor experience & contact inquiry with custom category
    exp_res = client.post(
        "/api/experiences",
        headers=headers,
        json={
            "cause_title": "Rural Girls Coding Lab",
            "title": "Meaningful birthday celebration",
            "story": "Donating through Hope Foundation was transparent and seamless.",
            "rating": 5,
        },
    )
    assert exp_res.status_code == 201

    inq_res = client.post(
        "/api/inquiries",
        headers=headers,
        json={
            "name": "Aarav Patil",
            "email": "celebrant@example.com",
            "category": "Custom / Other (Specify)",
            "custom_category": "School Infrastructure Partnership",
            "subject": "Sponsoring classroom furniture",
            "message": "We would like to visit Gadhinglaj center next week to coordinate desks.",
        },
    )
    assert inq_res.status_code == 201
    assert inq_res.json()["category"] == "Custom: School Infrastructure Partnership"
    assert inq_res.json()["ticket_number"].startswith("INQ-")
