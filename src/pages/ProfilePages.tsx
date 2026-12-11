import { useState } from 'react';
import { BellRing, Cake, MapPin, Shield, UserRound } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { api, formatDate } from '../lib/api';
import { HOPE_ORG } from '../lib/catalog';

export function ProfileHubPage() {
  const { donor } = useAuth();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="bottle-gradient rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 flex items-center justify-center text-xl font-extrabold">
            {donor?.full_name?.slice(0, 2).toUpperCase() || 'HF'}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">{donor?.full_name}</h1>
            <p className="text-sm text-emerald-100/85">{donor?.email}</p>
            {donor?.date_of_birth && (
              <p className="text-xs text-[#f6d98f] mt-1 inline-flex items-center gap-1.5">
                <Cake size={13} /> Birthday: {formatDate(donor.date_of_birth)}
              </p>
            )}
          </div>
        </div>
        <Link to="/donations" className="btn-gold text-xs py-2">
          View My Receipts
        </Link>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/profile/personal"
          className="bottle-card p-6 space-y-2 hover:border-[#0f3d2e] transition"
        >
          <UserRound size={22} className="text-[#0f3d2e]" />
          <h2 className="text-lg font-bold text-[#0f3d2e]">Personal &amp; Occasion Dates</h2>
          <p className="text-sm text-[#526a5f]">
            Update your name, birthday, anniversary date, and optional PAN for tax receipts.
          </p>
        </Link>

        <Link
          to="/profile/contact"
          className="bottle-card p-6 space-y-2 hover:border-[#0f3d2e] transition"
        >
          <MapPin size={22} className="text-[#0f3d2e]" />
          <h2 className="text-lg font-bold text-[#0f3d2e]">Address &amp; Phone</h2>
          <p className="text-sm text-[#526a5f]">
            Keep your WhatsApp phone and address ready for receipts and material pickups.
          </p>
        </Link>

        <Link
          to="/profile/preferences"
          className="bottle-card p-6 space-y-2 hover:border-[#0f3d2e] transition"
        >
          <BellRing size={22} className="text-[#0f3d2e]" />
          <h2 className="text-lg font-bold text-[#0f3d2e]">Notification Preferences</h2>
          <p className="text-sm text-[#526a5f]">
            Choose email, WhatsApp confirmations, birthday wishes, and impact updates.
          </p>
        </Link>
      </div>
    </div>
  );
}

