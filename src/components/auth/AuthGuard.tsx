'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { UserRole } from '@/types';
import { useAuth } from '@/lib/auth/AuthContext';

export function AuthGuard({ allowedRoles, children }: { allowedRoles: UserRole[]; children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      const destination = user.role === 'CLIENT' ? '/client/dashboard' : user.role === 'WORKER' ? '/worker/dashboard' : '/admin/dashboard';
      router.replace(destination);
    }
  }, [allowedRoles, isLoading, pathname, router, user]);

  if (isLoading || !user || !allowedRoles.includes(user.role)) {
    return <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Verifying secure workspace access…</div>;
  }

  return <>{children}</>;
}
