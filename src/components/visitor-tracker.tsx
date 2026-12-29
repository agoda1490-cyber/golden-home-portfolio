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
    const channel = supabase.channel("gh-live-visitors", {
      config: { presence: { key: visitorId } },
    });
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ online_at: new Date().toISOString() });
      }
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [pathname]);
  return null;
}
