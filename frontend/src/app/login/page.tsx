"use client";

import { googleLoginUrl } from "@/lib/api";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-center text-xl font-semibold text-gray-900">Login</h1>

        <Button
          variant="outline"
          className="w-full"
          onClick={() => (window.location.href = googleLoginUrl())}
        >
          <GoogleIcon />
          Login with Google
        </Button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-100" />
          <span className="text-xs text-gray-300">or sign in through email</span>
          <div className="h-px flex-1 bg-gray-100" />
        </div>

        {/* Email/password sign-in is shown in the Figma design, but the
            backend only implements Google OAuth (see backend/src/routes/authRoutes.ts).
            These fields are intentionally disabled rather than wired to a
            fake/local-only login, per "do not invent backend endpoints" /
            "do not use mock data". */}
        <fieldset disabled className="flex flex-col gap-3 opacity-50">
          <input
            type="email"
            placeholder="Email ID"
            className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:outline-none"
          />
          <input
            type="password"
            placeholder="Password"
            className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:outline-none"
          />
          <Button className="w-full cursor-not-allowed">Login</Button>
        </fieldset>
        <p className="mt-2 text-center text-[11px] text-gray-300">
          Email/password login isn&apos;t available yet — continue with Google above.
        </p>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.7 29.4 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l6-6C34.5 5.5 29.5 3.5 24 3.5 12.7 3.5 3.5 12.7 3.5 24S12.7 44.5 24 44.5 44.5 35.3 44.5 24c0-1.2-.1-2.4-.3-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.9 1.2 8 3.1l6-6C34.5 5.5 29.5 3.5 24 3.5c-7.7 0-14.4 4.4-17.7 10.8z"/>
      <path fill="#4CAF50" d="M24 44.5c5.3 0 10.1-1.8 13.9-4.9l-6.4-5.4C29.5 35.5 26.9 36.5 24 36.5c-5.4 0-9.9-3.3-11.4-8l-6.6 5.1C9.5 40 16.2 44.5 24 44.5z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1 2.7-2.9 5-5.3 6.5l6.4 5.4C39.9 37.4 44.5 31.4 44.5 24c0-1.2-.1-2.4-.3-3.5z"/>
    </svg>
  );
}
