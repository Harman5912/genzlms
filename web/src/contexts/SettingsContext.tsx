import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { SystemSettings } from '@genz-lms/shared';
import { db } from '../lib/firebase';

const DEFAULT_SETTINGS: SystemSettings = {
  id: 'global',
  branding: {
    schoolName: 'Gen Z School',
    tagline: 'Centralized Learning & Knowledge Ecosystem',
    primaryColor: '#3B49DF',
    accentColor: '#059669',
  },
  uploadRestrictions: {
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    allowLearnerUploads: false,
    allowedMimePrefixes: ['video/', 'image/', 'application/', 'audio/', 'text/'],
  },
  requireEmailVerification: true,
  requireAdminApproval: true,
  updatedAt: new Date().toISOString(),
};

interface SettingsContextValue {
  settings: SystemSettings;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  loading: false,
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ref = doc(db, 'settings', 'global');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SystemSettings;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...data,
            branding: { ...DEFAULT_SETTINGS.branding, ...(data.branding || {}) },
            uploadRestrictions: {
              ...DEFAULT_SETTINGS.uploadRestrictions,
              ...(data.uploadRestrictions || {}),
            },
          });
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--brand-primary', settings.branding.primaryColor || '#3B49DF');
    document.documentElement.style.setProperty('--brand-accent', settings.branding.accentColor || '#059669');
    document.title = `${settings.branding.schoolName} — Learning Platform`;
  }, [settings.branding]);

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
