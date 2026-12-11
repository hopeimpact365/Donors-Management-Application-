import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  HeartHandshake,
  Lightbulb,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { api, formatInr, type Cause } from '../lib/api';
import { FIELD_CAMPAIGNS } from '../lib/catalog';

export function CausesPage() {
  const { showToast } = useAuth();
  const [causes, setCauses] = useState<Cause[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Practical user-side "Suggest a Community Need" modal (submitted to NGO for review)
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [suggestion, setSuggestion] = useState({
    related_cause_id: '',
    topic: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .listCauses()
      .then(setCauses)
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(causes.map((c) => c.category)))],
    [causes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return causes.filter((c) => {
      const catOk = categoryFilter === 'All' || c.category === categoryFilter;
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [causes, categoryFilter, search]);

  async function handleSubmitSuggestion(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createCauseDiscussion({
        cause_id: suggestion.related_cause_id || null,
        topic: `Community Need: ${suggestion.topic.trim()}`,
        message: suggestion.message.trim(),
      });
      setShowSuggestModal(false);
      setSuggestion({ related_cause_id: '', topic: '', message: '' });
      showToast('Thank you! Your suggestion has been sent to Hope Foundation for review.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit suggestion.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
            Active Programmes
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
            Causes You Can Support
          </h1>
          <p className="text-sm text-[#526a5f] mt-1">
            Explore verified Hope Foundation initiatives or recommend a community need to our programme team.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSuggestModal(true)}
          className="btn-outline-bottle shrink-0"
        >
          <Lightbulb size={16} /> Suggest a Community Need
        </button>
      </header>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0f3d2e] text-white border-[#0f3d2e]'
                  : 'bg-white text-[#355244] border-[#d6e2db]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="relative sm:w-64">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#526a5f]"
          />
          <input
            className="field-input pl-9 text-xs py-2"
            placeholder="Search causes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {loading ? (
        <div className="bottle-card p-8 text-center text-sm text-[#526a5f]">Loading causes...</div>
      ) : filtered.length === 0 ? (
        <div className="bottle-card p-8 text-center text-sm text-[#526a5f]">
          No causes match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((cause) => {
            const goal = Math.max(1, Number(cause.goal_amount));
            const raised = Number(cause.raised_amount);
            const pct = Math.min(100, Math.round((raised / goal) * 100));
            return (
              <article key={cause.id} className="bottle-card overflow-hidden flex flex-col">
                <div className="relative h-44 bg-[#e5f1ea]">
                  {cause.image_url && (
                    <img
                      src={cause.image_url}
                      alt={cause.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0f3d2e]/90 text-white">
                    {cause.category}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <Link
                      to={`/causes/${cause.slug}`}
                      className="text-lg font-bold text-[#0f3d2e] hover:underline block"
                    >
                      {cause.title}
                    </Link>
                    <p className="text-xs text-[#4a6357] flex items-center gap-1">
                      <MapPin size={13} /> {cause.location}
                    </p>
                    <p className="text-sm text-[#526a5f] line-clamp-3 leading-relaxed">
                      {cause.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <div className="h-2 rounded-full bg-[#e5f1ea] overflow-hidden">
                      <div className="h-full rounded-full bg-[#0f3d2e]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-[#526a5f]">
                      <span>
                        <strong className="text-[#0f3d2e]">{formatInr(raised)}</strong> raised
                      </span>
                      <span>Goal {formatInr(goal)}</span>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <Link
                        to={`/donate?cause=${encodeURIComponent(cause.slug)}`}
                        className="btn-bottle flex-1 text-xs py-2"
                      >
                        <HeartHandshake size={14} /> Donate
                      </Link>
                      <Link to={`/causes/${cause.slug}`} className="btn-outline-bottle text-xs py-2">
                        Details
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showSuggestModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-[#d6e2db] max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="bottle-gradient text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lightbulb size={18} />
                <h2 className="text-lg font-bold text-white">Suggest a Community Need</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSuggestModal(false)}
                className="h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmitSuggestion} className="p-6 space-y-4">
              <p className="text-xs text-[#526a5f] leading-relaxed">
                Notice an urgent community need (school supplies, health camp, water point, or nutrition support)? Share it with Hope Foundation&apos;s programme team for review.
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Related Focus Area (optional)
                </label>
                <select
                  className="field-input"
                  value={suggestion.related_cause_id}
                  onChange={(e) =>
                    setSuggestion({ ...suggestion, related_cause_id: e.target.value })
                  }
                >
                  <option value="">New Initiative / General Need</option>
                  {causes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Title / Need Summary *
                </label>
                <input
                  className="field-input"
                  placeholder="e.g. Solar lamps for rural evening study center"
                  value={suggestion.topic}
                  onChange={(e) => setSuggestion({ ...suggestion, topic: e.target.value })}
                  required
                  minLength={3}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Location &amp; Details *
                </label>
                <textarea
                  rows={4}
                  className="field-input"
                  placeholder="Describe the community need, location, and people who would benefit..."
                  value={suggestion.message}
                  onChange={(e) => setSuggestion({ ...suggestion, message: e.target.value })}
                  required
                  minLength={10}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSuggestModal(false)}
                  className="btn-outline-bottle"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-bottle">
                  {submitting ? 'Submitting...' : 'Send Suggestion to NGO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function CauseDetailPage() {
  const { causeId = '' } = useParams();
  const [cause, setCause] = useState<Cause | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listCauses()
      .then((list) => setCause(list.find((c) => c.slug === causeId || c.id === causeId) || null))
      .finally(() => setLoading(false));
  }, [causeId]);

  if (loading) return <div className="text-sm text-[#526a5f]">Loading cause details...</div>;
  if (!cause) {
    return (
      <div className="bottle-card p-8 text-center max-w-lg mx-auto space-y-3">
        <h1 className="text-xl font-bold text-[#0f3d2e]">Cause not found</h1>
        <Link to="/causes" className="btn-bottle">
          Explore Causes
        </Link>
      </div>
    );
  }

  const goal = Math.max(1, Number(cause.goal_amount));
  const raised = Number(cause.raised_amount);
  const pct = Math.min(100, Math.round((raised / goal) * 100));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link to="/causes" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14533d]">
        <ArrowLeft size={16} /> Back to all causes
      </Link>

      <div className="bottle-card overflow-hidden">
        {cause.image_url && (
          <img src={cause.image_url} alt={cause.title} className="w-full h-64 object-cover" />
        )}
        <div className="p-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#e5f1ea] text-[#0f3d2e]">
              {cause.category}
            </span>
            <span className="text-xs text-[#526a5f] inline-flex items-center gap-1">
              <MapPin size={13} /> {cause.location}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e]">{cause.title}</h1>
          <p className="text-base text-[#345042] leading-relaxed">{cause.description}</p>
          <div className="rounded-xl bg-[#f5f8f6] border border-[#dce8e1] p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#14533d]">
              Programme Progress
            </div>
            <div className="h-2.5 rounded-full bg-[#dfece4] overflow-hidden">
              <div className="h-full rounded-full bg-[#0f3d2e]" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex justify-between text-sm">
              <span>
                <strong className="text-[#0f3d2e]">{formatInr(raised)}</strong> raised ({pct}%)
              </span>
              <span className="text-[#526a5f]">Goal {formatInr(goal)}</span>
            </div>
            <p className="text-xs text-[#4b6759] pt-1">Outcome focus: {cause.impact_summary}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/donate?cause=${encodeURIComponent(cause.slug)}`} className="btn-bottle">
              <HeartHandshake size={16} /> Donate to This Cause
            </Link>
            <Link to="/donate?mode=material" className="btn-outline-bottle">
              Pledge Material Supplies
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CampaignsPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">Campaigns</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
          Active Fundraising Drives
        </h1>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {FIELD_CAMPAIGNS.map((c) => {
          const pct = Math.min(100, Math.round((c.raised / c.goal) * 100));
          return (
            <div key={c.id} className="bottle-card overflow-hidden flex flex-col">
              <img src={c.image} alt={c.title} className="h-44 w-full object-cover" />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#14533d]">{c.location}</div>
                  <h2 className="text-lg font-bold text-[#0f3d2e]">{c.title}</h2>
                  <p className="text-sm text-[#526a5f]">{c.description}</p>
                </div>
                <div className="space-y-2">
                  <div className="h-2 rounded-full bg-[#e5f1ea] overflow-hidden">
                    <div className="h-full bg-[#0f3d2e]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-[#526a5f]">
                    <span>{formatInr(c.raised)} raised</span>
                    <span>{pct}% of {formatInr(c.goal)}</span>
                  </div>
                  <Link to={`/donate?cause=${c.causeSlug}`} className="btn-bottle w-full text-xs py-2">
                    Support Campaign
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
