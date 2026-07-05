import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, Profile } from '../lib/api';

export type User = {
  id: string;
  email: string;
};

export type Session = {
  access_token: string;
  user: User;
};

type AuthContextType = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (user) {
      try {
        const res = await api.auth.getMe();
        if (res) {
          setProfile(res.profile);
        }
      } catch (err) {
        console.error('Error refreshing profile:', err);
      }
    }
  };

  useEffect(() => {
    const loadSession = async () => {
      try {
        const res = await api.auth.getMe();
        if (res) {
          setUser(res.user);
          setProfile(res.profile);
          setSession({ access_token: api.getToken() || '', user: res.user });
        }
      } catch (err) {
        console.error('Error loading session:', err);
      } finally {
        setLoading(false);
      }
    };
    loadSession();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const res = await api.auth.login(email, password);
      setUser(res.user);
      setProfile(res.profile);
      setSession({ access_token: res.token, user: res.user });
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err.message || 'Login failed') };
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const res = await api.auth.register(email, password, fullName);
      setUser(res.user);
      setProfile(res.profile);
      setSession({ access_token: res.token, user: res.user });
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err.message || 'Registration failed') };
    }
  };

  const signOut = async () => {
    api.auth.logout();
    setUser(null);
    setProfile(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
