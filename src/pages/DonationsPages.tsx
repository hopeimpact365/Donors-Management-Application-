import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  MessageSquareCheck,
  Package,
  Printer,
  ReceiptText,
} from 'lucide-react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import {
  api,
  formatDate,
  formatInr,
  type Donation,
  type MaterialDonation,
  type PaymentConfirmResult,
  type Receipt,
} from '../lib/api';
import { HOPE_ORG } from '../lib/catalog';

export function DonationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'material' ? 'material' : 'monetary';
  const [tab, setTab] = useState<'monetary' | 'material'>(initialTab);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [materials, setMaterials] = useState<MaterialDonation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.listDonations(), api.listMaterialDonations()])
      .then(([d, m]) => {
        setDonations(d);
        setMaterials(m);
      })
      .finally(() => setLoading(false));
  }, []);

  const verifiedDonations = donations.filter((d) => d.status === 'succeeded');
  const totalVerified = verifiedDonations.reduce((sum, d) => sum + Number(d.amount), 0);
  const currentYear = new Date().getFullYear();
  const thisYearTotal = verifiedDonations
    .filter((d) => new Date(d.created_at).getFullYear() === currentYear)
    .reduce((sum, d) => sum + Number(d.amount), 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
            Giving Ledger
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
            My Donations &amp; Receipts
          </h1>
          <p className="text-sm text-[#526a5f] mt-1">
            Lifetime verified giving:{' '}
            <strong className="text-[#0f3d2e]">{formatInr(totalVerified)}</strong> ·{' '}
            {currentYear} total:{' '}
            <strong className="text-[#0f3d2e]">{formatInr(thisYearTotal)}</strong> ·{' '}
            {materials.length} material pledge(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-white border border-[#d6e2db] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('monetary');
                setSearchParams({});
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'monetary' ? 'bg-[#0f3d2e] text-white' : 'text-[#355244]'
              }`}
            >
              Monetary ({donations.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('material');
                setSearchParams({ tab: 'material' });
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'material' ? 'bg-[#0f3d2e] text-white' : 'text-[#355244]'
              }`}
            >
              Material ({materials.length})
            </button>
          </div>
          <Link to="/donate" className="btn-bottle text-xs py-2.5">
            + New Donation
          </Link>
        </div>
      </header>

      {loading ? (
        <div className="bottle-card p-8 text-center text-sm text-[#526a5f]">
          Loading your contribution history...
        </div>
      ) : tab === 'monetary' ? (
        donations.length === 0 ? (
          <div className="bottle-card p-10 text-center space-y-3">
            <ReceiptText size={32} className="mx-auto text-[#14533d]" />
            <h2 className="text-lg font-bold text-[#0f3d2e]">No monetary donations yet</h2>
            <p className="text-sm text-[#526a5f]">
              Your verified contributions and official Hope Foundation receipts will appear here.
            </p>
            <Link to="/donate" className="btn-bottle">
              Donate Now
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {donations.map((d) => (
              <div
                key={d.id}
                className="bottle-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#0f3d2e]">{d.cause}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        d.status === 'succeeded'
                          ? 'bg-[#e5f1ea] text-[#0f3d2e]'
                          : d.status === 'failed'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {d.status === 'succeeded' ? 'Verified' : d.status}
                    </span>
                    {d.occasion_type && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fbf4e4] text-[#7c570f]">
                        {d.occasion_type}
                        {d.honouree_name ? `: ${d.honouree_name}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#526a5f]">
                    {formatDate(d.created_at)} · {d.frequency.replace('_', ' ')}
                    {d.payment_method ? ` · ${d.payment_method.toUpperCase()}` : ''}
                    {d.receipt_number ? ` · Receipt ${d.receipt_number}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-lg font-extrabold text-[#0f3d2e] tabular-nums mr-2">
                    {formatInr(d.amount)}
                  </span>
                  {d.receipt_id && (
                    <Link to={`/donations/${d.id}/receipt`} className="btn-bottle text-xs py-2 px-3.5">
                      <ReceiptText size={14} /> Official Receipt
                    </Link>
                  )}
                  <Link to={`/donations/${d.id}`} className="btn-outline-bottle text-xs py-2 px-3">
                    Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )
      ) : materials.length === 0 ? (
        <div className="bottle-card p-10 text-center space-y-3">
          <Package size={32} className="mx-auto text-[#14533d]" />
          <h2 className="text-lg font-bold text-[#0f3d2e]">No material donations yet</h2>
          <p className="text-sm text-[#526a5f]">
            Contribute books, dry rations, hygiene kits, blankets, or customizable items.
          </p>
          <Link to="/donate?mode=material" className="btn-bottle">
            Pledge Material Supplies
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {materials.map((m) => (
            <div
              key={m.id}
              className="bottle-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-[#0f3d2e]">{m.item_name}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e5f1ea] text-[#0f3d2e]">
                    {m.category}
                  </span>
                  {m.is_custom_item && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fbf4e4] text-[#7c570f]">
                      Custom Item
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 capitalize">
                    {m.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#526a5f]">
                  {m.quantity} {m.unit} ({m.condition}) · {m.pickup_method.toUpperCase()}
                  {m.pickup_method === 'pickup' ? ` · ${m.address}` : ''}
                </div>
                {m.occasion_type && (
                  <div className="text-xs text-[#7c570f]">
                    Tribute: {m.occasion_type}
                    {m.honouree_name ? ` — ${m.honouree_name}` : ''}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {m.estimated_value && (
                  <span className="text-sm font-bold text-[#0f3d2e] mr-2">
                    Est. {formatInr(m.estimated_value)}
                  </span>
                )}
                <span className="text-xs text-[#526a5f]">{formatDate(m.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DonationConfirmationPage() {
  const { donationId = '' } = useParams();
  const location = useLocation();
  const stateResult = (location.state as { confirmResult?: PaymentConfirmResult } | null)?.confirmResult;
  const { donor, showToast } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    api.listDonations().then((list) => {
      setDonation(list.find((d) => d.id === donationId) || null);
    });
  }, [donationId]);

  const receiptId = stateResult?.receipt_id || donation?.receipt_id;
  const receiptNum = stateResult?.receipt_number || donation?.receipt_number;

  async function handleResendEmail() {
    if (!receiptId) return;
    setSendingEmail(true);
    try {
      const res = await api.resendReceiptEmail(receiptId);
      showToast(
        res.email_status === 'sent'
          ? 'Official receipt sent to your email & WhatsApp!'
          : 'Receipt confirmation logged in Notifications.',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send email.', 'error');
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto py-8">
      <div className="bottle-card p-8 text-center space-y-5">
        <div className="h-16 w-16 rounded-2xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center mx-auto">
          <CheckCircle2 size={34} />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
            Donation Confirmed
          </p>
          <h1 className="text-2xl font-extrabold text-[#0f3d2e] mt-1">
            Thank you for your generosity!
          </h1>
          <p className="text-sm text-[#526a5f] mt-2">
            Your gift {donation ? `of ${formatInr(donation.amount)} to ${donation.cause}` : ''} has been recorded in Hope Foundation&apos;s verified ledger.
          </p>
        </div>

        <div className="rounded-xl bg-[#f5f8f6] border border-[#dce8e1] p-4 text-sm space-y-2 text-left">
          <div className="flex justify-between">
            <span className="text-[#526a5f]">Receipt Number</span>
            <strong className="font-mono text-[#0f3d2e]">{receiptNum || 'Issued'}</strong>
          </div>
          {stateResult?.gateway_payment_id && (
            <div className="flex justify-between">
              <span className="text-[#526a5f]">Transaction ID</span>
              <strong className="font-mono text-[#0f3d2e]">{stateResult.gateway_payment_id}</strong>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-[#526a5f]">Email Receipt ({donor?.email})</span>
            <span className="font-semibold text-[#14533d] capitalize">
              {stateResult?.email_status === 'sent' ? 'Sent' : 'Dispatched / Logged'}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#526a5f]">
              WhatsApp Confirmation ({donor?.phone || 'Phone not set'})
            </span>
            <span className="font-semibold text-[#14533d] capitalize inline-flex items-center gap-1">
              <MessageSquareCheck size={14} />
              {stateResult?.whatsapp_status === 'sent'
                ? 'Sent by Hope Foundation'
                : stateResult?.whatsapp_status === 'skipped'
                  ? 'Add phone in Profile'
                  : 'Queued / Logged'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to={`/donations/${donationId}/receipt`} className="btn-bottle">
            <ReceiptText size={16} /> View &amp; Print Official Receipt
          </Link>
          {receiptId && (
            <button
              type="button"
              onClick={handleResendEmail}
              disabled={sendingEmail}
              className="btn-outline-bottle"
            >
              <Mail size={16} /> {sendingEmail ? 'Sending...' : 'Resend Receipt Notification'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function DonationDetailPage() {
  const { donationId = '' } = useParams();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listDonations()
      .then((list) => setDonation(list.find((d) => d.id === donationId) || null))
      .finally(() => setLoading(false));
  }, [donationId]);

  if (loading) return <div className="text-sm text-[#526a5f]">Loading donation details...</div>;
  if (!donation) {
    return (
      <div className="bottle-card p-8 text-center space-y-3 max-w-lg mx-auto">
        <h1 className="text-xl font-bold text-[#0f3d2e]">Donation not found</h1>
        <Link to="/donations" className="btn-bottle">
          Back to My Giving
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Link to="/donations" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14533d]">
        <ArrowLeft size={16} /> Back to My Giving
      </Link>
      <div className="bottle-card p-7 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
              Contribution Record
            </p>
            <h1 className="text-2xl font-extrabold text-[#0f3d2e] mt-1">{donation.cause}</h1>
          </div>
          <div className="text-2xl font-extrabold text-[#0f3d2e] tabular-nums">
            {formatInr(donation.amount)}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#f5f8f6] rounded-xl p-4 text-sm">
          <div>
            <span className="text-xs text-[#526a5f] block">Date</span>
            <strong>{formatDate(donation.created_at)}</strong>
          </div>
          <div>
            <span className="text-xs text-[#526a5f] block">Status</span>
            <strong className="capitalize">{donation.status}</strong>
          </div>
          <div>
            <span className="text-xs text-[#526a5f] block">Frequency</span>
            <strong className="capitalize">{donation.frequency.replace('_', ' ')}</strong>
          </div>
          <div>
            <span className="text-xs text-[#526a5f] block">Receipt Number</span>
            <strong className="font-mono">{donation.receipt_number || 'Pending'}</strong>
          </div>
          {donation.occasion_type && (
            <div className="sm:col-span-2">
              <span className="text-xs text-[#526a5f] block">Special Occasion / Tribute</span>
              <strong>
                {donation.occasion_type}
                {donation.honouree_name ? ` — ${donation.honouree_name}` : ''}
              </strong>
              {donation.dedication_message && (
                <p className="text-xs text-[#4a6357] mt-0.5">{donation.dedication_message}</p>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {donation.receipt_id && (
            <Link to={`/donations/${donation.id}/receipt`} className="btn-bottle">
              <ReceiptText size={16} /> View Official Receipt
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReceiptPage() {
  const { donationId = '' } = useParams();
  const { donor, showToast } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.listDonations(), api.listReceipts()])
      .then(([dons, recs]) => {
        const d = dons.find((x) => x.id === donationId) || null;
        setDonation(d);
        setReceipt(recs.find((r) => r.donation_id === donationId) || null);
      })
      .finally(() => setLoading(false));
  }, [donationId]);

  async function handleEmailReceipt() {
    if (!receipt) return;
    setSendingEmail(true);
    try {
      const res = await api.resendReceiptEmail(receipt.id);
      showToast(
        res.email_status === 'sent'
          ? 'Receipt emailed to your registered address!'
          : 'Receipt notification logged in Connect -> Notifications.',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send email.', 'error');
    } finally {
      setSendingEmail(false);
    }
  }

  async function openOfficialHtml() {
    if (!receipt) return;
    try {
      const html = await api.getReceiptHtml(receipt.id);
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load printable receipt.', 'error');
    }
  }

  if (loading) return <div className="text-sm text-[#526a5f]">Loading official receipt...</div>;
  if (!donation || !receipt) {
    return (
      <div className="bottle-card p-8 text-center max-w-lg mx-auto space-y-3">
        <h1 className="text-xl font-bold text-[#0f3d2e]">Receipt not available yet</h1>
        <p className="text-sm text-[#526a5f]">
          Receipts are issued as soon as payment verification completes.
        </p>
        <Link to="/donations" className="btn-bottle">
          Back to My Giving
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link to="/donations" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14533d]">
          <ArrowLeft size={16} /> Back to My Giving
        </Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="btn-bottle text-xs py-2">
            <Printer size={15} /> Print / Save PDF
          </button>
          <button type="button" onClick={openOfficialHtml} className="btn-outline-bottle text-xs py-2">
            Open Standalone Document
          </button>
          <button
            type="button"
            onClick={handleEmailReceipt}
            disabled={sendingEmail}
            className="btn-outline-bottle text-xs py-2"
          >
            <Mail size={15} /> {sendingEmail ? 'Sending...' : 'Email Receipt'}
          </button>
        </div>
      </div>

      <article className="bottle-card overflow-hidden">
        <header className="bottle-gradient text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <img
              src="/assets/logo.jpeg"
              alt="Hope Foundation Logo"
              className="h-16 w-16 rounded-2xl object-cover bg-white border-2 border-white/30"
            />
            <div>
              <h1 className="text-2xl font-extrabold text-white">{HOPE_ORG.name}</h1>
              <p className="text-xs text-emerald-100/85 mt-1">{HOPE_ORG.address}</p>
              <p className="text-xs text-emerald-100/85">
                {HOPE_ORG.phone} · {HOPE_ORG.email} · {HOPE_ORG.website}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-widest">
              Official Donation Receipt
            </span>
            <div className="mt-2 font-mono text-base font-bold">{receipt.receipt_number}</div>
          </div>
        </header>

        <div className="p-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f5f8f6] border border-[#dce8e1] rounded-2xl p-4 text-sm">
            <div>
              <span className="text-[11px] uppercase font-bold text-[#526a5f]">Donor Name</span>
              <div className="font-bold text-[#0f3d2e] mt-0.5">{donor?.full_name}</div>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-[#526a5f]">Receipt Date</span>
              <div className="font-semibold text-[#0f3d2e] mt-0.5">{formatDate(receipt.issued_at)}</div>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-[#526a5f]">Donor Email &amp; Phone</span>
              <div className="text-[#1f3b2e] mt-0.5">
                {donor?.email}
                {donor?.phone ? ` · ${donor.phone}` : ''}
              </div>
            </div>
            <div>
              <span className="text-[11px] uppercase font-bold text-[#526a5f]">PAN (if provided)</span>
              <div className="text-[#1f3b2e] mt-0.5">{donor?.pan_number || 'Not provided'}</div>
            </div>
          </div>

          <table className="w-full text-sm border-collapse">
            <tbody>
              <tr className="border-b border-[#e5ede8]">
                <th className="py-3 text-left font-semibold text-[#4e6b5d] w-1/3">Cause Supported</th>
                <td className="py-3 font-semibold text-[#0f3d2e]">{donation.cause}</td>
              </tr>
              <tr className="border-b border-[#e5ede8]">
                <th className="py-3 text-left font-semibold text-[#4e6b5d]">Amount Contributed</th>
                <td className="py-3 text-lg font-extrabold text-[#0f3d2e] tabular-nums">
                  {formatInr(donation.amount)} ({donation.currency})
                </td>
              </tr>
              <tr className="border-b border-[#e5ede8]">
                <th className="py-3 text-left font-semibold text-[#4e6b5d]">Frequency &amp; Method</th>
                <td className="py-3 capitalize">
                  {donation.frequency.replace('_', ' ')} · {(donation.payment_method || 'Online Gateway').toUpperCase()}
                </td>
              </tr>
              {(donation.occasion_type || donation.honouree_name) && (
                <tr className="border-b border-[#e5ede8]">
                  <th className="py-3 text-left font-semibold text-[#4e6b5d]">
                    Special Occasion / Tribute
                  </th>
                  <td className="py-3">
                    <strong>{donation.occasion_type || 'Dedication'}</strong>
                    {donation.honouree_name ? ` — ${donation.honouree_name}` : ''}
                    {donation.dedication_message && (
                      <div className="text-xs text-[#526a5f] mt-1">{donation.dedication_message}</div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="pt-4 border-t border-dashed border-[#c5d8cd] flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-[#526a5f]">
            <p className="max-w-md leading-relaxed">
              Thank you for partnering with {HOPE_ORG.name}. This official receipt is generated from our verified donor ledger.
            </p>
            <div className="sm:text-right">
              <div className="font-bold text-[#0f3d2e] text-sm">Authorized Signatory</div>
              <div>{HOPE_ORG.name}</div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
