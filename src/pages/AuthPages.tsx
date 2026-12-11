import { useState } from 'react';
import { CalendarHeart, Eye, EyeOff, MailCheck, PhoneCall, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { HOPE_ORG } from '../lib/catalog';

export function LoginPage() {
  const { token, login, showToast } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password, remember);
      showToast('Welcome back to Hope Foundation!');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-110px)] grid grid-cols-1 lg:grid-cols-2">
      <section className="bottle-gradient text-white p-8 sm:p-14 flex flex-col justify-center">
        <div className="max-w-lg space-y-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-xs font-semibold tracking-wide">
            <ShieldCheck size={14} /> Official Donor Portal
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-white">
            Every contribution builds lasting dignity in our communities.
          </h1>
          <p className="text-emerald-100/85 text-base leading-relaxed">
            Track your monetary &amp; material contributions, dedicate gifts on birthdays and loved ones&apos; milestones, propose community causes, and download official receipts anytime.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <div className="text-2xl font-extrabold text-white">84%</div>
              <div className="text-xs text-emerald-100/80 mt-1">Direct field programme allocation</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <div className="text-2xl font-extrabold text-white">Instant</div>
              <div className="text-xs text-emerald-100/80 mt-1">Receipts, Email &amp; WhatsApp updates</div>
            </div>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12 bg-[#f5f7f4]">
        <div className="bottle-card w-full max-w-md p-7 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
              Donor Sign In
            </p>
            <h2 className="text-2xl font-bold text-[#0f3d2e] mt-1">Welcome back</h2>
            <p className="text-sm text-[#526a5f] mt-1">
              Sign in with your registered Hope Foundation donor credentials.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                className="field-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#233d31] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="field-input pr-11"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526a5f] hover:text-[#0f3d2e] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#335043] cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded border-[#9fb9aa] accent-[#0f3d2e]"
                />
                Keep me signed in
              </label>
              <Link to="/forgot-password" className="font-semibold text-[#14533d] hover:underline">
                Forgot password?
              </Link>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-bottle w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign In to Portal'}
            </button>
          </form>

          <p className="text-sm text-center text-[#526a5f]">
            New to Hope Foundation?{' '}
            <Link to="/register" className="font-semibold text-[#0f3d2e] hover:underline">
              Create your donor account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

export function RegisterPage() {
  const { token, register, showToast } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    anniversary_date: '',
    city: '',
    address: '',
    password: '',
    confirm_password: '',
    agree: true,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.full_name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      setError('Password should include at least one uppercase letter and one number.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.date_of_birth) {
      setError('Please enter your birthday so we can celebrate and send birthday wishes.');
      return;
    }
    if (!form.agree) {
      setError('Please accept the donor terms to continue.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        date_of_birth: form.date_of_birth,
        anniversary_date: form.anniversary_date || null,
        city: form.city.trim() || null,
        address: form.address.trim() || null,
        password: form.password,
      });
      showToast('Account created! Welcome to Hope Foundation.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="bottle-card p-7 sm:p-10 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">
              Join Hope Foundation
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
              Create your donor profile
            </h1>
            <p className="text-sm text-[#526a5f] mt-1">
              Share your details &amp; birthday so we can send receipts, updates, and warm birthday wishes.
            </p>
          </div>
          <img
            src="/assets/logo.jpeg"
            alt="Hope Foundation"
            className="h-12 w-12 rounded-xl object-cover border border-[#d6e2db]"
          />
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#233d31] mb-1">Full Name *</label>
            <input
              className="field-input"
              placeholder="e.g. Aarav Deshmukh"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">Email Address *</label>
            <input
              type="email"
              className="field-input"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">
              Phone / WhatsApp Number *
            </label>
            <input
              type="tel"
              className="field-input"
              placeholder="+91 98XXXXXXXX"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">
              <span className="inline-flex items-center gap-1.5">
                <CalendarHeart size={13} className="text-[#14533d]" /> Date of Birth (Birthday) *
              </span>
            </label>
            <input
              type="date"
              className="field-input"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              required
            />
            <span className="text-[11px] text-[#526a5f]">
              We send birthday notifications &amp; wishes on your special day.
            </span>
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
            <label className="block text-xs font-semibold text-[#233d31] mb-1">City</label>
            <input
              className="field-input"
              placeholder="e.g. Gadhinglaj / Kolhapur"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">Address</label>
            <input
              className="field-input"
              placeholder="Street / Area"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">Password *</label>
            <input
              type="password"
              className="field-input"
              placeholder="6+ chars, 1 uppercase, 1 number"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#233d31] mb-1">
              Confirm Password *
            </label>
            <input
              type="password"
              className="field-input"
              placeholder="Re-enter password"
              value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="inline-flex items-start gap-2.5 text-xs text-[#3b5749] cursor-pointer">
              <input
                type="checkbox"
                checked={form.agree}
                onChange={(e) => setForm({ ...form, agree: e.target.checked })}
                className="mt-0.5 accent-[#0f3d2e]"
              />
              <span>
                I agree to receive official donation receipts, birthday wishes, and programme updates from {HOPE_ORG.name}.
              </span>
            </label>
          </div>

          {error && (
            <div className="sm:col-span-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="sm:col-span-2 flex flex-col sm:flex-row gap-3 items-center justify-between pt-2">
            <button type="submit" disabled={submitting} className="btn-bottle w-full sm:w-auto px-7">
              {submitting ? 'Creating Account...' : 'Create Donor Account'}
            </button>
            <p className="text-sm text-[#526a5f]">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#0f3d2e] hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bottle-card p-8 space-y-4">
        <div className="h-12 w-12 rounded-2xl bg-[#e5f1ea] text-[#0f3d2e] flex items-center justify-center">
          <MailCheck size={22} />
        </div>
        <h1 className="text-2xl font-bold text-[#0f3d2e]">Need help accessing your account?</h1>
        <p className="text-sm text-[#526a5f] leading-relaxed">
          For donor security, password resets are verified by our donor care desk. Contact us with your registered email or phone number:
        </p>
        <div className="rounded-xl bg-[#f5f7f4] border border-[#d6e2db] p-4 space-y-2 text-sm text-[#14281f]">
          <div className="flex items-center gap-2">
            <PhoneCall size={15} className="text-[#14533d]" /> {HOPE_ORG.phone}
          </div>
          <div className="flex items-center gap-2">
            <MailCheck size={15} className="text-[#14533d]" /> {HOPE_ORG.email}
          </div>
        </div>
        <Link to="/login" className="btn-bottle w-full">
          Return to Sign In
        </Link>
      </div>
    </div>
  );
}
