"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function VisitorTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/login")) return;
    const key = "gh_visitor_session";
    let visitorId = window.localStorage.getItem(key);
    if (!visitorId) {
      visitorId = window.crypto.randomUUID();
      window.localStorage.setItem(key, visitorId);
    }
    const supabase = createClient();
    const heartbeat = () => {
      void supabase.rpc("gh_visitor_heartbeat", { p_visitor_id: visitorId! });
    };
    heartbeat();
    const timer = window.setInterval(heartbeat, 30000);
    const onVisible = () => { if (document.visibilityState === "visible") heartbeat(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);
  return null;
}
