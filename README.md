# Hope Foundation Donor Portal

PostgreSQL-backed donor portal for **Hope Foundation** (`hopefoundationgad@gmail.com` · `+91 9307205030` · `ourhopefoundation.com`).

## Key Features

- **Bottle Green UI:** Built with React 19, TypeScript, Tailwind CSS v4, Recharts, and Lucide icons.
- **Donor Registration, Profiles & Birthday Wishes:** Collects birthday, anniversary, address, PAN (optional), and notification preferences; automatically triggers birthday wish notifications and emails on the donor's birthday.
- **Monetary & Material Donations:**
  - Monetary checkout supports **UPI QR / Intent, Card, and NetBanking** via the built-in HopePay Gateway (or **Razorpay Checkout** automatically when `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are set in `.env`).
  - **Special Occasion & Tribute Dedications** for birthdays, anniversaries, in honour of, or in memory of loved ones on both monetary and material donations.
  - **Material / In-Kind Donations** with NGO supply presets plus a **fully customizable item, category, unit, condition, pickup/drop-off, and estimated value** workflow.
- **Automated Organization-Side Email & WhatsApp Confirmations + Receipts:**
  - When a monetary payment or material contribution is received, Hope Foundation automatically logs and dispatches an **Official Email Receipt** (via `SMTP_*`) and **WhatsApp Confirmation** (via Meta WhatsApp Cloud API or Twilio WhatsApp when configured in `.env`).
  - Printable Bottle-Green official receipts feature the original Hope Foundation logo and registered office details.
- **Causes & Community Suggestions:** Browse active causes with category filters and search, and submit **Community Need Suggestions** to Hope Foundation's programme team.
- **Impact, Field Reports & Donor Experiences:** Live PostgreSQL contribution analytics, fund allocation breakdown, field reports, and community donor story sharing.
- **Database-Backed Communication Hub:** Notifications, email/WhatsApp delivery logs, community suggestions, and a PostgreSQL-backed **Contact NGO** inquiry form with custom categories and `INQ-...` ticket numbers.

## How to Change the Payment QR Scanner / Barcode

You can customize the UPI scanner shown during checkout in two ways from the backend:

1. **Change the UPI ID (dynamic QR):** Update `NGO_UPI_VPA=your-upi@bank` in `.env` (or `ngo_upi_vpa` in `backend/app/settings.py`). The checkout QR code automatically regenerates for your UPI ID.
2. **Use your own bank/UPI scanner image:** Save your scanner image as `public/assets/payment-qr.png` (or `.jpg`/`.jpeg`/`.webp`), **or** set `NGO_QR_IMAGE_URL=...` in `.env`. `GET /api/payments/config` automatically serves that scanner image instead of generating a QR code.

## Run the Whole Application at Once (Windows PowerShell)

Make sure PostgreSQL is running on port `5432`, then run:

```powershell
Set-Location "C:\Users\Amannat\Downloads\donorapplicationfinal"; Start-Process -FilePath ".\.venv\Scripts\python.exe" -ArgumentList "-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--reload", "--host", "127.0.0.1", "--port", "8001"; npm.cmd run dev
```

Open:
- **Donor Portal (Frontend):** http://localhost:8443/
- **Backend API Docs:** http://127.0.0.1:8001/docs
- **Health Check:** http://127.0.0.1:8001/api/health

## First-Time Setup & Migrations

```powershell
Set-Location "C:\Users\Amannat\Downloads\donorapplicationfinal"
npm.cmd install
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m alembic -c backend\alembic.ini upgrade head
```

## Verification Commands

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q
.\node_modules\.bin\tsc.cmd --noEmit
npm.cmd run build
```

See [`backend/README.md`](./backend/README.md) for administrator bootstrap (`create-admin`), database schema details, and API endpoint documentation.
