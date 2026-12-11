import { useEffect, useState } from 'react';
import { ArrowLeft, HeartHandshake, MessageSquareHeart, Star } from 'lucide-react';
import { Link, useParams } from 'react-router';
import {
  Bar,
  BarChart,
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
  type DonorExperience,
} from '../lib/api';
import { FIELD_UPDATES, FUND_UTILIZATION } from '../lib/catalog';

export function ImpactPage() {
  const { showToast } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [causes, setCauses] = useState<Cause[]>([]);
  const [experiences, setExperiences] = useState<DonorExperience[]>([]);

  // Share experience form
  const [expForm, setExpForm] = useState({
    cause_title: 'Education for Children',
    title: '',
    story: '',
    rating: 5,
    is_anonymous: false,
  });
  const [submittingExp, setSubmittingExp] = useState(false);

  async function loadData() {
    const [st, donList, causeList, expList] = await Promise.all([
      api.getDashboardStats(),
      api.listDonations(),
      api.listCauses(),
      api.listExperiences(),
    ]);
    setStats(st);
    setDonations(donList);
    setCauses(causeList);
    setExperiences(expList);
    if (causeList.length > 0 && !causeList.some((c) => c.title === expForm.cause_title)) {
      setExpForm((curr) => ({ ...curr, cause_title: causeList[0].title }));
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const causeBreakdownData = causes.slice(0, 5).map((c) => ({
    name: c.category,
    raised: Number(c.raised_amount),
  }));

  async function handleSubmitExperience(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingExp(true);
    try {
      await api.createExperience({
        cause_title: expForm.cause_title,
        title: expForm.title.trim(),
        story: expForm.story.trim(),
        rating: expForm.rating,
        is_anonymous: expForm.is_anonymous,
      });
      setExpForm((curr) => ({ ...curr, title: '', story: '', rating: 5, is_anonymous: false }));
      showToast('Thank you for sharing your donor experience!');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save story.', 'error');
    } finally {
      setSubmittingExp(false);
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
            Impact, Transparency &amp; Stories
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
            Real Outcomes Across Our Communities
          </h1>
          <p className="text-sm text-[#526a5f] mt-1">
            Live programme totals, transparent fund allocation, field reports, and reflections shared by Hope Foundation donors.
          </p>
        </div>
        <Link to="/updates" className="btn-outline-bottle shrink-0">
          Browse Field Reports
        </Link>
      </header>

      {/* Impact KPIs */}
      <section className="bottle-gradient rounded-2xl p-6 sm:p-8 text-white grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div>
          <div className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
            Your Verified Giving
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">
            {formatInr(stats?.verified_monetary_total ?? 0)}
          </div>
          <div className="text-xs text-emerald-100/80 mt-1">
            {donations.filter((d) => d.status === 'succeeded').length} monetary contribution(s)
          </div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
            Material Pledges
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">
            {stats?.material_donation_count ?? 0}
          </div>
          <div className="text-xs text-emerald-100/80 mt-1">Supplies pledged by you</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
            Active Causes
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">
            {causes.length}
          </div>
          <div className="text-xs text-emerald-100/80 mt-1">Education, health, water &amp; nutrition</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
            Community Stories
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">
            {experiences.length}
          </div>
          <div className="text-xs text-emerald-100/80 mt-1">Donor experiences shared</div>
        </div>
      </section>

      {/* Chart + Fund Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bottle-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0f3d2e]">Funding Raised by Cause Area</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={causeBreakdownData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ede7" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4f6b5d' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4f6b5d' }} />
                <Tooltip formatter={(v: unknown) => formatInr(Number(v))} />
                <Bar dataKey="raised" fill="#0f3d2e" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bottle-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0f3d2e]">Transparent Fund Allocation</h2>
          <p className="text-xs text-[#526a5f]">
            How every rupee entrusted to Hope Foundation is allocated across programmes and governance.
          </p>
          <div className="space-y-4 pt-1">
            {FUND_UTILIZATION.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-[#18392b]">
                  <span>{row.label}</span>
                  <span>{row.percent}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#e6efe9] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${row.percent}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Field Updates Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0f3d2e]">Recent Field Updates</h2>
          <Link to="/updates" className="text-sm font-semibold text-[#14533d] hover:underline">
            View all reports →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {FIELD_UPDATES.map((u) => (
            <Link
              key={u.id}
              to={`/updates/${u.id}`}
              className="bottle-card overflow-hidden hover:border-[#0f3d2e] transition"
            >
              <img src={u.image} alt={u.title} className="h-40 w-full object-cover" />
              <div className="p-5 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#14533d]">
                  {u.category} · {u.location}
                </span>
                <h3 className="text-base font-bold text-[#0f3d2e] leading-snug">{u.title}</h3>
                <p className="text-xs text-[#526a5f] line-clamp-2">{u.summary}</p>
                <div className="text-[11px] font-semibold text-[#14533d] pt-1">{u.beneficiaries}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Donor Experiences & Share Story */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bottle-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center">
              <MessageSquareHeart size={19} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0f3d2e]">Share Your Experience</h2>
              <p className="text-xs text-[#526a5f]">
                Inspire others by sharing what giving with Hope Foundation means to you.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitExperience} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Cause Supported
              </label>
              <select
                className="field-input"
                value={expForm.cause_title}
                onChange={(e) => setExpForm({ ...expForm, cause_title: e.target.value })}
              >
                {causes.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Headline / Title *
              </label>
              <input
                className="field-input"
                placeholder="e.g. Celebrated my daughter's birthday with school kits"
                value={expForm.title}
                onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                required
                minLength={3}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1">
                Your Experience *
              </label>
              <textarea
                rows={4}
                className="field-input"
                placeholder="Share your reflection or why this cause matters to you..."
                value={expForm.story}
                onChange={(e) => setExpForm({ ...expForm, story: e.target.value })}
                required
                minLength={10}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setExpForm({ ...expForm, rating: n })}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      size={18}
                      className={
                        n <= expForm.rating
                          ? 'fill-[#c89b3c] text-[#c89b3c]'
                          : 'text-slate-300'
                      }
                    />
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#355244] cursor-pointer">
                <input
                  type="checkbox"
                  checked={expForm.is_anonymous}
                  onChange={(e) => setExpForm({ ...expForm, is_anonymous: e.target.checked })}
                  className="accent-[#0f3d2e]"
                />
                Post anonymously
              </label>
            </div>

            <button type="submit" disabled={submittingExp} className="btn-bottle w-full">
              {submittingExp ? 'Sharing Story...' : 'Publish Donor Story'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-3 bottle-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0f3d2e]">Community Donor Reflections</h2>
          {experiences.length === 0 ? (
            <div className="rounded-xl bg-[#f5f7f4] p-6 text-sm text-[#526a5f]">
              Be the first donor to share your story with the Hope Foundation community!
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
              {experiences.map((exp) => (
                <article
                  key={exp.id}
                  className="rounded-xl border border-[#deebe3] bg-[#f9fbf9] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0f3d2e] text-sm">{exp.donor_name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e5f1ea] text-[#0f3d2e]">
                        {exp.cause_title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: exp.rating }).map((_, idx) => (
                        <Star key={idx} size={13} className="fill-[#c89b3c] text-[#c89b3c]" />
                      ))}
                    </div>
                  </div>
                  <h3 className="font-bold text-[#143d2c] text-sm">{exp.title}</h3>
                  <p className="text-sm text-[#355043] leading-relaxed">{exp.story}</p>
                  <div className="text-[11px] text-[#526a5f]">{formatDate(exp.created_at)}</div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function UpdatesPage() {
  const [filter, setFilter] = useState('All');
  const items = FIELD_UPDATES.filter((u) => filter === 'All' || u.category === filter);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">Field Reports</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
          Stories &amp; Programme Updates
        </h1>
      </header>
      <div className="flex flex-wrap gap-2">
        {['All', 'Field Report', 'Campaign Milestone', 'Community Impact'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
              filter === cat
                ? 'bg-[#0f3d2e] text-white border-[#0f3d2e]'
                : 'bg-white text-[#355244] border-[#d6e2db]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {items.map((u) => (
          <Link key={u.id} to={`/updates/${u.id}`} className="bottle-card overflow-hidden">
            <img src={u.image} alt={u.title} className="h-44 w-full object-cover" />
            <div className="p-5 space-y-2">
              <span className="text-[11px] font-bold uppercase text-[#14533d]">
                {u.category} · {formatDate(u.date)}
              </span>
              <h2 className="text-lg font-bold text-[#0f3d2e]">{u.title}</h2>
              <p className="text-sm text-[#526a5f]">{u.summary}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function UpdateDetailPage() {
  const { updateId = '' } = useParams();
  const item = FIELD_UPDATES.find((u) => u.id === updateId);
  if (!item) {
    return (
      <div className="bottle-card p-8 text-center max-w-lg mx-auto space-y-3">
        <h1 className="text-xl font-bold text-[#0f3d2e]">Update not found</h1>
        <Link to="/updates" className="btn-bottle">
          Back to Field Reports
        </Link>
      </div>
    );
  }
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link to="/updates" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14533d]">
        <ArrowLeft size={16} /> Back to field reports
      </Link>
      <article className="bottle-card overflow-hidden">
        <img src={item.image} alt={item.title} className="w-full h-64 object-cover" />
        <div className="p-7 space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-[#14533d]">
            {item.category} · {item.location} · {formatDate(item.date)}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e]">{item.title}</h1>
          <div className="rounded-xl bg-[#e9f2ec] px-4 py-2.5 text-sm font-semibold text-[#0f3d2e]">
            Reach: {item.beneficiaries}
          </div>
          <p className="text-base text-[#345042] leading-relaxed">{item.content}</p>
          <div className="pt-2">
            <Link to={`/donate?cause=${item.causeSlug}`} className="btn-bottle">
              <HeartHandshake size={16} /> Support This Programme
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
