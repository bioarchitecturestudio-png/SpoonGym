import React, { useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { X, Lock, Mail, User, ShieldCheck, CheckCircle, AlertCircle, Sparkles, KeyRound } from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "login" | "register";
}

export function AuthModal({ isOpen, onClose, defaultMode = "login" }: AuthModalProps) {
  const { user, isAuthenticated, login, register, verifyEmail, logout, refreshUser } = useAuth();
  const [mode, setMode] = useState<"login" | "register" | "verify">(defaultMode);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [verifyCode, setVerifyCode] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      if (res.debugCodeNotice) {
        setDebugCode(res.debugCodeNotice);
        setMode("verify");
      } else {
        setSuccessMsg("Signed in successfully.");
        setTimeout(() => onClose(), 600);
      }
    } else {
      setErrorMsg(res.error || "Login failed");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const res = await register(email, fullName, password);
    setLoading(false);

    if (res.success) {
      if (res.debugCodeNotice) {
        setDebugCode(res.debugCodeNotice);
      }
      setMode("verify");
      setSuccessMsg("Account created! Please enter the 6-digit verification code.");
    } else {
      setErrorMsg(res.error || "Registration failed");
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await verifyEmail(email, verifyCode);
    setLoading(false);

    if (res.success) {
      setSuccessMsg("Email verified! Your account is now fully active.");
      setTimeout(() => onClose(), 800);
    } else {
      setErrorMsg(res.error || "Invalid verification code");
    }
  };

  // Demo Quick Sign-in for immediate workflow evaluation
  const handleQuickDemoSign = async (roleType: "FREE" | "PRO" | "ADMIN") => {
    setLoading(true);
    setErrorMsg(null);

    let demoEmail = "artisan.user@example.com";
    let name = "Artisan User";

    if (roleType === "PRO") {
      demoEmail = "pro.creator@spoon-studio.io";
      name = "Elena Rostova (Pro Studio)";
    } else if (roleType === "ADMIN") {
      demoEmail = "admin.safker@spoon-studio.io";
      name = "Master Fabricator (Admin)";
    }

    const regRes = await register(demoEmail, name, "SpoonPass2026!");
    if (!regRes.success) {
      // If already exists, login
      await login(demoEmail, "SpoonPass2026!");
    }

    // Auto verify email for demo convenience
    await fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: demoEmail, code: "000000" }),
    }).catch(() => {});

    await refreshUser();
    setLoading(false);
    setSuccessMsg(`Switched to demo ${roleType} account`);
    setTimeout(() => onClose(), 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-stone-200 text-stone-900">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-800 text-white shadow-xs">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900">
              {isAuthenticated
                ? "Account & Security"
                : mode === "login"
                ? "Sign in to Spoon Generator"
                : mode === "register"
                ? "Create an Account"
                : "Verify Your Email"}
            </h2>
            <p className="text-xs text-stone-500">
              {isAuthenticated
                ? "Manage your role, sessions, and cloud CAD assets"
                : "Secure, HTTP-only cookie sessions and verifiable RBAC"}
            </p>
          </div>
        </div>

        {/* Status Alerts */}
        {errorMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Authenticated View */}
        {isAuthenticated && user ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-stone-900">{user.fullName}</div>
                  <div className="text-xs text-stone-500">{user.email}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${
                    user.role === "ADMIN"
                      ? "bg-purple-100 text-purple-800 border border-purple-200"
                      : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {user.role === "ADMIN" ? "ADMIN" : "OPEN SOURCE MEMBER"}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs text-stone-600">
                <span className="flex items-center gap-1">
                  Status:{" "}
                  {user.emailVerified ? (
                    <span className="text-emerald-700 font-medium flex items-center gap-0.5">
                      <CheckCircle className="h-3 w-3" /> Email Verified
                    </span>
                  ) : (
                    <span className="text-amber-700 font-medium">Pending Verification</span>
                  )}
                </span>
              </div>
            </div>

            {/* Open Source CAD & Bespoke Services Note */}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-emerald-950">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Aplicación Gratuita & Open Source (MIT)</span>
              </div>
              <p className="text-[11px] leading-relaxed text-emerald-800">
                Todas las funciones CAD (STEP, IGES, OBJ, G-Code, concavidad 3D y análisis de esfuerzos) están 100% desbloqueadas. Para desarrollos de autor, algoritmos a medida o vajilla personalizada, solicita nuestro servicio premium en la barra superior.
              </p>
            </div>

            {/* Quick Demo Switcher */}
            <div className="rounded-lg border border-dashed border-stone-300 p-3 bg-stone-50/50">
              <div className="text-xs font-medium text-stone-700 mb-2 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                <span>Switch Environment Persona:</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickDemoSign("FREE")}
                  className="rounded border border-stone-300 bg-white px-2 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Community Member
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoSign("ADMIN")}
                  className="rounded border border-purple-300 bg-purple-50 px-2 py-1.5 text-xs font-medium text-purple-900 hover:bg-purple-100"
                >
                  Master Admin
                </button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={logout}
                className="flex-1 rounded-lg border border-stone-300 bg-white py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 transition"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg bg-stone-900 py-2 text-sm font-medium text-white hover:bg-stone-800 transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : mode === "verify" ? (
          /* Email Verification View */
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              A 6-digit security code was sent to <strong className="font-semibold">{email}</strong>.
              {debugCode && (
                <div className="mt-1 font-mono text-xs font-bold text-amber-950">
                  Verification Code: {debugCode}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                6-Digit Verification Code
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 font-mono text-center tracking-widest text-lg font-bold text-stone-900 focus:border-amber-700 focus:ring-1 focus:ring-amber-700 outline-hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || verifyCode.length !== 6}
              className="w-full rounded-lg bg-amber-800 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-amber-900 disabled:opacity-50 transition"
            >
              {loading ? "Verifying..." : "Confirm Verification"}
            </button>

            <div className="text-center text-xs text-stone-500">
              <button
                type="button"
                onClick={() => setMode("login")}
                className="text-amber-800 hover:underline"
              >
                Back to sign in
              </button>
            </div>
          </form>
        ) : (
          /* Login / Register Form */
          <div className="space-y-4">
            <div className="flex border-b border-stone-200">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                }}
                className={`flex-1 pb-2 text-center text-sm font-medium border-b-2 transition ${
                  mode === "login"
                    ? "border-amber-800 text-amber-900"
                    : "border-transparent text-stone-500 hover:text-stone-700"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setErrorMsg(null);
                }}
                className={`flex-1 pb-2 text-center text-sm font-medium border-b-2 transition ${
                  mode === "register"
                    ? "border-amber-800 text-amber-900"
                    : "border-transparent text-stone-500 hover:text-stone-700"
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={mode === "login" ? handleLogin : handleRegister} className="space-y-3">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Elena Rostova"
                      className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900 focus:border-amber-700 focus:ring-1 focus:ring-amber-700 outline-hidden"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900 focus:border-amber-700 focus:ring-1 focus:ring-amber-700 outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900 focus:border-amber-700 focus:ring-1 focus:ring-amber-700 outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-amber-800 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-amber-900 disabled:opacity-50 transition"
              >
                {loading
                  ? "Processing..."
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </button>
            </form>

            {/* Persona Fast Test Sandbox */}
            <div className="pt-2 border-t border-stone-200">
              <div className="text-[11px] text-stone-500 mb-1.5 text-center">
                Sandbox instant test sign-in:
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickDemoSign("FREE")}
                  className="rounded border border-stone-200 bg-stone-50 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                >
                  Free User
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoSign("PRO")}
                  className="rounded border border-amber-200 bg-amber-50/70 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
                >
                  PRO User
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoSign("ADMIN")}
                  className="rounded border border-purple-200 bg-purple-50/70 py-1 text-[11px] font-medium text-purple-900 hover:bg-purple-100"
                >
                  Admin
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
