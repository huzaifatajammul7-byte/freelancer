import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiFetch } from '../lib/api';
import type { User, FreelancerProfile, ClientProfile, OnboardingState } from '../types';

const SESSION_TOKEN_KEY = 'fh_session_token';

function readStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(value: string | null): void {
  try {
    if (value) {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, value);
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability in private/restricted browser contexts
  }
}

interface SessionPayload {
  user: User;
  freelancerProfile?: FreelancerProfile | null;
  clientProfile?: ClientProfile | null;
  onboarding?: OnboardingState | null;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  initializing: boolean;
  freelancerProfile: FreelancerProfile | null;
  clientProfile: ClientProfile | null;
  onboarding: OnboardingState | null;
  setSession: (token: string, user: User) => Promise<SessionPayload | null>;
  refreshMe: (overrideToken?: string) => Promise<SessionPayload | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(readStoredToken()));
  const [freelancerProfile, setFreelancerProfile] = useState<FreelancerProfile | null>(null);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);

  const refreshMe = useCallback(
    async (overrideToken?: string): Promise<SessionPayload | null> => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) return null;
      const data = await apiFetch<SessionPayload>('/api/auth/me', { token: activeToken });
      setUser(data.user);
      setFreelancerProfile(data.freelancerProfile ?? null);
      setClientProfile(data.clientProfile ?? null);
      setOnboarding(data.onboarding ?? null);
      return data;
    },
    [token]
  );

  useEffect(() => {
    const existingToken = readStoredToken();
    if (!existingToken) {
      setInitializing(false);
      return;
    }
    refreshMe(existingToken)
      .catch(() => {
        writeStoredToken(null);
        setToken(null);
        setUser(null);
        setFreelancerProfile(null);
        setClientProfile(null);
        setOnboarding(null);
      })
      .finally(() => {
        setInitializing(false);
      });
  }, []);

  const setSession = useCallback(
    async (newToken: string, newUser: User): Promise<SessionPayload | null> => {
      writeStoredToken(newToken);
      setToken(newToken);
      setUser(newUser);
      try {
        const data = await refreshMe(newToken);
        return data ?? { user: newUser, onboarding: null };
      } catch {
        // Keep user from auth response if profile fetch is not applicable (e.g. admin)
        return { user: newUser, onboarding: null };
      }
    },
    [refreshMe]
  );

  const logout = useCallback(() => {
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    setFreelancerProfile(null);
    setClientProfile(null);
    setOnboarding(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        freelancerProfile,
        clientProfile,
        onboarding,
        setSession,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
