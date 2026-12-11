export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001'
).replace(/\/$/, '');

const TOKEN_KEY = 'hope-donor-token';
const DONOR_KEY = 'hope-donor-profile';

export interface DonorPreferences {
  emailUpdates: boolean;
  whatsappUpdates: boolean;
  birthdayWishes: boolean;
  campaignAnnouncements: boolean;
  donationConfirmations: boolean;
  impactUpdates: boolean;
}

export interface Donor {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  date_of_birth: string | null;
  anniversary_date: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  pan_number: string | null;
  preferences: DonorPreferences;
  is_admin: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  donor: Donor;
}

export interface PaymentConfig {
  razorpay_enabled: boolean;
  gateway_mode: 'razorpay' | 'hopepay';
  upi_vpa: string;
  qr_image_url: string | null;
  organization_name: string;
  organization_email: string;
  organization_phone: string;
  organization_address: string;
  organization_website: string;
}

export interface Donation {
  id: string;
  donor_id: string;
  amount: string;
  currency: string;
  cause: string;
  note: string | null;
  is_anonymous: boolean;
  frequency: string;
  payment_method: string | null;
  occasion_type: string | null;
  honouree_name: string | null;
  occasion_date: string | null;
  dedication_message: string | null;
  status: 'pending' | 'failed' | 'succeeded';
  receipt_id: string | null;
  receipt_number: string | null;
  created_at: string;
}

export interface GatewayCheckout {
  donation_id: string;
  payment_id: string;
  order_id: string;
  amount: string;
  amount_paise: number;
  currency: string;
  upi_vpa: string;
  upi_intent_url: string;
  organization_name: string;
}

export interface PaymentConfirmResult {
  id: string;
  donation_id: string;
  amount: string;
  currency: string;
  status: string;
  payment_method: string | null;
  payer_reference: string | null;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  verified_at: string | null;
  receipt_id: string | null;
  receipt_number: string | null;
  email_status: string | null;
  whatsapp_status: string | null;
}

export interface MaterialDonation {
  id: string;
  donor_id: string;
  category: string;
  is_custom_item: boolean;
  item_name: string;
  description: string | null;
  quantity: number;
  unit: string;
  condition: string;
  estimated_value: string | null;
  pickup_method: 'pickup' | 'dropoff';
  address: string;
  preferred_date: string | null;
  scheduled_for: string | null;
  occasion_type: string | null;
  honouree_name: string | null;
  dedication_message: string | null;
  status: 'pending_approval' | 'approved' | 'rejected' | 'scheduled' | 'received';
  admin_note: string | null;
  email_status: string | null;
  whatsapp_status: string | null;
  created_at: string;
  updated_at: string;
}

export interface Receipt {
  id: string;
  receipt_number: string;
  kind: 'monetary' | 'material';
  donor_id: string;
  donation_id: string | null;
  material_donation_id: string | null;
  issued_at: string;
}

export interface Cause {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  impact_summary: string;
  location: string;
  goal_amount: string;
  raised_amount: string;
  image_url: string | null;
  is_community_proposed: boolean;
  status: string;
  created_by_donor_id: string | null;
  created_at: string;
}

export interface CauseDiscussion {
  id: string;
  cause_id: string | null;
  donor_id: string;
  sender_role: string;
  sender_name: string;
  topic: string;
  message: string;
  created_at: string;
}

export interface DonorExperience {
  id: string;
  donor_id: string;
  donor_name: string;
  cause_title: string;
  title: string;
  story: string;
  rating: number;
  is_anonymous: boolean;
  created_at: string;
}

export interface DonorNotification {
  id: string;
  donor_id: string;
  category: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationLog {
  id: string;
  channel: string;
  event_type: string;
  recipient: string;
  subject: string;
  status: string;
  detail: string;
  reference_id: string | null;
  created_at: string;
}

export interface ContactInquiry {
  id: string;
  ticket_number: string;
  donor_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  category: string;
  subject: string;
  message: string;
  status: string;
  ngo_reply: string | null;
  created_at: string;
}

export interface DashboardStats {
  donor_count: number;
  monetary_donation_count: number;
  verified_monetary_total: string;
  material_donation_count: number;
  pending_material_count: number;
  community_total_raised: string;
  causes_count: number;
  experiences_count: number;
  unread_notifications: number;
  is_birthday_today: boolean;
  days_until_birthday: number | null;
}

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

export function getStoredDonor(): Donor | null {
  const raw = sessionStorage.getItem(DONOR_KEY) || localStorage.getItem(DONOR_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Donor;
  } catch {
    return null;
  }
}

export function persistSession(token: string, donor: Donor, remember = false): void {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(DONOR_KEY, JSON.stringify(donor));
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(DONOR_KEY, JSON.stringify(donor));
  }
}

