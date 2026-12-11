import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Cake,
  Gift,
  HandHeart,
  Leaf,
  Package,
  PlusCircle,
  ReceiptText,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import {
  api,
  formatDate,
  formatInr,
  type Cause,
  type DashboardStats,
  type Donation,
  type MaterialDonation,
} from '../lib/api';

export function DashboardPage() {
  const { donor, setUnreadNotifications } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [materials, setMaterials] = useState<MaterialDonation[]>([]);
  const [causes, setCauses] = useState<Cause[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [st, donList, matList, causeList] = await Promise.all([
          api.getDashboardStats(),
          api.listDonations(),
          api.listMaterialDonations(),
          api.listCauses(),
        ]);
        if (!active) return;
        setStats(st);
        setDonations(donList);
        setMaterials(matList);
        setCauses(causeList);
        setUnreadNotifications(st.unread_notifications);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [setUnreadNotifications]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of donations) {
      if (d.status !== 'succeeded') continue;
      const dt = new Date(d.created_at);
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      map.set(label, (map.get(label) || 0) + Number(d.amount));
    }
    if (map.size === 0) {
      return [{ month: 'Current', amount: 0 }];
    }
    return Array.from(map.entries()).map(([month, amount]) => ({ month, amount }));
  }, [donations]);

  return (
    <div className="space-y-6">
      {/* Birthday Celebration or Reminder */}
      {stats?.is_birthday_today && (
        <div className="rounded-2xl bg-gradient-to-r from-[#0b2f23] via-[#14533d] to-[#1b6b4f] text-white p-6 shadow-lg border border-[#c89b3c]/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-[#c89b3c] text-[#092a1f] flex items-center justify-center shrink-0">
              <Cake size={24} />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#f6d98f]">
                Birthday Wishes from Hope Foundation
              </span>
              <h2 className="text-xl font-extrabold text-white mt-0.5">
                Happy Birthday, {donor?.full_name}!
              </h2>
              <p className="text-sm text-emerald-100/90 mt-1">
                Wishing you joy, health, and abundance. Celebrate your milestone by dedicating a gift to children or families in need.
              </p>
            </div>
          </div>
          <Link to="/donate?occasion=Birthday" className="btn-gold shrink-0">
            <Gift size={16} /> Dedicate a Birthday Gift
          </Link>
        </div>
      )}

      {!stats?.is_birthday_today && !donor?.date_of_birth && !loading && (
        <div className="rounded-2xl bg-[#fbf4e4] border border-[#e6cf99] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-[#4a3710]">
            <Cake size={18} className="text-[#9e741f]" />
            <span>
              Add your birthday in your profile to receive personalized birthday wishes and milestone reminders from Hope Foundation.
            </span>
          </div>
          <Link to="/profile/personal" className="text-xs font-bold text-[#0f3d2e] underline">
            Add Birthday Now →
          </Link>
        </div>
      )}

      {!stats?.is_birthday_today &&
        stats?.days_until_birthday != null &&
        stats.days_until_birthday > 0 &&
        stats.days_until_birthday <= 14 && (
          <div className="rounded-2xl bg-[#e9f2ec] border border-[#bfd8c8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm text-[#143d2c]">
              <Cake size={18} className="text-[#14533d]" />
              <span>
                Your birthday is in <strong>{stats.days_until_birthday} day{stats.days_until_birthday === 1 ? '' : 's'}</strong>! Celebrate by sharing hope with a cause close to your heart.
              </span>
            </div>
            <Link to="/donate?occasion=Birthday" className="btn-bottle text-xs py-2 px-4">
              Plan a Birthday Tribute
            </Link>
          </div>
        )}

      {/* Hero Banner */}
      <section className="bottle-gradient rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-200">
            <Sparkles size={13} /> Hope Foundation · Donor Overview
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Namaste, {donor?.full_name}
          </h1>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            Your generosity powers education, healthcare, clean water, and community nutrition programmes.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link to="/donate" className="btn-gold">
            <HandHeart size={17} /> Make a Donation
          </Link>
          <Link
            to="/donate?mode=material"
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-4 py-2.5 text-sm font-semibold text-white border border-white/20 transition"
          >
            <Package size={17} /> Donate Material
          </Link>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bottle-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#526a5f]">
            <span>Verified Monetary Giving</span>
            <ReceiptText size={17} className="text-[#0f3d2e]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0f3d2e] mt-2 tabular-nums">
            {formatInr(stats?.verified_monetary_total ?? 0)}
          </div>
          <p className="text-xs text-[#526a5f] mt-1">
            {stats?.monetary_donation_count ?? 0} verified contribution(s)
          </p>
        </div>

        <div className="bottle-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#526a5f]">
            <span>Material Donations</span>
            <Package size={17} className="text-[#14533d]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0f3d2e] mt-2 tabular-nums">
            {stats?.material_donation_count ?? 0}
          </div>
          <p className="text-xs text-[#526a5f] mt-1">
            {stats?.pending_material_count ?? 0} awaiting pickup/review
          </p>
        </div>

        <div className="bottle-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#526a5f]">
            <span>Active NGO Causes</span>
            <Leaf size={17} className="text-[#1b6b4f]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0f3d2e] mt-2 tabular-nums">
            {stats?.causes_count ?? causes.length}
          </div>
          <Link to="/causes" className="text-xs font-semibold text-[#14533d] hover:underline mt-1 inline-block">
            Explore or suggest a need →
          </Link>
        </div>

        <div className="bottle-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#526a5f]">
            <span>Unread Notifications</span>
            <Bell size={17} className="text-[#c89b3c]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0f3d2e] mt-2 tabular-nums">
            {stats?.unread_notifications ?? 0}
          </div>
          <Link
            to="/communication/notifications"
            className="text-xs font-semibold text-[#14533d] hover:underline mt-1 inline-block"
          >
            View alerts &amp; wishes →
          </Link>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bottle-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#0f3d2e]">Your Giving Trend</h2>
              <p className="text-xs text-[#526a5f]">Verified monetary contributions over time</p>
            </div>
            <Link to="/donations" className="text-xs font-semibold text-[#14533d] hover:underline">
              Full history →
            </Link>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyChartData}>
                <defs>
                  <linearGradient id="bottleFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f3d2e" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#0f3d2e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ede7" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#4f6b5d' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4f6b5d' }} />
                <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#0f3d2e"
                  strokeWidth={2.5}
                  fill="url(#bottleFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bottle-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0f3d2e]">Quick Actions</h2>
          <div className="space-y-2.5">
            {[
              {
                to: '/donate?occasion=Birthday',
                title: 'Donate for a Special Occasion',
                desc: 'Birthday, anniversary, or in memory of a loved one',
                icon: Gift,
              },
              {
                to: '/donate?mode=material',
                title: 'Pledge Material Supplies',
                desc: 'Preset kits or fully customizable items',
                icon: Package,
              },
              {
                to: '/causes',
                title: 'Suggest a Community Need',
                desc: 'Share a local need with our programme team',
                icon: PlusCircle,
              },
              {
                to: '/impact',
                title: 'Share Your Experience',
                desc: 'Tell others what inspired your support',
                icon: Sparkles,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#deebe3] hover:border-[#0f3d2e] hover:bg-[#f4f9f6] transition"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-lg bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center shrink-0">
                      <Icon size={17} />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#0f3d2e]">{item.title}</div>
                      <div className="text-xs text-[#526a5f]">{item.desc}</div>
                    </div>
                  </div>
                  <ArrowRight size={15} className="text-[#526a5f] shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Donations & Active Causes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bottle-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0f3d2e]">Recent Contributions</h2>
            <Link to="/donations" className="text-xs font-semibold text-[#14533d] hover:underline">
              View all →
            </Link>
          </div>
          {donations.length === 0 && materials.length === 0 ? (
            <div className="rounded-xl bg-[#f5f7f4] p-5 text-sm text-[#526a5f]">
              You haven&apos;t made a donation yet. Start with a monetary gift or material pledge today!
            </div>
          ) : (
            <div className="space-y-3">
              {donations.slice(0, 3).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#e3ede7] bg-[#fafcfa]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0f3d2e]">{d.cause}</div>
                    <div className="text-xs text-[#526a5f]">
                      {formatDate(d.created_at)}
                      {d.occasion_type ? ` · ${d.occasion_type}` : ''}
                      {d.honouree_name ? ` (${d.honouree_name})` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-[#0f3d2e] tabular-nums">
                      {formatInr(d.amount)}
                    </div>
                    <Link
                      to={d.receipt_id ? `/donations/${d.id}/receipt` : `/donations/${d.id}`}
                      className="text-[11px] font-semibold text-[#14533d] hover:underline"
                    >
                      {d.receipt_number ? `Receipt ${d.receipt_number}` : d.status}
                    </Link>
                  </div>
                </div>
              ))}
              {materials.slice(0, 2).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#e3ede7] bg-[#fafcfa]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0f3d2e]">
                      Material: {m.item_name}
                    </div>
                    <div className="text-xs text-[#526a5f]">
                      {m.quantity} {m.unit} · {m.pickup_method}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#e5f1ea] text-[#0f3d2e]">
                    {m.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bottle-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0f3d2e]">Featured Causes</h2>
            <Link to="/causes" className="text-xs font-semibold text-[#14533d] hover:underline">
              Explore all →
            </Link>
          </div>
          <div className="space-y-3.5">
            {causes.slice(0, 3).map((cause) => {
              const goal = Math.max(1, Number(cause.goal_amount));
              const raised = Number(cause.raised_amount);
              const pct = Math.min(100, Math.round((raised / goal) * 100));
              return (
                <div key={cause.id} className="p-3.5 rounded-xl border border-[#e3ede7] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/causes/${cause.slug}`}
                      className="text-sm font-bold text-[#0f3d2e] hover:underline"
                    >
                      {cause.title}
                    </Link>
                    <span className="text-xs font-semibold text-[#14533d]">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#e5f1ea] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0f3d2e]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#526a5f]">
                    <span>{formatInr(raised)} raised</span>
                    <span>Goal {formatInr(goal)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
