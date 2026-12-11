import React from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, Navigate, RouterProvider } from 'react-router';
import './index.css';
import { AppShell, ProtectedRoute, PublicShell } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CampaignsPage, CauseDetailPage, CausesPage } from './pages/CausesPages';
import {
  CommunicationHubPage,
  ContactPage,
  MessagesPage,
  NotificationsPage,
} from './pages/CommunicationPages';
import { DashboardPage } from './pages/DashboardPage';
import { DonatePage } from './pages/DonatePage';
import {
  DonationConfirmationPage,
  DonationDetailPage,
  DonationsPage,
  ReceiptPage,
} from './pages/DonationsPages';
import { ImpactPage, UpdateDetailPage, UpdatesPage } from './pages/ImpactUpdatesPages';
import {
  ContactProfilePage,
  PersonalProfilePage,
  PreferencesPage,
  PrivacyPage,
  ProfileHubPage,
  TermsPage,
} from './pages/ProfilePages';

function NotFoundPage() {
  return (
    <div className="max-w-lg mx-auto py-16 px-4">
      <div className="bottle-card p-8 text-center space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-[#14533d]">404</p>
        <h1 className="text-2xl font-extrabold text-[#0f3d2e]">Page not found</h1>
        <p className="text-sm text-[#526a5f]">
          We couldn&apos;t find the donor portal page you requested.
        </p>
        <Link to="/dashboard" className="btn-bottle">
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <PublicShell />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/donate', element: <DonatePage /> },
          { path: '/donate/confirmation/:donationId', element: <DonationConfirmationPage /> },
          { path: '/donations', element: <DonationsPage /> },
          { path: '/donations/:donationId', element: <DonationDetailPage /> },
          { path: '/donations/:donationId/receipt', element: <ReceiptPage /> },
          { path: '/causes', element: <CausesPage /> },
          { path: '/causes/:causeId', element: <CauseDetailPage /> },
          { path: '/campaigns', element: <CampaignsPage /> },
          { path: '/projects', element: <Navigate to="/causes" replace /> },
          { path: '/impact', element: <ImpactPage /> },
          { path: '/updates', element: <UpdatesPage /> },
          { path: '/updates/:updateId', element: <UpdateDetailPage /> },
          { path: '/communication', element: <CommunicationHubPage /> },
          { path: '/communication/notifications', element: <NotificationsPage /> },
          { path: '/communication/messages', element: <MessagesPage /> },
          { path: '/communication/contact', element: <ContactPage /> },
          { path: '/profile', element: <ProfileHubPage /> },
          { path: '/profile/personal', element: <PersonalProfilePage /> },
          { path: '/profile/contact', element: <ContactProfilePage /> },
          { path: '/profile/preferences', element: <PreferencesPage /> },
          { path: '/privacy', element: <PrivacyPage /> },
          { path: '/terms', element: <TermsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>,
);
