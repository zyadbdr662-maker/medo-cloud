import React, { useState, useMemo, useRef, useEffect } from "react";
import { Search, User, X, CheckCircle2, Phone } from "lucide-react";
import { Customer } from "../types/erp";

interface SmartCustomerSearchProps {
  customers: Customer[];
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string, customer: Customer | null) => void;
  placeholder?: string;
  className?: string;
}

export const SmartCustomerSearch: React.FC<SmartCustomerSearchProps> = ({
  customers = [],
  selectedCustomerId,
  onSelectCustomer,
  placeholder = "ابحث عن العميل بالاسم، الهاتف، أو الكود...",
  className = "",
}) => {
  const safeCustomers = useMemo(() => (Array.isArray(customers) ? customers.filter(Boolean) : []), [customers]);
  
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // 🟢 Debounce 150ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  // Find currently selected customer name
  const selectedCustomer = useMemo(() => {
    return safeCustomers.find(c => c.id === selectedCustomerId) || null;
  }, [safeCustomers, selectedCustomerId]);

  // Sync query display when selectedCustomer changes and dropdown is closed
  useEffect(() => {
    if (selectedCustomer && !isOpen) {
      setQuery(selectedCustomer.nameAr || "");
    } else if (!selectedCustomerId && !isOpen) {
      setQuery("");
    }
  }, [selectedCustomer, selectedCustomerId, isOpen]);

  // Filter customers based on debounced query
  const filteredCustomers = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return safeCustomers.slice(0, 25); // Show first 25 by default

    return safeCustomers.filter(c => {
      const nameAr = (c.nameAr || "").toLowerCase();
      const nameEn = (c.nameEn || "").toLowerCase();
      const phone = (c.phone || "").toLowerCase();
      const code = (c.code || c.id || "").toLowerCase();
      return nameAr.includes(q) || nameEn.includes(q) || phone.includes(q) || code.includes(q);
    }).slice(0, 50);
  }, [safeCustomers, debouncedQuery]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        if (selectedCustomer) {
          setQuery(selectedCustomer.nameAr || "");
        } else {
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedCustomer]);

  const handleSelect = (c: Customer | null) => {
    if (c) {
      onSelectCustomer(c.id, c);
      setQuery(c.nameAr || "");
    } else {
      onSelectCustomer("", null);
      setQuery("");
    }
    setIsOpen(false);
  };

  const handleOpenContacts = async () => {
    if ('contacts' in navigator && 'select' in (navigator as any).contacts) {
      try {
        const props = ['name', 'tel'];
        const opts = { multiple: false };
        const results = await (navigator as any).contacts.select(props, opts);
        if (results && results.length > 0) {
          const contact = results[0];
          const phone = contact.tel?.[0] || "";
          const name = contact.name?.[0] || "";
          setQuery(name || phone);
          const found = safeCustomers.find(c => (c.phone && c.phone.includes(phone)) || (c.nameAr && c.nameAr.includes(name)));
          if (found) {
            onSelectCustomer(found.id, found);
          }
        }
      } catch (err) {
        console.warn("Contacts API error:", err);
      }
    } else {
      alert("ميزة دفتر الاتصالات غير مدعومة في هذا المتصفح. يمكنك البحث بالاسم أو رقم الهاتف مباشرة.");
    }
  };

  return (
    <div className={`relative ${className}`} ref={containerRef} dir="rtl">
      <div className="relative flex items-center gap-1.5">
        <div className="relative flex-1 flex items-center">
          <Search className="absolute right-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder={placeholder}
            className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-10 pl-9 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227] transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleSelect(null)}
              className="absolute left-3 text-slate-400 hover:text-white"
              title="مسح التحديد"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={handleOpenContacts}
          className="px-3 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A] border border-[#1E3A8A] text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1 shrink-0"
          title="فتح دفتر جهات الاتصال (Contacts)"
        >
          <Phone className="w-4 h-4 text-[#C9A227]" />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-full bg-[#112240] border border-[#1E3A8A] rounded-xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#1E3A8A]/50">
          <div className="p-2 text-[10px] text-slate-400 bg-[#0A192F]/80 sticky top-0 flex justify-between items-center">
            <span>النتائج ({filteredCustomers.length})</span>
            <span>البحث بالاسم / الهاتف / الكود</span>
          </div>
          {filteredCustomers.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              لا توجد نتائج مطابقة لـ "{query}"
            </div>
          ) : (
            filteredCustomers.map((c) => {
              const isSelected = c.id === selectedCustomerId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelect(c)}
                  className={`w-full text-right px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-[#1E3A8A]/40 transition-colors ${
                    isSelected ? "bg-blue-600/20 text-blue-300 font-bold" : "text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center text-[#C9A227] shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="font-bold text-white">{c.nameAr}</p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-2">
                        <span>{c.phone || "بدون هاتف"}</span>
                        {c.code && <span className="font-mono bg-[#0A192F] px-1.5 py-0.2 rounded text-amber-300">#{c.code}</span>}
                      </p>
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default SmartCustomerSearch;
