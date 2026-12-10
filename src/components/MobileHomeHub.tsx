import React, { useEffect } from "react";
import { NavTab } from "./Sidebar";
import { ERPState, CurrencyCode, CurrencyInfo } from "../types/erp";

interface MobileHomeHubProps {
  onSelectModule: (tab: NavTab) => void;
  erpState: ERPState;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onOpenQuickAction: (action: "INVOICE" | "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVENTORY") => void;
  onOpenAi: () => void;
}

export const MobileHomeHub: React.FC<MobileHomeHubProps> = ({ onSelectModule }) => {
  useEffect(() => {
    onSelectModule("DASHBOARD");
  }, [onSelectModule]);

  return null;
};
