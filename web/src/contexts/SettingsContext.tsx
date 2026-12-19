import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  DEFAULT_SITE_CONTENT,
  SiteContentSettings,
  SystemSettings,
  mergeSiteContent,
} from '@genz-lms/shared';
import { apiRequest } from '../lib/api';
import { auth, db } from '../lib/firebase';

const DEFAULT_SETTINGS: SystemSettings = {
  id: 'global',
  branding: {
    schoolName: 'GenZSchool',
    tagline: 'Learn Beyond Degrees.',
    primaryColor: '#1CB5FF',
    accentColor: '#7B42F6',
    secondaryColor: '#D938E8',
    backgroundAnimation: 'dot-matrix',
    backgroundSpeed: 'normal',
    glowIntensity: 'maximum',
  },
  uploadRestrictions: {
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    allowLearnerUploads: false,
    allowedMimePrefixes: ['video/', 'image/', 'application/', 'audio/', 'text/'],
  },
  siteContent: DEFAULT_SITE_CONTENT,
  requireEmailVerification: true,
  requireAdminApproval: true,
  updatedAt: new Date().toISOString(),
};

function normalizeBranding(raw?: Partial<SystemSettings['branding']>): SystemSettings['branding'] {
  const merged = { ...DEFAULT_SETTINGS.branding, ...(raw || {}) };
  // Upgrade legacy boilerplate defaults to GenZSchool palette unless customized
  if (merged.primaryColor === '#3B49DF' && merged.accentColor === '#059669') {
    merged.primaryColor = DEFAULT_SETTINGS.branding.primaryColor;
    merged.accentColor = DEFAULT_SETTINGS.branding.accentColor;
    merged.secondaryColor = merged.secondaryColor || DEFAULT_SETTINGS.branding.secondaryColor;
  }
  if (merged.schoolName === 'Gen Z School') {
    merged.schoolName = 'GenZSchool';
  }
  if (merged.tagline === 'Centralized Learning & Knowledge Ecosystem') {
    merged.tagline = 'Learn Beyond Degrees.';
  }
  return merged;
}

interface SettingsContextValue {
  settings: SystemSettings;
  siteContent: SiteContentSettings;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  siteContent: DEFAULT_SITE_CONTENT,
  loading: false,
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubSettings: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSettings) {
        unsubSettings();
        unsubSettings = null;
      }

      if (!user) {
        apiRequest<{
          branding?: Partial<SystemSettings['branding']> | null;
          siteContent?: Partial<SiteContentSettings> | null;
        }>('/public/site-config')
          .then((res) => {
            if (cancelled) return;
            setSettings({
              ...DEFAULT_SETTINGS,
              branding: normalizeBranding(res.branding || undefined),
              siteContent: mergeSiteContent(res.siteContent),
            });
          })
          .catch(() => {
            if (!cancelled) {
              setSettings(DEFAULT_SETTINGS);
            }
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
        return;
      }

      const ref = doc(db, 'settings', 'global');
      unsubSettings = onSnapshot(
        ref,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as SystemSettings;
            setSettings({
              ...DEFAULT_SETTINGS,
              ...data,
              branding: normalizeBranding(data.branding),
              siteContent: mergeSiteContent(data.siteContent),
              uploadRestrictions: {
                ...DEFAULT_SETTINGS.uploadRestrictions,
                ...(data.uploadRestrictions || {}),
              },
            });
          } else {
            setSettings(DEFAULT_SETTINGS);
          }
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );
    });

    return () => {
      cancelled = true;
      unsubAuth();
      if (unsubSettings) unsubSettings();
    };
  }, []);

  useEffect(() => {
    const primary = settings.branding.primaryColor || '#1CB5FF';
    const secondary = settings.branding.accentColor || '#7B42F6';
    const accent = settings.branding.secondaryColor || '#D938E8';

    document.documentElement.style.setProperty('--brand-primary', primary);
    document.documentElement.style.setProperty('--brand-accent', secondary);
    document.documentElement.style.setProperty('--gz-primary', primary);
    document.documentElement.style.setProperty('--gz-secondary', secondary);
    document.documentElement.style.setProperty('--gz-accent', accent);
    document.title = `${settings.branding.schoolName || 'GenZSchool'} — ${settings.branding.tagline || 'Learn Beyond Degrees.'}`;
  }, [settings.branding]);

  const siteContent = settings.siteContent
    ? mergeSiteContent(settings.siteContent)
    : DEFAULT_SITE_CONTENT;

  return (
    <SettingsContext.Provider value={{ settings, siteContent, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
