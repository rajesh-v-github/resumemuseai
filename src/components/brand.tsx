/** ResumeMuseAI brand mark + wordmark. */

import { cn } from "@/lib/utils";

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden
      className={className}
    >
      <rect x="2" y="2" width="44" height="44" rx="11" fill="#6d28d9" />
      {/* folded page */}
      <path
        d="M14 10h13.5L35 17.5V36a2.5 2.5 0 0 1-2.5 2.5h-18A2.5 2.5 0 0 1 12 36V12.5A2.5 2.5 0 0 1 14.5 10z"
        fill="#ffffff"
      />
      <path d="M27.5 10L35 17.5h-6a1.5 1.5 0 0 1-1.5-1.5V10z" fill="#ddd6fe" />
      {/* text lines */}
      <rect x="16" y="22" width="13" height="2.2" rx="1.1" fill="#c4b5fd" />
      <rect x="16" y="27" width="15" height="2.2" rx="1.1" fill="#c4b5fd" />
      <rect x="16" y="32" width="9" height="2.2" rx="1.1" fill="#c4b5fd" />
      {/* muse spark */}
      <path
        d="M36.5 6.5l1.35 3.15L41 11l-3.15 1.35L36.5 15.5l-1.35-3.15L32 11l3.15-1.35z"
        fill="#f59e0b"
      />
    </svg>
  );
}

export function Wordmark({ className, size = "text-[19px]" }: { className?: string; size?: string }) {
  return (
    <span
      className={cn(
        "font-extrabold tracking-[-0.02em] text-ink",
        size,
        className,
      )}
    >
      Resume<span className="text-brand-700">Muse</span>
      <span className="text-brand-500">AI</span>
    </span>
  );
}

export function Logo({
  size = 30,
  className,
  markOnly = false,
  caption,
}: {
  size?: number;
  className?: string;
  markOnly?: boolean;
  caption?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      {!markOnly &&
        (caption ? (
          <span className="flex flex-col items-start">
            <Wordmark />
            <span className="mt-0.5 text-[10px] font-medium leading-none tracking-wide text-slate-500">
              {caption}
            </span>
          </span>
        ) : (
          <Wordmark />
        ))}
    </span>
  );
}
