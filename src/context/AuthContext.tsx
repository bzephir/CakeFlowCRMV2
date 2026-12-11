import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { requireSupabase, supabase } from '../lib/supabase';

interface AuthContextValue {
  user: User | null;
  isStaff: boolean;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    const applySession = async (session: Session | null) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setIsStaff(false);
      if (!session?.user) {
        setLoading(false);
        return;
      }

      const { data, error: staffError } = await client.rpc('is_staff');
      if (!active) return;
      if (staffError) {
        setError(staffError.message);
        setLoading(false);
        return;
      }
      setIsStaff(data === true);
      setLoading(false);
    };

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      return applySession(data.session);
    }).catch((sessionError: unknown) => {
      if (active) {
        setError(sessionError instanceof Error ? sessionError.message : 'Unable to load session.');
        setLoading(false);
      }
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      setLoading(true);
      void applySession(session);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isStaff,
    loading,
    error,
    signIn: async (email, password) => {
      setError(null);
      const { error: signInError } = await requireSupabase().auth.signInWithPassword({ email, password });
      if (signInError) {
        setError(signInError.message);
        throw signInError;
      }
    },
    signOut: async () => {
      setError(null);
      const { error: signOutError } = await requireSupabase().auth.signOut();
      if (signOutError) {
        setError(signOutError.message);
        throw signOutError;
      }
    },
  }), [user, isStaff, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
