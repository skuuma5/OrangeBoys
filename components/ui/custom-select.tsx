"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CustomSelectOption {
  value: string;
  label: string;
  dir?: "ltr" | "rtl";
}

interface CustomSelectProps {
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  leadingIcon?: React.ReactNode;
  variant?: "pill" | "default" | "compact";
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = "Select...",
  leadingIcon,
  variant = "default",
  className,
  buttonClassName,
  menuClassName,
}: CustomSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  React.useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((opt) => opt.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open, options, value]);

  const selectOption = (opt: CustomSelectOption) => {
    onChange(opt.value);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        prev - 1 < 0 ? Math.max(0, options.length - 1) : prev - 1
      );
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (options[highlightedIndex]) {
        selectOption(options[highlightedIndex]);
      }
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setHighlightedIndex(Math.max(0, options.length - 1));
    }
  };

  const triggerBase =
    variant === "pill"
      ? "h-[38px] rounded-full border border-white/15 bg-black/65 px-3.5 text-sm font-medium text-white backdrop-blur-md hover:border-[#E87A3B]/70 focus:border-[#E87A3B]"
      : variant === "compact"
        ? "h-8 rounded-lg border border-white/15 bg-zinc-900/90 px-2.5 text-xs font-medium text-white hover:border-[#E87A3B]/70 focus:border-[#E87A3B]"
        : "h-10 rounded-lg border border-white/15 bg-black/65 px-3.5 text-sm font-medium text-white backdrop-blur-md hover:border-[#E87A3B]/70 focus:border-[#E87A3B]";

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex w-full items-center justify-between gap-2 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3B]/50",
          triggerBase,
          buttonClassName
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leadingIcon && (
            <span className="shrink-0 text-white/80">{leadingIcon}</span>
          )}
          <span
            className="truncate"
            dir={selectedOption?.dir ?? "ltr"}
          >
            {selectedOption?.label ?? placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-white/75 transition-transform duration-200",
            open && "rotate-180 text-[#E87A3B]"
          )}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "hide-scrollbar absolute left-0 z-50 mt-1.5 max-h-60 min-w-full w-max max-w-[260px] overflow-x-hidden overflow-y-auto rounded-xl border border-white/15 bg-zinc-950/95 p-1 text-white shadow-2xl backdrop-blur-xl",
            menuClassName
          )}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                dir={opt.dir ?? "ltr"}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => selectOption(opt)}
                className={cn(
                  "flex min-w-0 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs transition-colors sm:text-sm",
                  isSelected
                    ? "bg-[#E87A3B]/20 font-semibold text-white"
                    : isHighlighted
                      ? "bg-white/10 text-white"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="min-w-0 truncate">{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#E87A3B]" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
