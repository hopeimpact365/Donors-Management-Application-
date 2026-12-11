import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Cake,
  CheckCheck,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  TicketCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import {
  api,
  formatDate,
  type CauseDiscussion,
  type ContactInquiry,
  type DonorNotification,
  type NotificationLog,
} from '../lib/api';
import { HOPE_ORG, INQUIRY_CATEGORIES } from '../lib/catalog';

export function CommunicationHubPage() {
  const { unreadNotifications } = useAuth();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">Communication</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
          Stay Connected with Hope Foundation
        </h1>
        <p className="text-sm text-[#526a5f] mt-1">
          View birthday wishes, donation receipts, email/WhatsApp confirmations, or reach our donor care desk.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/communication/notifications"
          className="bottle-card p-6 space-y-3 hover:border-[#0f3d2e] transition"
        >
          <div className="flex items-center justify-between">
            <div className="h-11 w-11 rounded-xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center">
              <Bell size={20} />
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#fbf4e4] text-[#7c570f]">
              {unreadNotifications} unread
            </span>
          </div>
          <h2 className="text-lg font-bold text-[#0f3d2e]">Notifications &amp; Delivery Logs</h2>
          <p className="text-sm text-[#526a5f]">
            Birthday wishes, official receipt alerts, and Email / WhatsApp delivery status.
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14533d]">
            Open notifications <ArrowRight size={14} />
          </span>
        </Link>

        <Link
          to="/communication/messages"
          className="bottle-card p-6 space-y-3 hover:border-[#0f3d2e] transition"
        >
          <div className="h-11 w-11 rounded-xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center">
            <MessageSquare size={20} />
          </div>
          <h2 className="text-lg font-bold text-[#0f3d2e]">Messages &amp; Suggestions</h2>
          <p className="text-sm text-[#526a5f]">
            View NGO updates, your community suggestions, and support inquiry tickets.
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14533d]">
            Open messages <ArrowRight size={14} />
          </span>
        </Link>

        <Link
          to="/communication/contact"
          className="bottle-card p-6 space-y-3 hover:border-[#0f3d2e] transition"
        >
          <div className="h-11 w-11 rounded-xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center">
            <Send size={20} />
          </div>
          <h2 className="text-lg font-bold text-[#0f3d2e]">Contact Hope Foundation</h2>
          <p className="text-sm text-[#526a5f]">
            Submit an inquiry directly to our database with a trackable ticket number.
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14533d]">
            Send inquiry <ArrowRight size={14} />
          </span>
        </Link>
      </div>

      <section className="bottle-card p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="flex items-start gap-3">
          <MapPin size={18} className="text-[#0f3d2e] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[#0f3d2e]">Office Location</div>
            <div className="text-xs text-[#526a5f] mt-0.5">{HOPE_ORG.address}</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Phone size={18} className="text-[#0f3d2e] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[#0f3d2e]">Phone &amp; WhatsApp</div>
            <div className="text-xs text-[#526a5f] mt-0.5">{HOPE_ORG.phone}</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Mail size={18} className="text-[#0f3d2e] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[#0f3d2e]">Official Email</div>
            <div className="text-xs text-[#526a5f] mt-0.5">{HOPE_ORG.email}</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Globe size={18} className="text-[#0f3d2e] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[#0f3d2e]">Website</div>
            <a
              href={HOPE_ORG.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#14533d] underline mt-0.5 inline-block"
            >
              {HOPE_ORG.website}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

export function NotificationsPage() {
  const { setUnreadNotifications, showToast } = useAuth();
  const [notifications, setNotifications] = useState<DonorNotification[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [tab, setTab] = useState<'alerts' | 'logs'>('alerts');

  async function loadAll() {
    const [nList, lList] = await Promise.all([
      api.listNotifications(),
      api.listNotificationLogs(),
    ]);
    setNotifications(nList);
    setLogs(lList);
    setUnreadNotifications(nList.filter((n) => !n.is_read).length);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markOne(id: string) {
    await api.markNotificationRead(id);
    await loadAll();
  }

  async function markAll() {
    await api.markAllNotificationsRead();
    showToast('All notifications marked as read.');
    await loadAll();
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">Alerts</p>
          <h1 className="text-2xl font-extrabold text-[#0f3d2e] mt-1">
            Notifications &amp; Message Delivery
          </h1>
          <p className="text-sm text-[#526a5f]">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-[#d6e2db] p-1">
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'alerts' ? 'bg-[#0f3d2e] text-white' : 'text-[#355244]'
              }`}
            >
              In-App Alerts ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'logs' ? 'bg-[#0f3d2e] text-white' : 'text-[#355244]'
              }`}
            >
              Email &amp; WhatsApp Log ({logs.length})
            </button>
          </div>
          {unreadCount > 0 && tab === 'alerts' && (
            <button type="button" onClick={markAll} className="btn-outline-bottle text-xs py-2">
              <CheckCheck size={14} /> Mark All Read
            </button>
          )}
        </div>
      </header>

      {tab === 'alerts' ? (
        notifications.length === 0 ? (
          <div className="bottle-card p-8 text-center text-sm text-[#526a5f]">
            No notifications yet.
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`bottle-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  !n.is_read ? 'border-l-4 border-l-[#0f3d2e] bg-[#f8fbf9]' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {n.category === 'Birthday' && <Cake size={15} className="text-[#c89b3c]" />}
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e5f1ea] text-[#0f3d2e]">
                      {n.category}
                    </span>
                    <span className="text-xs text-[#526a5f]">{formatDate(n.created_at)}</span>
                  </div>
                  <h2 className="text-base font-bold text-[#0f3d2e]">{n.title}</h2>
                  <p className="text-sm text-[#355043]">{n.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={n.link}
                    onClick={() => {
                      if (!n.is_read) void markOne(n.id);
                    }}
                    className="btn-bottle text-xs py-2 px-3.5"
                  >
                    Open
                  </Link>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => void markOne(n.id)}
                      className="btn-outline-bottle text-xs py-2 px-3"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : logs.length === 0 ? (
        <div className="bottle-card p-8 text-center text-sm text-[#526a5f]">
          Email and WhatsApp confirmations will be logged here after your donations or birthday wishes.
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div
              key={log.id}
              className="bottle-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full font-bold uppercase bg-[#e5f1ea] text-[#0f3d2e]">
                    {log.channel}
                  </span>
                  <span className="font-semibold text-[#0f3d2e]">{log.subject}</span>
                </div>
                <p className="text-xs text-[#526a5f] mt-1">
                  To: {log.recipient} · {log.detail}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 uppercase">
                  {log.status}
                </span>
                <div className="text-[11px] text-[#526a5f] mt-1">{formatDate(log.created_at)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MessagesPage() {
  const [discussions, setDiscussions] = useState<CauseDiscussion[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);

  useEffect(() => {
    Promise.all([api.listCauseDiscussions(), api.listInquiries()]).then(([d, i]) => {
      setDiscussions(d);
      setInquiries(i);
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">Inbox</p>
          <h1 className="text-2xl font-extrabold text-[#0f3d2e] mt-1">
            NGO Messages &amp; Discussions
          </h1>
        </div>
        <Link to="/causes" className="btn-bottle text-xs py-2">
          Discuss a Cause
        </Link>
      </header>

      <div className="bottle-card p-6 space-y-3 border-l-4 border-l-[#0f3d2e]">
        <span className="text-xs font-bold uppercase tracking-wider text-[#14533d]">
          Hope Foundation · Gadhinglaj Desk
        </span>
        <h2 className="text-lg font-bold text-[#0f3d2e]">
          Welcome to our transparent donor community
        </h2>
        <p className="text-sm text-[#355043] leading-relaxed">
          Whether you want to suggest a community need, schedule a material supply handover, or plan a birthday or memorial donation, our team is ready to assist at {HOPE_ORG.phone} or {HOPE_ORG.email}.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0f3d2e]">Community Need Suggestions ({discussions.length})</h2>
        {discussions.length === 0 ? (
          <div className="bottle-card p-6 text-sm text-[#526a5f]">
            No cause messages yet. Visit <Link to="/causes" className="underline font-semibold text-[#0f3d2e]">Causes</Link> to start a conversation.
          </div>
        ) : (
          discussions.map((d) => (
            <div key={d.id} className="bottle-card p-4 space-y-1">
              <div className="flex justify-between text-xs text-[#526a5f]">
                <strong className="text-[#0f3d2e] text-sm">{d.topic}</strong>
                <span>{formatDate(d.created_at)}</span>
              </div>
              <p className="text-sm text-[#355043]">{d.message}</p>
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0f3d2e]">Support Inquiries ({inquiries.length})</h2>
        {inquiries.length === 0 ? (
          <div className="bottle-card p-6 text-sm text-[#526a5f]">
            No inquiries submitted yet.
          </div>
        ) : (
          inquiries.map((inq) => (
            <div key={inq.id} className="bottle-card p-4 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-[#14533d]">{inq.ticket_number}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#e5f1ea] text-[#0f3d2e] font-semibold">
                  {inq.category}
                </span>
              </div>
              <div className="font-bold text-sm text-[#0f3d2e]">{inq.subject}</div>
              <p className="text-sm text-[#355043]">{inq.message}</p>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export function ContactPage() {
  const { donor, showToast, refreshDonor } = useAuth();
  const [form, setForm] = useState({
    name: donor?.full_name || '',
    email: donor?.email || '',
    phone: donor?.phone || '',
    category: INQUIRY_CATEGORIES[0] as string,
    custom_category: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<ContactInquiry | null>(null);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listInquiries().then(setInquiries);
  }, []);

  const isCustomCategory = form.category === 'Custom / Other (Specify)';
  const canSubmit =
    form.name.trim().length >= 2 &&
    form.email.includes('@') &&
    form.subject.trim().length >= 3 &&
    form.message.trim().length >= 10 &&
    (!isCustomCategory || form.custom_category.trim().length >= 2);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await api.createInquiry({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        category: form.category,
        custom_category: isCustomCategory ? form.custom_category.trim() : null,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSubmittedTicket(created);
      setForm((curr) => ({ ...curr, subject: '', message: '', custom_category: '' }));
      showToast(`Inquiry ${created.ticket_number} saved and sent to Hope Foundation!`);
      const updated = await api.listInquiries();
      setInquiries(updated);
      void refreshDonor();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
          Donor Care &amp; Support
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
          Contact Hope Foundation
        </h1>
        <p className="text-sm text-[#526a5f] mt-1">
          Reach our team in Gadhinglaj directly — every inquiry is saved in our database with a reference ticket.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bottle-card p-6 sm:p-7 space-y-5">
          {submittedTicket ? (
            <div className="text-center py-6 space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center mx-auto">
                <TicketCheck size={28} />
              </div>
              <h2 className="text-xl font-extrabold text-[#0f3d2e]">
                Inquiry Recorded · {submittedTicket.ticket_number}
              </h2>
              <p className="text-sm text-[#526a5f] max-w-md mx-auto">
                Thank you, {submittedTicket.name}. Your message under <strong>{submittedTicket.category}</strong> has been logged for our Gadhinglaj team.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedTicket(null)}
                className="btn-bottle"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Full Name *
                </label>
                <input
                  className="field-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  className="field-input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  className="field-input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Why are you reaching out? *
                </label>
                <select
                  className="field-input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {INQUIRY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {isCustomCategory && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#233d31] mb-1">
                    Specify Custom Category *
                  </label>
                  <input
                    className="field-input"
                    placeholder="e.g. Corporate CSR Partnership, School Kit Sponsorship"
                    value={form.custom_category}
                    onChange={(e) => setForm({ ...form, custom_category: e.target.value })}
                    required
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#233d31] mb-1">Subject *</label>
                <input
                  className="field-input"
                  placeholder="Brief summary of your inquiry"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                  minLength={3}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#233d31] mb-1">
                  Message * (minimum 10 characters)
                </label>
                <textarea
                  rows={4}
                  className="field-input"
                  placeholder="Please provide at least 10 characters describing how we can assist you..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  required
                  minLength={10}
                />
              </div>

              {error && (
                <div className="sm:col-span-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
                  {error}
                </div>
              )}

              <div className="sm:col-span-2">
                <button type="submit" disabled={!canSubmit || submitting} className="btn-bottle px-6">
                  <Send size={15} />
                  {submitting ? 'Submitting Inquiry...' : 'Submit Inquiry'}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <div className="bottle-card p-5 space-y-4">
            <h2 className="text-base font-bold text-[#0f3d2e]">Official Hope Foundation Details</h2>

            <div className="flex items-start gap-3 text-sm">
              <MapPin size={18} className="text-[#14533d] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#0f3d2e]">Location</div>
                <p className="text-xs text-[#526a5f] mt-0.5 leading-relaxed">{HOPE_ORG.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Phone size={18} className="text-[#14533d] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#0f3d2e]">Phone &amp; WhatsApp</div>
                <p className="text-xs text-[#526a5f] mt-0.5">{HOPE_ORG.phone}</p>
                <p className="text-[11px] text-[#6d8578]">{HOPE_ORG.officeHours}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Mail size={18} className="text-[#14533d] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#0f3d2e]">Email</div>
                <a
                  href={`mailto:${HOPE_ORG.email}`}
                  className="text-xs text-[#14533d] underline mt-0.5 inline-block"
                >
                  {HOPE_ORG.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Globe size={18} className="text-[#14533d] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#0f3d2e]">Website</div>
                <a
                  href={HOPE_ORG.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#14533d] underline mt-0.5 inline-block"
                >
                  {HOPE_ORG.website}
                </a>
              </div>
            </div>
          </div>

          {inquiries.length > 0 && (
            <div className="bottle-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0f3d2e]">Recent Inquiries</h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-xl bg-[#f6faf7] border border-[#dce8e1] p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-[#0f3d2e]">
                      <span className="font-mono">{inq.ticket_number}</span>
                      <span className="uppercase text-[10px] text-[#14533d]">{inq.status}</span>
                    </div>
                    <div className="font-semibold">{inq.subject}</div>
                    <div className="text-[#526a5f]">{inq.category}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
