"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

interface CustomSelectProps {
  label?: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
}

export function CustomSelect({ label, value, options, onChange, placeholder = "Sélectionner" }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div ref={rootRef} className="relative">
      {label && <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-10 px-3 rounded-[10px] border border-[var(--border-control)] bg-[var(--input-bg)] text-[13px] text-[var(--foreground)] flex items-center justify-between gap-2 hover:border-[#464C5B] transition cursor-pointer shadow-2xs"
      >
        <span className="truncate font-medium">{value || placeholder}</span>
        <ChevronDown className={`size-4 text-[var(--text-secondary)] shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-[12px] border border-[var(--border-control)] bg-[var(--surface-inset)] p-1 shadow-xs z-40">
          {options.map((opt) => {
            const selected = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] text-[13px] text-left transition cursor-pointer ${
                  selected
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold"
                    : "text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <span className="truncate">{opt}</span>
                {selected && <Check className="size-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
