import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { resolveAppAssetUrl } from '../../utils/assetUrl';

interface AdminLoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
}

export function AdminLoginPage({
  isDark,
  onToggleTheme,
  onNavigateHome,
  onNavigateDashboard,
}: AdminLoginPageProps) {
  const {
    status,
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
  } = useAdminAuth();

  useEffect(() => {
    if (serverConfigured === null) {
      void refreshSession();
    }
  }, [serverConfigured, refreshSession]);

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const onNavigateDashboardRef = useRef(onNavigateDashboard);
  onNavigateDashboardRef.current = onNavigateDashboard;
  const hasNavigatedRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      hasNavigatedRef.current = false;
      return;
    }
    if (!hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      onNavigateDashboardRef.current();
    }
  }, [status]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSent(false);

    if (!email.trim()) {
      setLocalError('กรุณากรอกอีเมลผู้ดูแลระบบ');
      return;
    }

    if (mode === 'login' && !password) {
      setLocalError('กรุณากรอกรหัสผ่าน');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (!res.ok && res.error) {
          setLocalError(res.error);
        }
      } else {
        const res = await sendPasswordReset(email);
        if (res.ok) {
          setResetSent(true);
        } else {
          setLocalError(res.error || 'ไม่สามารถส่งอีเมลรีเซ็ตรหัสผ่านได้');
        }
      }
    } catch (err) {
      setLocalError(
        err instanceof Error && err.message
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างดำเนินการ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || (status === 'unauthenticated' ? errorMessage : null);

  return (
    <div className="min-h-screen bg-[#F6F5FA] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8] flex flex-col">
      {/* Top Bar */}
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between max-w-6xl w-full mx-auto border-b border-transparent">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#777584] dark:text-[#A19DB2] hover:text-[#6D4AFF] dark:hover:text-[#B9A7FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับสู่หน้าหลัก PRIZE FOR DICE</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
          className="w-9 h-9 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#14121C] inline-flex items-center justify-center text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-[#F4F3F8] transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] shadow-[0_20px_48px_-20px_rgba(20,18,28,0.08)] dark:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.45)] p-6 sm:p-8 space-y-6">
            {/* Identity Header */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 pb-3 border-b border-[#EFEBF7] dark:border-[#242033]">
                <img
                  src={resolveAppAssetUrl('/assets/aistudio/DevPurple_42de2637.png')}
                  alt="DevMODE"
                  className="w-9 h-9 rounded-xl object-cover shrink-0"
                />
                <div>
                  <span className="block text-sm font-semibold tracking-tight leading-none">
                    DevMODE
                  </span>
                  <span className="block text-[11px] text-[#777584] dark:text-[#A19DB2] mt-1">
                    PRIZE FOR DICE Studio
                  </span>
                </div>
              </div>
              <h1 className="text-2xl font-bold tracking-tight [text-wrap:balance]">
                {mode === 'login' ? 'DevMODE Sign In' : 'กู้คืนรหัสผ่านผู้ดูแล'}
              </h1>
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                {mode === 'login'
                  ? 'ยืนยันตัวตนผ่าน Supabase Auth สำหรับผู้ดูแลระบบระดับ Admin และ Super Admin เท่านั้น'
                  : 'กรอกอีเมลที่ลงทะเบียนไว้เพื่อรับลิงก์สำหรับตั้งรหัสผ่านใหม่'}
              </p>
            </div>

            {/* Insufficient Role Notice (403) */}
            {status === 'unauthorized_role' && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-red-700 dark:text-red-300">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1.5">
                    <p className="font-semibold">
                      {deniedReason === 'PROFILE_QUERY_ERROR' ||
                      deniedReason === 'PROFILES_TABLE_MISSING' ||
                      deniedReason === 'WRONG_SERVICE_KEY_TYPE'
                        ? 'ไม่สามารถอ่านสิทธิ์จากตาราง profiles ได้'
                        : `ไม่มีสิทธิ์เข้าถึงหน้า /admin (ระดับสิทธิ์ปัจจุบัน: ${deniedRole || 'Member'})`}
                    </p>
                    <p className="text-red-600/90 dark:text-red-300/90 leading-relaxed">
                      ระบบอนุญาตเฉพาะบัญชีที่มีสถานะ{' '}
                      <span className="font-mono font-medium">Admin</span> หรือ{' '}
                      <span className="font-mono font-medium">Super Admin</span> ในตาราง{' '}
                      <span className="font-mono">profiles</span> เท่านั้น
                    </p>
                    {deniedReason && deniedReason !== 'INSUFFICIENT_ROLE' && (
                      <div className="rounded-lg bg-white/80 dark:bg-[#1E1A2D] border border-red-200/80 dark:border-red-900/50 p-2.5 space-y-1.5 text-[11px] text-[#22212A] dark:text-[#F4F3F8]">
                        <p className="font-semibold text-red-700 dark:text-red-300">
                          {deniedReason === 'WRONG_SERVICE_KEY_TYPE'
                            ? 'ค่า SUPABASE_SERVICE_ROLE_KEY ใน Secrets ยังไม่ใช่ Secret/Service Role Key'
                            : deniedReason === 'PROFILES_TABLE_MISSING'
                              ? 'ยังไม่พบตาราง public.profiles ในฐานข้อมูล Supabase'
                              : deniedReason === 'PROFILE_QUERY_ERROR'
                                ? 'ตาราง profiles ยังไม่ได้เปิดสิทธิ์ SELECT ให้ service_role ใน Supabase'
                                : 'ไม่พบข้อมูลสิทธิ์ของบัญชีนี้ในตาราง profiles (หรือติด RLS)'}
                        </p>
                        {deniedDetail && (
                          <p className="font-mono text-[10px] text-red-600 dark:text-red-300 break-all">
                            {deniedDetail}
                          </p>
                        )}
                        {deniedReason === 'PROFILE_QUERY_ERROR' && (
                          <div className="space-y-1 pt-0.5">
                            <p className="text-[#777584] dark:text-[#A19DB2]">
                              คัดลอกคำสั่งนี้ไปวางใน Supabase → SQL Editor แล้วกด Run:
                            </p>
                            <code className="block font-mono text-[10px] select-all bg-red-100/70 dark:bg-black/40 p-2 rounded break-all">
                              GRANT USAGE ON SCHEMA public TO service_role; GRANT SELECT ON TABLE public.profiles TO service_role;
                            </code>
                          </div>
                        )}
                        {deniedUserId && (
                          <p>
                            User UID ของคุณคือ:{' '}
                            <code className="font-mono select-all bg-red-100/70 dark:bg-black/40 px-1 py-0.5 rounded">
                              {deniedUserId}
                            </code>
                          </p>
                        )}
                        {deniedReason !== 'PROFILE_QUERY_ERROR' && (
                          <p className="text-[#777584] dark:text-[#A19DB2]">
                            {deniedReason === 'WRONG_SERVICE_KEY_TYPE'
                              ? 'กรุณาใส่คีย์ที่ขึ้นต้นด้วย sb_secret_... ใน Secret ชื่อ SUPABASE_SERVICE_ROLE_KEY'
                              : 'ตรวจสอบว่าคอลัมน์ id ตรงกับ UID ด้านบน และ SUPABASE_SERVICE_ROLE_KEY ใส่เป็น sb_secret_... ถูกต้อง'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1E1A2D] border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100/60 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>ออกจากระบบเพื่อเปลี่ยนบัญชี</span>
                </button>
              </div>
            )}

            {/* Supabase Not Configured Notice */}
            {status === 'not_configured' && (
              <div className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#F8F5FF] dark:bg-[#1B1630] p-4 space-y-2.5 text-xs">
                <div className="flex items-start gap-2 text-[#4930A8] dark:text-[#D5C9FF]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-semibold">ต้องตั้งค่าตัวแปรเชื่อมต่อ Supabase ก่อนใช้งาน</p>
                </div>
                <p className="text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                  กรุณากำหนดค่า Environment Variables ในเมนู Secrets ของโปรเจกต์ให้ครบถ้วน:
                </p>
                <ul className="font-mono text-[11px] space-y-1 text-[#22212A] dark:text-[#F4F3F8] bg-white dark:bg-[#120F1D] p-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438]">
                  <li>VITE_SUPABASE_URL</li>
                  <li>VITE_SUPABASE_ANON_KEY</li>
                  <li>SUPABASE_URL</li>
                  <li>SUPABASE_SERVICE_ROLE_KEY</li>
                </ul>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                  และตรวจสอบว่าตาราง <span className="font-mono">profiles</span> มีคอลัมน์{' '}
                  <span className="font-mono">role</span> ที่กำหนดค่าเป็น{' '}
                  <span className="font-mono">Admin</span> หรือ{' '}
                  <span className="font-mono">Super Admin</span> สำหรับบัญชีผู้ดูแล
                </p>
              </div>
            )}

            {/* Error Feedback */}
            {displayError && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </div>
            )}

            {/* Reset Password Confirmation */}
            {resetSent && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>ส่งลิงก์สำหรับรีเซ็ตรหัสผ่านไปยังอีเมลของคุณเรียบร้อยแล้ว</span>
              </div>
            )}

            {/* Sign In / Forgot Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]"
                >
                  อีเมล (Email)
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@prizefordice.org"
                  disabled={submitting}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#282438] text-sm text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#777584] focus:outline-none focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15"
                />
              </div>

              {mode === 'login' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]"
                    >
                      รหัสผ่าน (Password)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setLocalError(null);
                      }}
                      className="text-xs text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                    >
                      ลืมรหัสผ่าน?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      disabled={submitting}
                      className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#F7F7FA] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#282438] text-sm text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#777584] focus:outline-none focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || status === 'not_configured'}
                className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'กำลังตรวจสอบสิทธิ์...'
                    : mode === 'login'
                      ? 'เข้าสู่ระบบ Admin Dashboard'
                      : 'ส่งลิงก์รีเซ็ตรหัสผ่าน'}
                </span>
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setResetSent(false);
                  }}
                  className="w-full py-2 text-xs font-medium text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
                >
                  กลับไปหน้าเข้าสู่ระบบ
                </button>
              )}
            </form>

            {/* Footer Note */}
            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] text-[11px] text-[#777584] dark:text-[#A19DB2] flex items-center justify-between">
              <span>Role Check: Admin · Super Admin</span>
              <span>Supabase Auth Protected</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
