'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, UserRole } from '@/types';
import { isSupabaseConfigured, supabase } from '@/lib/db/supabase';

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  loginWithPassword: (email: string, password: string) => Promise<User>;
  loginAs: (role: UserRole, userEmail?: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function getProfile(authUserId: string): Promise<User> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('users')
    .select('id,email,full_name,phone,avatar_url,role,status,created_at,updated_at,last_login_at')
    .eq('id', authUserId)
    .single();

  if (error || !data) throw new Error('Your account profile was not found. Please contact the administrator.');
  if (data.status !== 'ACTIVE') throw new Error('Your account is inactive or suspended. Please contact the administrator.');

  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    phone: data.phone || undefined,
    avatarUrl: data.avatar_url || undefined,
    role: data.role as UserRole,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    lastLoginAt: data.last_login_at || undefined,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(false);
      setAuthError('Authentication is not configured. Add the Supabase project URL and anon key.');
      return;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) setAuthError(error.message);
      if (data.session?.user) {
        try {
          const profile = await getProfile(data.session.user.id);
          if (active) setUser(profile);
        } catch (err) {
          if (active) setAuthError(err instanceof Error ? err.message : 'Unable to load account.');
        }
      }
      if (active) setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        setUser(null);
        setIsLoading(false);
        return;
      }
      // Run profile I/O outside the Supabase auth event callback to avoid auth-lock deadlocks.
      window.setTimeout(() => {
        void (async () => {
          try {
            const profile = await getProfile(session.user.id);
            if (active) {
              setUser(profile);
              setAuthError(null);
            }
          } catch (err) {
            if (active) {
              setUser(null);
              setAuthError(err instanceof Error ? err.message : 'Unable to load account.');
            }
          } finally {
            if (active) setIsLoading(false);
          }
        })();
      }, 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loginWithPassword = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) throw new Error('Authentication is not configured. Add the Supabase environment variables.');
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Login failed. Please try again.');
    try {
      const profile = await getProfile(data.user.id);
      setUser(profile);
      return profile;
    } catch (err) {
      await supabase.auth.signOut();
      throw err;
    }
  };

  const logout = async () => {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
    }
    setUser(null);
  };

  // Kept temporarily for backwards compatibility with old portal links.
  // It deliberately grants no access: roles can only come from the database profile.
  const loginAs = (_role: UserRole, _userEmail?: string) => {
    setAuthError('Demo role switching is disabled. Sign in with your assigned account.');
  };

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role || null,
      isAuthenticated: !!user,
      isLoading,
      authError,
      loginWithPassword,
      loginAs,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
