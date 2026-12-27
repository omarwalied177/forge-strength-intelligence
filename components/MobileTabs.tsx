"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { href: string; label: string; icon: React.ReactNode };

const icon = (paths: React.ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
);

const tabs: Tab[] = [
  { href: "/dashboard", label: "Home", icon: icon(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>) },
  { href: "/log", label: "Train", icon: icon(<><path d="M12 5v14M5 12h14" /></>) },
  { href: "/library", label: "Library", icon: icon(<><path d="M4 6h16M4 12h16M4 18h10" /></>) },
  { href: "/history", label: "History", icon: icon(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>) },
  { href: "/body", label: "Body", icon: icon(<><circle cx="12" cy="8" r="3.2" /><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" /></>) },
  { href: "/settings", label: "Settings", icon: icon(<><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>) },
];

export function MobileTabs() {
  const pathname = usePathname();

  return (
    <nav className="tabs" aria-label="Primary">
      {tabs.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(tab.href + "/");
        return (
          <Link key={tab.href} href={tab.href} className="tab" data-active={active} aria-current={active ? "page" : undefined}>
            {tab.icon}
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
