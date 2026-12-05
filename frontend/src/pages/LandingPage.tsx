import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import HeroSection from '../components/landing/HeroSection';
import EcosystemSection from '../components/landing/EcosystemSection';
import WorkflowSection from '../components/landing/WorkflowSection';
import EmergencyExperienceSection from '../components/landing/EmergencyExperienceSection';
import FeatureCards from '../components/landing/FeatureCards';
import SecurityTrustSection from '../components/landing/SecurityTrustSection';
import ImpactStakeholdersSection from '../components/landing/ImpactStakeholdersSection';
import Footer from '../components/common/Footer';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      if (user?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (user?.role === 'driver') {
        navigate('/driver-portal', { replace: true });
      } else if (user?.role === 'provider' || user?.role === 'paramedic') {
        navigate('/provider-portal', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, isLoading, user, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-500 tracking-wide uppercase">
          Loading AyuRaksha...
        </p>
      </div>
    );
  }

  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <EcosystemSection />
        <WorkflowSection />
        <EmergencyExperienceSection />
        <FeatureCards />
        <SecurityTrustSection />
        <ImpactStakeholdersSection />
      </main>
      <Footer />
    </div>
  );
}
