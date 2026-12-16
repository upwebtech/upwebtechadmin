'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';
import { store } from '@/lib/db/store';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isReady: boolean;
  loginAs: (role: UserRole, userEmail?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const SESSION_KEY = 'up_web_tech_role';
const VALID_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'WORKER', 'CLIENT'];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Restore an explicitly selected demo persona only. Never silently sign in as admin.
    const savedRole = sessionStorage.getItem(SESSION_KEY) as UserRole | null;
    if (savedRole && VALID_ROLES.includes(savedRole)) {
      const savedUser = store.users.find((candidate) => candidate.role === savedRole && candidate.status === 'ACTIVE');
      // Restore the browser session during hydration.\n      // eslint-disable-next-line react-hooks/set-state-in-effect\n      if (savedUser) setUser(savedUser);
      else sessionStorage.removeItem(SESSION_KEY);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect\n    setIsReady(true);
  }, []);

  const loginAs = (targetRole: UserRole, userEmail?: string) => {
    const matchedUser = store.users.find((candidate) =>
      candidate.status === 'ACTIVE' &&
      (userEmail ? candidate.email.toLowerCase() === userEmail.toLowerCase() : candidate.role === targetRole)
    );

    // Demo access must map to a seeded account; never manufacture an identity.
    if (!matchedUser || matchedUser.role !== targetRole) return;
    sessionStorage.setItem(SESSION_KEY, targetRole);
    setUser(matchedUser);
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role || 'CLIENT',
      isAuthenticated: !!user,
      isReady,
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
