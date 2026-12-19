"use client";

import { createClient } from "@/app/lib/supabase/client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export default function Logout({ variant = "text" }: { variant?: "text" | "icon" }) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Log out"
        title="Log out"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dfeae4] bg-white text-slate-700 transition-colors hover:border-[#b8d7cd] hover:text-[#0e5d53]"
      >
        <LogOut aria-hidden="true" size={18} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="text-sm font-medium text-slate-700 hover:text-slate-900"
    >
      Log out
    </button>
  );
}