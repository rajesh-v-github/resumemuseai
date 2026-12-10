"use client";

/**
 * Renders children only after mount — prevents hydration mismatches with
 * the localStorage-backed resume store.
 */

import { useEffect, useState, type ReactNode } from "react";
import { Spinner } from "@/components/ui";

export function ClientGate({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        {fallback ?? <Spinner />}
      </div>
    );
  }
  return <>{children}</>;
}
