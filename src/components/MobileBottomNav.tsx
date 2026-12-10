import React from "react";
import { LayoutDashboard, Users, Settings, LogOut, RotateCcw } from "lucide-react";
import { NavTab } from "./Sidebar";

interface MobileBottomNavProps {
  activeTab: NavTab | "HOME_HUB";
  setActiveTab: (tab: NavTab | "HOME_HUB") => void;
  onLogout: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = () => {
  return null;
};
