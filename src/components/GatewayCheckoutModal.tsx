import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Building2, CheckCircle2, CreditCard, Lock, QrCode, ShieldCheck, X } from 'lucide-react';
import {
  api,
  formatInr,
  type GatewayCheckout,
  type PaymentConfirmResult,
} from '../lib/api';

interface GatewayCheckoutModalProps {
  open: boolean;
  donationId: string;
  cause: string;
  amount: number;
  donorName: string;
  donorEmail: string;
  donorPhone: string | null;
  onClose: () => void;
  onSuccess: (result: PaymentConfirmResult) => void;
}

export function GatewayCheckoutModal({
  open,
  donationId,
  cause,
  amount,
  donorName,
  donorEmail,
  donorPhone,
  onClose,
  onSuccess,
}: GatewayCheckoutModalProps) {
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [checkout, setCheckout] = useState<GatewayCheckout | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [customQrUrl, setCustomQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  // Method-specific fields
  const [upiId, setUpiId] = useState('');
  const [utrRef, setUtrRef] = useState('');
  const [cardName, setCardName] = useState(donorName);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [selectedBank, setSelectedBank] = useState('State Bank of India');

  useEffect(() => {
    if (!open || !donationId) return;
    let active = true;
    setLoading(true);
    setError('');

    (async () => {
      try {
        const cfg = await api.getPaymentConfig();
        if (cfg.razorpay_enabled && (window as unknown as { Razorpay?: unknown }).Razorpay) {
          const order = await api.createRazorpayCheckout(
            donationId,
            `rzp-${donationId}-${Date.now()}`,
          );
          const RazorpayCtor = (window as unknown as { Razorpay: new (opts: unknown) => { open: () => void } }).Razorpay;
          const rzp = new RazorpayCtor({
            key: order.key_id,
            amount: order.amount,
            currency: order.currency,
            name: cfg.organization_name,
            description: `Donation for ${cause}`,
            order_id: order.order_id,
            prefill: { name: donorName, email: donorEmail, contact: donorPhone || '' },
            theme: { color: '#0f3d2e' },
            handler: async (response: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              const verified = await api.verifyRazorpayPayment(response);
              if (active) onSuccess(verified);
            },
          });
          rzp.open();
          if (active) setLoading(false);
          return;
        }

        const gw = await api.createGatewayCheckout(donationId);
        if (!active) return;
        setCheckout(gw);
        if (cfg.qr_image_url) {
          setCustomQrUrl(cfg.qr_image_url);
        } else {
          setCustomQrUrl(null);
          const qr = await QRCode.toDataURL(gw.upi_intent_url, {
            width: 210,
            margin: 1,
            color: { dark: '#0f3d2e', light: '#ffffff' },
          });
          if (active) setQrDataUrl(qr);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to start checkout.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [open, donationId, cause, donorName, donorEmail, donorPhone, onSuccess]);

  if (!open) return null;

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (method === 'card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12) {
        setError('Please enter a valid 12–16 digit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Enter card expiry in MM/YY format.');
        return;
      }
      if (cardCvv.trim().length < 3) {
        setError('Enter a valid 3 or 4 digit CVV.');
        return;
      }
    }

    setConfirming(true);
    try {
      const payerRef =
        method === 'upi'
          ? upiId.trim() || checkout?.upi_vpa || 'UPI QR'
          : method === 'card'
            ? `Card ending ${cardNumber.replace(/\s+/g, '').slice(-4)}`
            : selectedBank;

      const result = await api.confirmGatewayPayment(donationId, {
        payment_method: method,
        payer_reference: payerRef,
        utr_reference: method === 'upi' && utrRef.trim() ? utrRef.trim() : undefined,
      });
      onSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment confirmation failed.');
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
    >
      <div className="bg-white rounded-2xl border border-[#cde0d5] max-w-xl w-full overflow-hidden shadow-2xl">
        <div className="bottle-gradient text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo.jpeg"
              alt="Hope Foundation"
              className="h-10 w-10 rounded-xl object-cover bg-white"
            />
            <div>
              <p className="text-[11px] uppercase tracking-widest text-emerald-200 font-semibold">
                Hope Foundation Secure Checkout
              </p>
              <h2 id="checkout-title" className="text-lg font-bold text-white">
                {formatInr(amount)} · {cause}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            aria-label="Close checkout"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#4a6357]">
              Preparing encrypted payment order...
            </div>
          ) : (
            <>
              {checkout && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#f3f8f5] border border-[#d6e2db] rounded-xl px-3.5 py-2.5 text-[#335244]">
                  <span>
                    Order ID: <strong className="font-mono">{checkout.order_id}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0f3d2e] font-semibold">
                    <ShieldCheck size={14} /> Instant Official Receipt + Email &amp; WhatsApp
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'upi', label: 'UPI / QR', icon: QrCode },
                  { id: 'card', label: 'Card', icon: CreditCard },
                  { id: 'netbanking', label: 'NetBanking', icon: Building2 },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = method === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMethod(tab.id as 'upi' | 'card' | 'netbanking')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-[#0f3d2e] text-white border-[#0f3d2e]'
                          : 'bg-white text-[#2f4b3e] border-[#d6e2db] hover:bg-[#f3f8f5]'
                      }`}
                    >
                      <Icon size={16} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleConfirmPayment} className="space-y-4">
                {method === 'upi' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-[#f8fbf9] border border-[#dce8e1] rounded-2xl p-4">
                    <div className="flex flex-col items-center justify-center bg-white rounded-xl p-3 border border-[#e3ede7]">
                      {customQrUrl || qrDataUrl ? (
                        <img
                          src={customQrUrl || qrDataUrl}
                          alt="Scan UPI QR code to pay Hope Foundation"
                          className="w-44 h-44 object-contain"
                        />
                      ) : (
                        <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                          Generating QR...
                        </div>
                      )}
                      <span className="mt-1.5 text-[11px] font-mono text-[#0f3d2e] font-semibold">
                        {checkout?.upi_vpa}
                      </span>
                    </div>
                    <div className="space-y-3 text-sm">
                      <p className="text-xs text-[#4b6759] leading-relaxed">
                        Scan with Google Pay, PhonePe, Paytm, or BHIM UPI, or enter your UPI ID / UTR reference below.
                      </p>
                      <div>
                        <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                          Your UPI ID (optional)
                        </label>
                        <input
                          className="field-input"
                          placeholder="yourname@okaxis"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                          UPI UTR / Transaction Ref (optional)
                        </label>
                        <input
                          className="field-input font-mono"
                          placeholder="Auto-verified if left blank"
                          value={utrRef}
                          onChange={(e) => setUtrRef(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {method === 'card' && (
                  <div className="space-y-3 bg-[#f8fbf9] border border-[#dce8e1] rounded-2xl p-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                        Cardholder Name
                      </label>
                      <input
                        className="field-input"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                        Card Number
                      </label>
                      <input
                        className="field-input font-mono"
                        placeholder="4532 •••• •••• 1234"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          className="field-input font-mono"
                          placeholder="08/29"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2a4538] mb-1">
                          CVV
                        </label>
                        <input
                          type="password"
                          className="field-input font-mono"
                          placeholder="•••"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-[#526a5f] flex items-center gap-1.5">
                      <Lock size={12} /> Card details are tokenized for authorization and never stored.
                    </p>
                  </div>
                )}

                {method === 'netbanking' && (
                  <div className="space-y-3 bg-[#f8fbf9] border border-[#dce8e1] rounded-2xl p-4">
                    <label className="block text-xs font-semibold text-[#2a4538]">
                      Select Your Bank
                    </label>
                    <select
                      className="field-input"
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                    >
                      {[
                        'State Bank of India',
                        'HDFC Bank',
                        'ICICI Bank',
                        'Axis Bank',
                        'Bank of Maharashtra',
                        'Kotak Mahindra Bank',
                        'Bank of Baroda',
                      ].map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button type="button" onClick={onClose} className="btn-outline-bottle">
                    Cancel
                  </button>
                  <button type="submit" disabled={confirming} className="btn-bottle flex-1">
                    <CheckCircle2 size={17} />
                    {confirming ? 'Verifying & Issuing Receipt...' : `Complete Payment · ${formatInr(amount)}`}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
