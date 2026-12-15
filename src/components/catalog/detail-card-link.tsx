import Link from "next/link";
import type { ReactNode } from "react";

// The containing card must be positioned relatively. Explicit actions use z-20
// so booking buttons remain independent from the native card navigation link.
export function DetailCardLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`${className} after:absolute after:inset-0 after:z-10 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-primary`}
    >
      {children}
    </Link>
  );
}
