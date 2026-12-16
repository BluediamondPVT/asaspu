"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings, LogOut, Loader2, SunMoon } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SuperAdminSettingsPage() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (response.ok) {
        router.push("/login");
        router.refresh();
      } else {
        setIsLoggingOut(false);
      }
    } catch (error) {
      console.error("Logout failed:", error);
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
          <Settings className="mr-3 h-8 w-8 text-blue-500 drop-shadow-lg" />
          Settings
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
          Manage your session and account preferences.
        </p>
      </div>

      <div className="max-w-xl space-y-6">
        <div className="rounded-2xl bg-white/60 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/50 dark:border-white/10 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center">
                <SunMoon className="h-5 w-5 mr-2 text-blue-500" />
                Appearance
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Switch between light and dark mode.
              </p>
            </div>

            <ThemeToggle />
          </div>
        </div>

        <div className="rounded-2xl bg-white/60 dark:bg-slate-900/40 backdrop-blur-xl border border-slate-200/50 dark:border-white/10 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Session Control
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Sign out from your Super Admin account on this device.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold shadow-lg shadow-red-600/20 transition-all disabled:opacity-50"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Logging out...
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </>
            )}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
