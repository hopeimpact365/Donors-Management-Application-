import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Gift,
  HeartHandshake,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { GatewayCheckoutModal } from '../components/GatewayCheckoutModal';
import { useAuth } from '../context/AuthContext';
import { api, formatInr, type Cause, type PaymentConfirmResult } from '../lib/api';
import { HOPE_ORG, MATERIAL_PRESETS, OCCASION_TYPES } from '../lib/catalog';

const PRESET_AMOUNTS = [500, 1000, 2500, 5000, 10000];

export function DonatePage() {
  const { donor, showToast, refreshDonor } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialMode = searchParams.get('mode') === 'material' ? 'material' : 'monetary';
  const initialOccasion = searchParams.get('occasion') || '';
  const initialCauseSlug = searchParams.get('cause') || '';

  const [mode, setMode] = useState<'monetary' | 'material'>(initialMode);
  const [causes, setCauses] = useState<Cause[]>([]);

  // Monetary form state
  const [selectedCause, setSelectedCause] = useState('Education for Children');
  const [amount, setAmount] = useState<number>(2500);
  const [customAmount, setCustomAmount] = useState('');
  const [frequency, setFrequency] = useState<'one_time' | 'monthly' | 'quarterly' | 'annual'>('one_time');
  const [note, setNote] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Special Occasion / Loved One Tribute state (shared across Monetary & Material)
  const [hasTribute, setHasTribute] = useState(Boolean(initialOccasion));
  const [occasionType, setOccasionType] = useState(initialOccasion || 'Birthday');
  const [customOccasion, setCustomOccasion] = useState('');
  const [honoureeName, setHonoureeName] = useState('');
  const [occasionDate, setOccasionDate] = useState('');
  const [dedicationMessage, setDedicationMessage] = useState('');

  // Checkout modal state
  const [pendingDonationId, setPendingDonationId] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingMonetary, setSubmittingMonetary] = useState(false);
  const [monetaryError, setMonetaryError] = useState('');

  // Material donation state
  const [selectedPresetId, setSelectedPresetId] = useState('books-stationery');
  const [matCategory, setMatCategory] = useState('Books & Stationery');
  const [customCategory, setCustomCategory] = useState('');
  const [matItemName, setMatItemName] = useState('School Notebooks & Stationery Kits');
  const [matDescription, setMatDescription] = useState('');
  const [matQuantity, setMatQuantity] = useState(10);
  const [matUnit, setMatUnit] = useState('sets');
  const [customUnit, setCustomUnit] = useState('');
  const [matCondition, setMatCondition] = useState<'New' | 'Gently Used' | 'Packed'>('New');
  const [matValue, setMatValue] = useState('1500');
  const [pickupMethod, setPickupMethod] = useState<'pickup' | 'dropoff'>('pickup');
  const [matAddress, setMatAddress] = useState(donor?.address || '');
  const [matPreferredDate, setMatPreferredDate] = useState('');
  const [submittingMaterial, setSubmittingMaterial] = useState(false);
  const [materialError, setMaterialError] = useState('');

  useEffect(() => {
    api.listCauses().then((list) => {
      setCauses(list);
      if (initialCauseSlug) {
        const match = list.find(
          (c) => c.slug === initialCauseSlug || c.title.toLowerCase() === initialCauseSlug.toLowerCase(),
        );
        if (match) setSelectedCause(match.title);
      } else if (list.length > 0) {
        setSelectedCause(list[0].title);
      }
    });
  }, [initialCauseSlug]);

  function selectPreset(presetId: string) {
    setSelectedPresetId(presetId);
    const preset = MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (preset.id === 'custom') {
      setMatCategory('Custom Material');
      setMatItemName('');
      setMatUnit('pieces');
      setMatValue('');
    } else {
      setMatCategory(preset.category);
      setMatItemName(preset.itemName);
      setMatUnit(preset.defaultUnit);
      setMatDescription(preset.description);
      setMatValue(String(preset.suggestedValueInr));
    }
  }

  const effectiveAmount = customAmount.trim() ? Number(customAmount) : amount;
  const resolvedOccasion =
    occasionType === 'Custom Occasion' && customOccasion.trim()
      ? customOccasion.trim()
      : occasionType;

  async function handleStartMonetaryCheckout(e: React.FormEvent) {
    e.preventDefault();
    setMonetaryError('');
    if (!Number.isFinite(effectiveAmount) || effectiveAmount <= 0) {
      setMonetaryError('Please enter a valid donation amount greater than ₹0.');
      return;
    }
    setSubmittingMonetary(true);
    try {
      const donation = await api.createDonation({
        amount: effectiveAmount.toFixed(2),
        cause: selectedCause,
        note: note.trim() || null,
        is_anonymous: isAnonymous,
        frequency,
        occasion_type: hasTribute ? resolvedOccasion : null,
        honouree_name: hasTribute ? honoureeName.trim() || null : null,
        occasion_date: hasTribute && occasionDate ? occasionDate : null,
        dedication_message: hasTribute ? dedicationMessage.trim() || null : null,
      });
      setPendingDonationId(donation.id);
      setCheckoutOpen(true);
    } catch (err) {
      setMonetaryError(err instanceof Error ? err.message : 'Could not initiate donation.');
    } finally {
      setSubmittingMonetary(false);
    }
  }

  function handleCheckoutSuccess(result: PaymentConfirmResult) {
    setCheckoutOpen(false);
    void refreshDonor();
    showToast(`Thank you! Receipt ${result.receipt_number || ''} issued.`);
    navigate(`/donate/confirmation/${result.donation_id}`, {
      state: { confirmResult: result },
    });
  }

  async function handleMaterialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMaterialError('');
    const finalCategory =
      selectedPresetId === 'custom' && customCategory.trim()
        ? customCategory.trim()
        : matCategory;
    const finalUnit = matUnit === 'custom' && customUnit.trim() ? customUnit.trim() : matUnit;
    const finalAddress =
      pickupMethod === 'dropoff' && !matAddress.trim()
        ? HOPE_ORG.address
        : matAddress.trim();

    if (matItemName.trim().length < 2) {
      setMaterialError('Please enter the material item name.');
      return;
    }
    if (finalAddress.length < 5) {
      setMaterialError('Please provide a valid pickup or drop-off address.');
      return;
    }

    setSubmittingMaterial(true);
    try {
      const created = await api.createMaterialDonation({
        category: finalCategory,
        is_custom_item: selectedPresetId === 'custom',
        item_name: matItemName.trim(),
        description: matDescription.trim() || null,
        quantity: Math.max(1, Number(matQuantity)),
        unit: finalUnit,
        condition: matCondition,
        estimated_value: matValue.trim() ? Number(matValue).toFixed(2) : null,
        pickup_method: pickupMethod,
        address: finalAddress,
        preferred_date: matPreferredDate
          ? new Date(`${matPreferredDate}T10:00:00Z`).toISOString()
          : null,
        occasion_type: hasTribute ? resolvedOccasion : null,
        honouree_name: hasTribute ? honoureeName.trim() || null : null,
        dedication_message: hasTribute ? dedicationMessage.trim() || null : null,
      });
      void refreshDonor();
      showToast('Material donation pledged! Email & WhatsApp confirmation prepared.');
      navigate('/donations?tab=material', { state: { newMaterial: created } });
    } catch (err) {
      setMaterialError(err instanceof Error ? err.message : 'Could not save material pledge.');
    } finally {
      setSubmittingMaterial(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
            Make a Difference
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
            Contribute to Hope Foundation
          </h1>
          <p className="text-sm text-[#526a5f] mt-1">
            Support a cause financially or pledge essential supplies — with instant receipts and special occasion tributes.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-[#d6e2db] p-1 self-start">
          <button
            type="button"
            onClick={() => setMode('monetary')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              mode === 'monetary'
                ? 'bg-[#0f3d2e] text-white'
                : 'text-[#355244] hover:bg-[#f3f8f5]'
            }`}
          >
            <HeartHandshake size={16} /> Monetary Gift
          </button>
          <button
            type="button"
            onClick={() => setMode('material')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              mode === 'material'
                ? 'bg-[#0f3d2e] text-white'
                : 'text-[#355244] hover:bg-[#f3f8f5]'
            }`}
          >
            <Package size={16} /> Material Donation
          </button>
        </div>
      </header>

      {/* Shared Special Occasion / Loved One Tribute Card */}
      <section className="bottle-card p-5 sm:p-6 border-l-4 border-l-[#c89b3c]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#fbf4e4] text-[#9b7019] flex items-center justify-center">
              <Gift size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f3d2e]">
                Donate on a Special Occasion or in Honour / Memory of a Loved One
              </h2>
              <p className="text-xs text-[#526a5f]">
                Celebrate a birthday, anniversary, festival, or honour someone special on your receipt &amp; tribute.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0f3d2e] cursor-pointer">
            <input
              type="checkbox"
              checked={hasTribute}
              onChange={(e) => setHasTribute(e.target.checked)}
              className="h-4 w-4 accent-[#0f3d2e]"
            />
            Add Dedication
          </label>
        </div>

        {hasTribute && (
          <div className="mt-4 pt-4 border-t border-[#e5ede8] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Occasion / Dedication Type
              </label>
              <select
                className="field-input"
                value={occasionType}
                onChange={(e) => setOccasionType(e.target.value)}
              >
                {OCCASION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {occasionType === 'Custom Occasion' ? (
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Specify Occasion
                </label>
                <input
                  className="field-input"
                  placeholder="e.g. Parents' 25th Milestone, Housewarming"
                  value={customOccasion}
                  onChange={(e) => setCustomOccasion(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Occasion Date (optional)
                </label>
                <input
                  type="date"
                  className="field-input"
                  value={occasionDate}
                  onChange={(e) => setOccasionDate(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                In Name / Honour / Memory Of
              </label>
              <input
                className="field-input"
                placeholder="e.g. Smt. Kavita Patil / Late Shri Ramesh Kulkarni"
                value={honoureeName}
                onChange={(e) => setHonoureeName(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Personal Tribute Message (optional)
              </label>
              <input
                className="field-input"
                placeholder="A warm blessing or remembrance note"
                value={dedicationMessage}
                onChange={(e) => setDedicationMessage(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {mode === 'monetary' ? (
        <form onSubmit={handleStartMonetaryCheckout} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bottle-card p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1.5">
                Choose a Cause to Support
              </label>
              <select
                className="field-input"
                value={selectedCause}
                onChange={(e) => setSelectedCause(e.target.value)}
              >
                {causes.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title} ({c.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-2">
                Giving Frequency
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'one_time', label: 'One-Time' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'quarterly', label: 'Quarterly' },
                  { id: 'annual', label: 'Annual' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFrequency(f.id as typeof frequency)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      frequency === f.id
                        ? 'bg-[#0f3d2e] text-white border-[#0f3d2e]'
                        : 'bg-white text-[#345042] border-[#d6e2db] hover:bg-[#f3f8f5]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-2">
                Select Amount (INR)
              </label>
              <div className="flex flex-wrap gap-2.5 mb-3">
                {PRESET_AMOUNTS.map((preset) => {
                  const active = !customAmount.trim() && amount === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAmount(preset);
                        setCustomAmount('');
                      }}
                      className={`px-4 py-2.5 rounded-xl text-sm font-bold border transition cursor-pointer tabular-nums ${
                        active
                          ? 'bg-[#0f3d2e] text-white border-[#0f3d2e]'
                          : 'bg-white text-[#1f3b2e] border-[#d6e2db] hover:bg-[#f3f8f5]'
                      }`}
                    >
                      {formatInr(preset)}
                    </button>
                  );
                })}
              </div>
              <input
                type="number"
                min={1}
                max={1000000}
                className="field-input"
                placeholder="Or enter a custom amount in ₹"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1.5">
                Note for Programme Team (optional)
              </label>
              <textarea
                rows={3}
                className="field-input"
                placeholder="Share any instructions or wishes..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-[#355244] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="accent-[#0f3d2e]"
              />
              Keep my name anonymous in public donor recognitions (your personal receipt will still carry your name).
            </label>

            {monetaryError && (
              <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
                {monetaryError}
              </div>
            )}
          </div>

          <aside className="bottle-card p-6 space-y-5 self-start">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#14533d]">
              <Sparkles size={14} /> Contribution Summary
            </div>
            <div className="space-y-3 text-sm border-b border-[#e3ede7] pb-4">
              <div className="flex justify-between gap-2">
                <span className="text-[#526a5f]">Cause</span>
                <span className="font-semibold text-right text-[#0f3d2e]">{selectedCause}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#526a5f]">Frequency</span>
                <span className="font-semibold capitalize">{frequency.replace('_', ' ')}</span>
              </div>
              {hasTribute && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#526a5f]">Tribute</span>
                  <span className="font-semibold text-right">
                    {resolvedOccasion}
                    {honoureeName ? ` · ${honoureeName}` : ''}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-[#edf3ef]">
                <span className="font-semibold text-[#0f3d2e]">Total</span>
                <span className="text-2xl font-extrabold text-[#0f3d2e] tabular-nums">
                  {formatInr(effectiveAmount)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingMonetary}
              className="btn-bottle w-full py-3"
            >
              <ShieldCheck size={17} />
              {submittingMonetary ? 'Preparing Checkout...' : `Proceed to Pay ${formatInr(effectiveAmount)}`}
            </button>

            <ul className="space-y-2 text-xs text-[#526a5f]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-[#14533d]" /> UPI QR, Debit/Credit Card &amp; NetBanking supported
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-[#14533d]" /> Official logo receipt issued immediately
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-[#14533d]" /> Instant Email &amp; WhatsApp confirmation
              </li>
            </ul>
          </aside>
        </form>
      ) : (
        <form onSubmit={handleMaterialSubmit} className="space-y-6">
          <div className="bottle-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#0f3d2e]">
              1. Select a Material Category or Choose Custom Item
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {MATERIAL_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset.id)}
                    className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'border-[#0f3d2e] bg-[#e9f2ec] ring-2 ring-[#0f3d2e]/15'
                        : 'border-[#d6e2db] bg-white hover:bg-[#f7faf8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0f3d2e]">{preset.category}</span>
                      {preset.id === 'custom' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#c89b3c]/25 text-[#6e4f0e]">
                          Customizable
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526a5f] mt-1 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bottle-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <h2 className="sm:col-span-2 text-lg font-bold text-[#0f3d2e]">
              2. Item &amp; Logistics Details
            </h2>

            {selectedPresetId === 'custom' && (
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Custom Category Name *
                </label>
                <input
                  className="field-input"
                  placeholder="e.g. Sports Kits, Medical Equipment, Furniture"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  required
                />
              </div>
            )}

            <div className={selectedPresetId === 'custom' ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Item Name *
              </label>
              <input
                className="field-input"
                placeholder="e.g. Cotton Blankets / NCERT Science Textbooks"
                value={matItemName}
                onChange={(e) => setMatItemName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">Quantity *</label>
              <input
                type="number"
                min={1}
                max={100000}
                className="field-input"
                value={matQuantity}
                onChange={(e) => setMatQuantity(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">Unit *</label>
              <select
                className="field-input"
                value={matUnit}
                onChange={(e) => setMatUnit(e.target.value)}
              >
                {['sets', 'kits', 'pieces', 'kg', 'boxes', 'packets', 'litres', 'units', 'custom'].map(
                  (u) => (
                    <option key={u} value={u}>
                      {u === 'custom' ? 'Custom unit...' : u}
                    </option>
                  ),
                )}
              </select>
            </div>

            {matUnit === 'custom' && (
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Enter Custom Unit *
                </label>
                <input
                  className="field-input"
                  placeholder="e.g. cartons, pairs, bundles"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">Condition</label>
              <select
                className="field-input"
                value={matCondition}
                onChange={(e) => setMatCondition(e.target.value as typeof matCondition)}
              >
                <option value="New">New</option>
                <option value="Packed">Sealed / Packed</option>
                <option value="Gently Used">Gently Used (Clean)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Estimated Value in ₹ (optional)
              </label>
              <input
                type="number"
                min={0}
                className="field-input"
                placeholder="e.g. 2500"
                value={matValue}
                onChange={(e) => setMatValue(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Handover Method *
              </label>
              <select
                className="field-input"
                value={pickupMethod}
                onChange={(e) => {
                  const val = e.target.value as 'pickup' | 'dropoff';
                  setPickupMethod(val);
                  if (val === 'dropoff' && !matAddress.trim()) {
                    setMatAddress(HOPE_ORG.address);
                  }
                }}
              >
                <option value="pickup">Request Hope Foundation Pickup</option>
                <option value="dropoff">Drop-off at Hope Foundation Center</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Preferred Date (optional)
              </label>
              <input
                type="date"
                className="field-input"
                value={matPreferredDate}
                onChange={(e) => setMatPreferredDate(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                {pickupMethod === 'pickup' ? 'Pickup Address *' : 'Drop-off Center Address *'}
              </label>
              <input
                className="field-input"
                placeholder={HOPE_ORG.address}
                value={matAddress}
                onChange={(e) => setMatAddress(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Item Notes / Custom Specifications
              </label>
              <textarea
                rows={3}
                className="field-input"
                placeholder="Size breakdown, expiry dates (if food/medical), or landmark for pickup..."
                value={matDescription}
                onChange={(e) => setMatDescription(e.target.value)}
              />
            </div>

            {materialError && (
              <div className="sm:col-span-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
                {materialError}
              </div>
            )}

            <div className="sm:col-span-2 flex justify-end pt-2">
              <button type="submit" disabled={submittingMaterial} className="btn-bottle px-7 py-3">
                <Package size={17} />
                {submittingMaterial ? 'Registering Material Pledge...' : 'Submit Material Donation'}
              </button>
            </div>
          </div>
        </form>
      )}

      <GatewayCheckoutModal
        open={checkoutOpen}
        donationId={pendingDonationId}
        cause={selectedCause}
        amount={effectiveAmount}
        donorName={donor?.full_name || 'Donor'}
        donorEmail={donor?.email || ''}
        donorPhone={donor?.phone || null}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={handleCheckoutSuccess}
      />
    </div>
  );
}