export function updateStoredDonor(donor: Donor): void {
  sessionStorage.setItem(DONOR_KEY, JSON.stringify(donor));
  if (localStorage.getItem(TOKEN_KEY)) {
    localStorage.setItem(DONOR_KEY, JSON.stringify(donor));
  }
}

export function clearSession(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(DONOR_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(DONOR_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = true, headers: extraHeaders, ...rest } = options;
  const headers = new Headers(extraHeaders);
  if (!headers.has('Content-Type') && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (contentType.includes('application/json')) {
      try {
        const body = await response.json();
        if (typeof body?.detail === 'string') message = body.detail;
        else if (Array.isArray(body?.detail) && body.detail[0]?.msg) message = body.detail[0].msg;
      } catch {
        // ignore JSON parse error
      }
    }
    throw new Error(message);
  }
  if (contentType.includes('text/html')) {
    return (await response.text()) as T;
  }
  return (await response.json()) as T;
}

export function formatInr(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const api = {
  getPaymentConfig: () => apiFetch<PaymentConfig>('/api/payments/config', { auth: false }),
  login: (email: string, password: string) =>
    apiFetch<TokenResponse>('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: Record<string, unknown>) =>
    apiFetch<TokenResponse>('/api/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    }),
  getMe: () => apiFetch<Donor>('/api/donors/me'),
  updateMe: (payload: Record<string, unknown>) =>
    apiFetch<Donor>('/api/donors/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  changePassword: (current_password: string, new_password: string) =>
    apiFetch<{ status: string }>('/api/donors/me/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),
  getDashboardStats: () => apiFetch<DashboardStats>('/api/dashboard/stats'),
  listDonations: () => apiFetch<Donation[]>('/api/donations'),
  createDonation: (payload: Record<string, unknown>) =>
    apiFetch<Donation>('/api/donations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createGatewayCheckout: (donationId: string) =>
    apiFetch<GatewayCheckout>(`/api/donations/${donationId}/gateway-checkout`, {
      method: 'POST',
    }),
  confirmGatewayPayment: (
    donationId: string,
    payload: { payment_method: 'upi' | 'card' | 'netbanking'; payer_reference?: string; utr_reference?: string },
  ) =>
    apiFetch<PaymentConfirmResult>(`/api/donations/${donationId}/gateway-confirm`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createRazorpayCheckout: (donationId: string, idempotencyKey: string) =>
    apiFetch<{ donation_id: string; payment_id: string; key_id: string; order_id: string; amount: number; currency: string }>(
      `/api/donations/${donationId}/checkout`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
      },
    ),
  verifyRazorpayPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    apiFetch<PaymentConfirmResult>('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listMaterialDonations: () => apiFetch<MaterialDonation[]>('/api/material-donations'),
  createMaterialDonation: (payload: Record<string, unknown>) =>
    apiFetch<MaterialDonation>('/api/material-donations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listReceipts: () => apiFetch<Receipt[]>('/api/receipts'),
  getReceiptHtml: (receiptId: string) => apiFetch<string>(`/api/receipts/${receiptId}/document`),
  resendReceiptEmail: (receiptId: string) =>
    apiFetch<{ email_status: string; whatsapp_status: string }>(
      `/api/receipts/${receiptId}/resend-email`,
      { method: 'POST' },
    ),
  listCauses: () => apiFetch<Cause[]>('/api/causes', { auth: false }),
  createCause: (payload: Record<string, unknown>) =>
    apiFetch<Cause>('/api/causes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listCauseDiscussions: (causeId?: string) =>
    apiFetch<CauseDiscussion[]>(
      causeId ? `/api/cause-discussions?cause_id=${encodeURIComponent(causeId)}` : '/api/cause-discussions',
    ),
  createCauseDiscussion: (payload: { cause_id?: string | null; topic: string; message: string }) =>
    apiFetch<CauseDiscussion>('/api/cause-discussions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listExperiences: () => apiFetch<DonorExperience[]>('/api/experiences', { auth: false }),
  createExperience: (payload: Record<string, unknown>) =>
    apiFetch<DonorExperience>('/api/experiences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listNotifications: () => apiFetch<DonorNotification[]>('/api/notifications'),
  markNotificationRead: (id: string) =>
    apiFetch<DonorNotification>(`/api/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () =>
    apiFetch<{ updated: number }>('/api/notifications/read-all', { method: 'POST' }),
  listNotificationLogs: () => apiFetch<NotificationLog[]>('/api/notification-logs'),
  listInquiries: () => apiFetch<ContactInquiry[]>('/api/inquiries'),
  createInquiry: (payload: Record<string, unknown>) =>
    apiFetch<ContactInquiry>('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
