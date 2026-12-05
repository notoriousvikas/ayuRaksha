import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, User, Mail, Droplets, Stethoscope, CheckCircle2, Clock } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/auth', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-500 tracking-wide uppercase">
          Loading AyuRaksha...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-trust-50 text-trust-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Welcome, {user.name}
                </h1>
                <p className="text-sm text-slate-500">
                  AyuRaksha Core Platform — Phase 0 Active
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide bg-trust-50 text-trust-700 border border-trust-200">
              <User className="w-3.5 h-3.5" />
              {user.role}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                <Mail className="w-3.5 h-3.5" />
                Email
              </div>
              <p className="mt-1 text-sm font-medium text-slate-800 break-all">{user.email}</p>
            </div>

            {user.role === 'doctor' ? (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                  <Stethoscope className="w-3.5 h-3.5" />
                  Specialization
                </div>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {user.specialization || 'General Medicine'}
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                  <Droplets className="w-3.5 h-3.5" />
                  Blood Group
                </div>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {user.bloodGroup || 'Not specified'}
                </p>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Account Status
              </div>
              <p className="mt-1 text-sm font-medium text-slate-800">
                Authenticated &amp; Active
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-trust-600" />
            Platform Rollout Status
          </h2>
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex items-center gap-2 text-emerald-700 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Phase 0: Core Platform, Authentication &amp; Landing Portal (Live)
            </li>
            <li className="pl-6 text-slate-500">
              Phase 1: Medical Records Vault, Prescriptions, Timeline &amp; Emergency QR (Upcoming)
            </li>
            <li className="pl-6 text-slate-500">
              Phase 2: Doctor Portal, Appointments, Consultations, Chat &amp; Admin (Upcoming)
            </li>
            <li className="pl-6 text-slate-500">
              Phase 3: AI Radiology Service (DenseNet-121) &amp; AI Health Assistant / Voice (Upcoming)
            </li>
            <li className="pl-6 text-slate-500">
              Phase 4: Jagruti Community Health Awareness &amp; Hotspot Alerts (Upcoming)
            </li>
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
