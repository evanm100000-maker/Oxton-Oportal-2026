import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import LoginScreen from './components/LoginScreen';
import Dashboard from './components/Dashboard';
import WarningBanner from './components/WarningBanner';
import UpdateBanner from './components/UpdateBanner';
import MaintenanceScreen from './components/MaintenanceScreen';
import SuspendedScreen from './components/SuspendedScreen';
import RehabilitationScreen from './components/RehabilitationScreen';
import NotificationOverlay from './components/NotificationOverlay';
import LoaBanner from './components/LoaBanner';
import BypassOverlay from './components/BypassOverlay';
import EmergencyAlertOverlay from './components/EmergencyAlertOverlay';
import LandingPage from './components/LandingPage';
import { useState } from 'react';
import UpdateNotifier from './components/UpdateNotifier';
import OutdatedVersionScreen from './components/OutdatedVersionScreen';
import { CURRENT_APP_VERSION, isVersionOutdated } from './utils/versionUtils';
import './utils/sirenAudio';
import { CallProvider } from './context/CallContext';
import VoiceCallOverlay from './components/VoiceCallOverlay';
import { MotionConfig } from 'framer-motion';

function MainApp() {
  const { currentUser, maintenanceConfig, siteVersion } = useApp();
  const [bypassMaint, setBypassMaint] = useState(false);
  const [portalType, setPortalType] = useState(() => {
    return sessionStorage.getItem('oxton_portalType') || null;
  }); // 'passenger' | 'staff' | null

  React.useEffect(() => {
    if (portalType) {
      sessionStorage.setItem('oxton_portalType', portalType);
    } else {
      sessionStorage.removeItem('oxton_portalType');
    }
  }, [portalType]);

  // Version Lockout: Block access if user's client is not on the newest required version set in Firebase
  if (isVersionOutdated(CURRENT_APP_VERSION, siteVersion)) {
    return (
      <OutdatedVersionScreen
        currentVersion={CURRENT_APP_VERSION}
        requiredVersion={siteVersion}
      />
    );
  }

  // If maintenance is active, and they aren't logged in as an admin, show Maintenance.
  if (maintenanceConfig?.isActive && !currentUser?.isAdmin) {
    if (currentUser && !currentUser.isAdmin) {
      return <MaintenanceScreen onBypass={() => {}} allowBypass={false} />;
    }
    if (!bypassMaint) {
      return <MaintenanceScreen onBypass={() => setBypassMaint(true)} allowBypass={true} />;
    }
    return (
      <>
        <WarningBanner />
        <UpdateBanner />
        <LoaBanner />
        <LoginScreen onBack={() => setBypassMaint(false)} />
        <NotificationOverlay />
      </>
    );
  }

  // Check suspension
  if (currentUser?.suspendedUntil && new Date(currentUser.suspendedUntil).getTime() > Date.now()) {
    return <SuspendedScreen />;
  }

  // Force password change if user logged in with temporary password
  if (currentUser?.mustChangePassword) {
    return (
      <>
        <WarningBanner />
        <UpdateBanner />
        <LoaBanner />
        <LoginScreen initialChangePasswordEmail={currentUser.email} />
        <NotificationOverlay />
      </>
    );
  }

  // Post-suspension rehabilitation meeting
  if (currentUser?.needsRehabilitation) {
    return <RehabilitationScreen />;
  }

  // Landing Page Selection
  if (!portalType && !currentUser) {
    return (
      <>
        <WarningBanner />
        <UpdateBanner />
        <LoaBanner />
        <LandingPage onSelectPortal={(type) => setPortalType(type)} />
        <NotificationOverlay />
        <BypassOverlay />
        <EmergencyAlertOverlay />
      </>
    );
  }


  // Staff Portal (Dashboard or Login)
  return (
    <>
      <WarningBanner />
      <UpdateBanner />
      <LoaBanner />
      {currentUser ? <Dashboard /> : <LoginScreen onBack={() => setPortalType(null)} />}
      <NotificationOverlay />
      <BypassOverlay />
      <EmergencyAlertOverlay />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <CallProvider>
          <MainApp />
          <VoiceCallOverlay />
          <UpdateNotifier />
        </CallProvider>
      </AppProvider>
    </MotionConfig>
  );
}
