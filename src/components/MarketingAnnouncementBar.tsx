import React, { useState, useEffect } from "react";
import { Megaphone, X } from "lucide-react";
import { supabase } from "../lib/supabaseClient";

interface Announcement {
  id: string;
  message_ar: string;
  link_url?: string;
  bg_color?: string;
  text_color?: string;
}

export const MarketingAnnouncementBar: React.FC = () => {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(true);

  useEffect(() => {
    async function fetchAnnouncement() {
      try {
        if (!supabase) return;
        const { data, error } = await supabase
          .from("marketing_announcements")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          setAnnouncement(data);
        } else {
          // Fallback default announcement
          setAnnouncement({
            id: "default",
            message_ar: "🎉 إطلاق الإصدار 4.2 من نظام MeDo ERP مع دعم S/4HANA الكامل وتحديثات SAP Fiori.",
            bg_color: "#C9A227",
            text_color: "#0A192F",
          });
        }
      } catch {
        setAnnouncement({
          id: "default",
          message_ar: "🎉 إطلاق الإصدار 4.2 من نظام MeDo ERP مع دعم S/4HANA الكامل وتحديثات SAP Fiori.",
          bg_color: "#C9A227",
          text_color: "#0A192F",
        });
      }
    }
    fetchAnnouncement();
  }, []);

  if (!announcement || !isVisible) return null;

  return (
    <div
      style={{
        backgroundColor: announcement.bg_color || "#C9A227",
        color: announcement.text_color || "#0A192F",
      }}
      className="px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-3 shadow-md relative z-50 transition-all"
    >
      <div className="flex items-center gap-2 mx-auto text-center">
        <Megaphone className="w-4 h-4 shrink-0 animate-bounce" />
        <span>{announcement.message_ar}</span>
        {announcement.link_url && (
          <a
            href={announcement.link_url}
            className="underline hover:opacity-80 transition-opacity mr-2 font-black"
          >
            اعرف المزيد ←
          </a>
        )}
      </div>
      <button
        onClick={() => setIsVisible(false)}
        className="p-1 rounded-lg hover:bg-black/10 transition-colors shrink-0"
        title="إغلاق الإعلان"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