export function PersonalProfilePage() {
  const { donor, refreshDonor, showToast } = useAuth();
  const [form, setForm] = useState({
    full_name: donor?.full_name || '',
    date_of_birth: donor?.date_of_birth || '',
    anniversary_date: donor?.anniversary_date || '',
    pan_number: donor?.pan_number || '',
  });
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({
        full_name: form.full_name.trim(),
        date_of_birth: form.date_of_birth || null,
        anniversary_date: form.anniversary_date || null,
        pan_number: form.pan_number.trim().toUpperCase() || null,
      });
      await refreshDonor();
      showToast('Personal profile & celebration dates updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Link to="/profile" className="text-sm font-semibold text-[#14533d]">
        ← Back to Profile
      </Link>
      <form onSubmit={handleSave} className="bottle-card p-6 space-y-4">
        <h1 className="text-xl font-extrabold text-[#0f3d2e]">Personal &amp; Celebration Details</h1>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">Full Name</label>
          <input
            className="field-input"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">
            Birthday (Date of Birth)
          </label>
          <input
            type="date"
            className="field-input"
            value={form.date_of_birth}
            onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">
            Anniversary Date (optional)
          </label>
          <input
            type="date"
            className="field-input"
            value={form.anniversary_date}
            onChange={(e) => setForm({ ...form, anniversary_date: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">
            PAN Number (optional, printed on receipts)
          </label>
          <input
            className="field-input uppercase font-mono"
            placeholder="ABCDE1234F"
            value={form.pan_number}
            onChange={(e) => setForm({ ...form, pan_number: e.target.value })}
          />
        </div>
        <button type="submit" disabled={saving} className="btn-bottle">
          {saving ? 'Saving...' : 'Save Personal Details'}
        </button>
      </form>
    </div>
  );
}

export function ContactProfilePage() {
  const { donor, refreshDonor, showToast } = useAuth();
  const [form, setForm] = useState({
    phone: donor?.phone || '',
    address: donor?.address || '',
    city: donor?.city || '',
    state: donor?.state || '',
    postal_code: donor?.postal_code || '',
    country: donor?.country || 'India',
  });
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe(form);
      await refreshDonor();
      showToast('Contact & pickup address saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Link to="/profile" className="text-sm font-semibold text-[#14533d]">
        ← Back to Profile
      </Link>
      <form onSubmit={handleSave} className="bottle-card p-6 space-y-4">
        <h1 className="text-xl font-extrabold text-[#0f3d2e]">Address &amp; WhatsApp Phone</h1>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">
            Phone / WhatsApp Number
          </label>
          <input
            className="field-input"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#233d31] mb-1">Street Address</label>
          <input
            className="field-input"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">City</label>
            <input
              className="field-input"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">State</label>
            <input
              className="field-input"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">PIN Code</label>
            <input
              className="field-input"
              value={form.postal_code}
              onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">Country</label>
            <input
              className="field-input"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-bottle">
          {saving ? 'Saving...' : 'Save Contact Details'}
        </button>
      </form>
    </div>
  );
}

export function PreferencesPage() {
  const { donor, refreshDonor, showToast } = useAuth();
  const [prefs, setPrefs] = useState(
    donor?.preferences || {
      emailUpdates: true,
      whatsappUpdates: true,
      birthdayWishes: true,
      campaignAnnouncements: true,
      donationConfirmations: true,
      impactUpdates: true,
    },
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({ preferences: prefs });
      await refreshDonor();
      showToast('Communication preferences updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Link to="/profile" className="text-sm font-semibold text-[#14533d]">
        ← Back to Profile
      </Link>
      <form onSubmit={handleSave} className="bottle-card p-6 space-y-4">
        <h1 className="text-xl font-extrabold text-[#0f3d2e]">Notification Preferences</h1>
        {[
          { key: 'emailUpdates', label: 'Email Receipts & Updates' },
          { key: 'whatsappUpdates', label: 'WhatsApp Donation Confirmations' },
          { key: 'birthdayWishes', label: 'Birthday Wishes & Milestone Alerts' },
          { key: 'donationConfirmations', label: 'Instant Payment Confirmations' },
          { key: 'campaignAnnouncements', label: 'New Causes & Campaign Announcements' },
          { key: 'impactUpdates', label: 'Field Progress Reports' },
        ].map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between p-3 rounded-xl border border-[#deebe3] cursor-pointer"
          >
            <span className="text-sm font-medium text-[#163628]">{item.label}</span>
            <input
              type="checkbox"
              checked={Boolean(prefs[item.key as keyof typeof prefs])}
              onChange={(e) =>
                setPrefs({ ...prefs, [item.key]: e.target.checked })
              }
              className="h-4 w-4 accent-[#0f3d2e]"
            />
          </label>
        ))}
        <button type="submit" disabled={saving} className="btn-bottle">
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto bottle-card p-8 space-y-4">
      <div className="flex items-center gap-2 text-[#0f3d2e]">
        <Shield size={22} />
        <h1 className="text-2xl font-extrabold">Privacy Policy — {HOPE_ORG.name}</h1>
      </div>
      <p className="text-sm text-[#355043] leading-relaxed">
        {HOPE_ORG.name} collects donor profile details, contact information, and birthday dates solely to issue official contribution receipts, coordinate material donation logistics, send birthday wishes, and keep you informed about programmes you support.
      </p>
      <p className="text-sm text-[#355043] leading-relaxed">
        Card numbers and CVV credentials are never stored in our database. For privacy requests, contact {HOPE_ORG.email} or call {HOPE_ORG.phone}.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto bottle-card p-8 space-y-4">
      <h1 className="text-2xl font-extrabold text-[#0f3d2e]">Donor Terms &amp; Guidelines</h1>
      <p className="text-sm text-[#355043] leading-relaxed">
        All monetary contributions and material donation pledges recorded on {HOPE_ORG.website} directly support community initiatives led by {HOPE_ORG.name}. Official receipts are generated upon payment confirmation or physical receipt of material items.
      </p>
    </div>
  );
}
