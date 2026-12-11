"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Publication">
      {[
        ["/", "Front page"],
        ["/table", "League table"],
        ["/report", "Weekly report"],
        ["/methodology", "Methodology"],
      ].map(([href, label]) => (
        <Link
          key={href}
          className={path === href ? "active" : ""}
          aria-current={path === href ? "page" : undefined}
          href={href}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
