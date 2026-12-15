import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Permission, UserProfile, hasPermission } from '@genz-lms/shared';
import { apiRequest } from '../lib/api';
import { auth, db } from '../lib/firebase';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  can: (permission: Permission) => boolean;
  signInWithGoogle: (inviteToken?: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  register: (params: {
    email: string;
    password: string;
    displayName: string;
    inviteToken?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthAndProfile: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    getRedirectResult(auth).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Google sign-in redirect failed';
      setAuthError(message);
    });

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // Ensure backend profile exists / syncs email verification
        const inviteToken = sessionStorage.getItem('pendingInviteToken') || '';
        const bootstrapRes = await apiRequest<{ profile: UserProfile }>('/auth/bootstrap', {
          method: 'POST',
          body: {
            inviteToken: inviteToken || undefined,
            displayName: user.displayName || undefined,
          },
        });
        sessionStorage.removeItem('pendingInviteToken');
        setProfile(bootstrapRes.profile);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to load LMS account';
        setAuthError(message);
      }

      // Real-time Firestore listener so role/suspension updates reflect immediately
      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          }
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = useCallback(async (inviteToken?: string) => {
    setAuthError(null);
    if (inviteToken && inviteToken.trim()) {
      sessionStorage.setItem('pendingInviteToken', inviteToken.trim());
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw err;
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const register = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      inviteToken?: string;
    }) => {
      setAuthError(null);
      if (params.inviteToken) {
        sessionStorage.setItem('pendingInviteToken', params.inviteToken);
      }
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.displayName.trim() });
      await sendEmailVerification(cred.user);
      await cred.user.getIdToken(true);
      const res = await apiRequest<{ profile: UserProfile }>('/auth/bootstrap', {
        method: 'POST',
        body: {
          inviteToken: params.inviteToken || undefined,
          displayName: params.displayName.trim(),
        },
      });
      sessionStorage.removeItem('pendingInviteToken');
      setProfile(res.profile);
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Not signed in');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthAndProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const res = await apiRequest<{ profile: UserProfile }>('/auth/bootstrap', {
      method: 'POST',
      body: {},
    });
    setProfile(res.profile);
    setFirebaseUser(auth.currentUser);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const can = useCallback(
    (permission: Permission) => {
      if (!profile || profile.status !== 'active' || !profile.emailVerified) return false;
      return hasPermission(profile.role, permission);
    },
    [profile]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        can,
        signInWithGoogle,
        signIn,
        register,
        logout,
        resendVerificationEmail,
        refreshAuthAndProfile,
        requestPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
