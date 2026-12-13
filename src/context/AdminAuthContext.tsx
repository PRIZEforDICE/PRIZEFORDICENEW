import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cmsStore } from '../services/cmsStore';

export type AdminRole = 'Admin' | 'Super Admin';

export interface VerifiedAdminProfile {
  id: string;
  email: string;
  role: AdminRole;
  displayName: string;
  avatarUrl: string | null;
}

export type AdminAuthStatus =
  | 'loading'
  | 'not_configured'
  | 'unauthenticated'
  | 'unauthorized_role'
  | 'authenticated';

interface AdminAuthContextValue {
  status: AdminAuthStatus;
  adminUser: VerifiedAdminProfile | null;
  accessToken: string | null;
  deniedRole: string | null;
  deniedReason: string | null;
  deniedUserId: string | null;
  deniedDetail: string | null;
  errorMessage: string | null;
  serverConfigured: boolean | null;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

let supabaseClientModulePromise: Promise<typeof import('../lib/supabaseClient')> | null = null;
function loadSupabaseClientModule() {
  if (!supabaseClientModulePromise) {
    supabaseClientModulePromise = import('../lib/supabaseClient');
  }
  return supabaseClientModulePromise;
}

function shouldEagerlyInitAdminAuth(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname || '/';
  if (path === '/admin' || path.startsWith('/admin/')) {
    return true;
  }
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
        const val = window.localStorage.getItem(k);
        if (val && val.length > 10) return true;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AdminAuthStatus>(() =>
    shouldEagerlyInitAdminAuth() ? 'loading' : 'unauthenticated'
  );
  const [adminUser, setAdminUser] = useState<VerifiedAdminProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [deniedRole, setDeniedRole] = useState<string | null>(null);
  const [deniedReason, setDeniedReason] = useState<string | null>(null);
  const [deniedUserId, setDeniedUserId] = useState<string | null>(null);
  const [deniedDetail, setDeniedDetail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const authSubscriptionRef = useRef<{ unsubscribe: () => void } | null>(null);
  const mountedRef = useRef(true);

  const verifySeqRef = useRef(0);

  const verifyWithServer = useCallback(
    async (
      token: string | null
    ): Promise<{ ok: boolean; status: AdminAuthStatus; error?: string }> => {
      const seq = ++verifySeqRef.current;
      const { isSupabaseClientConfigured, setRuntimeSupabaseConfig } =
        await loadSupabaseClientModule();
      try {
        const configRes = await fetch('/api/admin/config-status', { cache: 'no-store' });
        const configData = (await configRes.json()) as {
          configured: boolean;
          hasClientConfig: boolean;
          hasServerConfig: boolean;
          clientConfig?: { supabaseUrl?: string; supabaseAnonKey?: string } | null;
        };
        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }
        if (configData.clientConfig) {
          setRuntimeSupabaseConfig(configData.clientConfig);
        }
        setServerConfigured(configData.configured);

        if (!isSupabaseClientConfigured() || !configData.hasServerConfig) {
          cmsStore.setAuthToken(null);
          setAdminUser(null);
          setAccessToken(null);
          setDeniedRole(null);
          setDeniedReason(null);
          setDeniedUserId(null);
          setDeniedDetail(null);
          setStatus('not_configured');
          return {
            ok: false,
            status: 'not_configured',
            error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase Auth ในระบบ',
          };
        }
      } catch {
        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }
        if (!isSupabaseClientConfigured()) {
          cmsStore.setAuthToken(null);
          setStatus('not_configured');
          return {
            ok: false,
            status: 'not_configured',
            error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase Auth ในระบบ',
          };
        }
      }

      if (!token) {
        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }
        cmsStore.setAuthToken(null);
        setAdminUser(null);
        setAccessToken(null);
        setDeniedRole(null);
        setDeniedReason(null);
        setDeniedUserId(null);
        setDeniedDetail(null);
        setErrorMessage(null);
        setStatus('unauthenticated');
        return { ok: false, status: 'unauthenticated' };
      }

      try {
        const response = await fetch('/api/admin/session', {
          method: 'GET',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }

        let okData: { authorized?: boolean; user?: VerifiedAdminProfile } | null = null;
        if (response.ok) {
          okData = (await response.json()) as {
            authorized?: boolean;
            user?: VerifiedAdminProfile;
          };
          if (seq !== verifySeqRef.current) {
            return { ok: false, status: 'loading' };
          }
          if (
            okData.authorized &&
            okData.user &&
            (okData.user.role === 'Admin' || okData.user.role === 'Super Admin')
          ) {
            cmsStore.setAuthToken(token);
            setAdminUser(okData.user);
            setAccessToken(token);
            setDeniedRole(null);
            setDeniedReason(null);
            setDeniedUserId(null);
            setDeniedDetail(null);
            setErrorMessage(null);
            setStatus('authenticated');
            return { ok: true, status: 'authenticated' };
          }
        }

        const errPayload = (
          response.ok ? (okData ?? {}) : await response.json().catch(() => ({}))
        ) as {
          error?: string;
          reason?: string;
          diagnosticDetail?: string | null;
          userId?: string;
          role?: string;
          message?: string;
        };

        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }

        if (response.status === 403) {
          cmsStore.setAuthToken(null);
          setAdminUser(null);
          setAccessToken(null);
          setDeniedRole(errPayload.role || 'Member');
          setDeniedReason(errPayload.reason || null);
          setDeniedUserId(errPayload.userId || null);
          setDeniedDetail(errPayload.diagnosticDetail || null);
          const msg =
            errPayload.message ||
            'บัญชีของคุณไม่มีสิทธิ์เข้าถึงหน้า /admin (สงวนสิทธิ์เฉพาะ Admin และ Super Admin)';
          setErrorMessage(msg);
          setStatus('unauthorized_role');
          return { ok: false, status: 'unauthorized_role' };
        }

        if (response.status === 503) {
          cmsStore.setAuthToken(null);
          setAdminUser(null);
          setAccessToken(null);
          setDeniedReason(null);
          setDeniedUserId(null);
          setStatus('not_configured');
          return {
            ok: false,
            status: 'not_configured',
            error: errPayload.message || 'ระบบยืนยันตัวตน Supabase ยังไม่พร้อมใช้งาน',
          };
        }

        cmsStore.setAuthToken(null);
        setAdminUser(null);
        setAccessToken(null);
        setDeniedRole(null);
        setDeniedReason(null);
        setDeniedUserId(null);
        setDeniedDetail(null);
        const msg = errPayload.message || 'เซสชันไม่ถูกต้องหรือหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง';
        setErrorMessage(msg);
        setStatus('unauthenticated');
        return { ok: false, status: 'unauthenticated', error: msg };
      } catch {
        if (seq !== verifySeqRef.current) {
          return { ok: false, status: 'loading' };
        }
        cmsStore.setAuthToken(null);
        setAdminUser(null);
        setAccessToken(null);
        const msg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตรวจสอบสิทธิ์ได้';
        setErrorMessage(msg);
        setStatus('unauthenticated');
        return { ok: false, status: 'unauthenticated', error: msg };
      }
    },
    []
  );

  const ensureAuthListenerBound = useCallback(async () => {
    const { ensureSupabaseClient } = await loadSupabaseClientModule();
    const supabase = await ensureSupabaseClient();
    if (!supabase || authSubscriptionRef.current || !mountedRef.current) return supabase;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mountedRef.current) return;
      if (event === 'INITIAL_SESSION' && !session) return;
      void verifyWithServer(session?.access_token ?? null);
    });
    authSubscriptionRef.current = subscription;
    return supabase;
  }, [verifyWithServer]);

  const refreshSession = useCallback(async () => {
    try {
      const supabase = await ensureAuthListenerBound();
      if (!supabase) {
        await verifyWithServer(null);
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      await verifyWithServer(session?.access_token ?? null);
    } catch {
      await verifyWithServer(null);
    }
  }, [ensureAuthListenerBound, verifyWithServer]);

  useEffect(() => {
    mountedRef.current = true;
    if (shouldEagerlyInitAdminAuth()) {
      void refreshSession();
    }

    return () => {
      mountedRef.current = false;
      authSubscriptionRef.current?.unsubscribe();
      authSubscriptionRef.current = null;
    };
  }, [refreshSession]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = await ensureAuthListenerBound();
        if (!supabase) {
          const msg = 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase Auth ในระบบ';
          setErrorMessage(msg);
          return { ok: false, error: msg };
        }

        setErrorMessage(null);
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error || !data.session) {
          const rawMsg = error?.message || '';
          const msg =
            rawMsg === 'Invalid login credentials'
              ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
              : /email not confirmed/i.test(rawMsg)
                ? 'อีเมลนี้ยังไม่ได้ยืนยันตัวตนใน Supabase Auth (Email not confirmed)'
                : /too many requests|rate limit/i.test(rawMsg)
                  ? 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
                  : /failed to fetch|network/i.test(rawMsg)
                    ? 'ไม่สามารถเชื่อมต่อ Supabase Auth ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
                    : rawMsg || 'ไม่สามารถเข้าสู่ระบบได้';
          setErrorMessage(msg);
          return { ok: false, error: msg };
        }

        const verified = await verifyWithServer(data.session.access_token);
        if (!verified.ok) {
          return { ok: false, error: verified.error };
        }
        return { ok: true };
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        const msg = raw
          ? `เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ: ${raw}`
          : 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อระบบยืนยันตัวตน กรุณาลองใหม่อีกครั้ง';
        setErrorMessage(msg);
        return { ok: false, error: msg };
      }
    },
    [ensureAuthListenerBound, verifyWithServer]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = await ensureAuthListenerBound();
        if (!supabase) {
          return {
            ok: false,
            error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase Auth ในระบบ',
          };
        }

        const redirectTo = `${window.location.origin}/admin/login`;
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo,
        });

        if (error) {
          return { ok: false, error: error.message };
        }

        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.message
              ? err.message
              : 'ไม่สามารถส่งอีเมลรีเซ็ตรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง',
        };
      }
    },
    [ensureAuthListenerBound]
  );

  const signOut = useCallback(async () => {
    cmsStore.setAuthToken(null);
    const { getSupabaseClient, isSupabaseClientConfigured } = await loadSupabaseClientModule();
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAdminUser(null);
    setAccessToken(null);
    setDeniedRole(null);
    setDeniedReason(null);
    setDeniedUserId(null);
    setDeniedDetail(null);
    setErrorMessage(null);
    setStatus(isSupabaseClientConfigured() ? 'unauthenticated' : 'not_configured');
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      status,
      adminUser,
      accessToken,
      deniedRole,
      deniedReason,
      deniedUserId,
      deniedDetail,
      errorMessage,
      serverConfigured,
      signIn,
      sendPasswordReset,
      signOut,
      refreshSession,
    }),
    [
      status,
      adminUser,
      accessToken,
      deniedRole,
      deniedReason,
      deniedUserId,
      deniedDetail,
      errorMessage,
      serverConfigured,
      signIn,
      sendPasswordReset,
      signOut,
      refreshSession,
    ]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
