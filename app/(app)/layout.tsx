import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { signOut } from "@/lib/actions";
import { NavLink } from "@/components/NavLink";
import { MobileTabs } from "@/components/MobileTabs";

const links = [
  { href: "/dashboard", label: "Command center" },
  { href: "/log", label: "Live workout" },
  { href: "/library", label: "Exercise library" },
  { href: "/history", label: "History" },
  { href: "/body", label: "Body" },
  { href: "/settings", label: "Settings" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/dashboard" className="wordmark"><b>FORGE</b><span>AI</span></Link>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.href} href={l.href}>{l.label}</NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            {user.name}
            <small>{user.email}</small>
          </div>
          <form action={signOut}>
            <button className="btn btn-ghost btn-sm" type="submit">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="main">{children}</main>
      <MobileTabs />
    </div>
  );
}
