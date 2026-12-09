import {
  Calendar,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldPlus,
  Stethoscope,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLE_LABEL, initials } from "../../utils/format";
import { loginPathFor } from "../../utils/loginPaths";

const LINKS = [
  { to: "/", label: "Paneli", icon: LayoutDashboard, roles: ["admin", "therapist", "patient"] },
  { to: "/calendar", label: "Terminet", icon: Calendar, roles: ["admin", "therapist", "patient"] },
  { to: "/patients", label: "Pacientët", icon: Users, roles: ["admin", "therapist"] },
  { to: "/reports", label: "Raportet mjekësore", icon: FileText, roles: ["admin", "therapist", "patient"] },
  { to: "/therapists", label: "Psikologët", icon: Stethoscope, roles: ["admin"] },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = LINKS.filter((item) => item.roles.includes(user.role));
  if (user.role === "patient" && user.patient_profile_id) {
    links.push({
      to: `/patients/${user.patient_profile_id}`,
      label: "Profili im",
      icon: UserRound,
    });
  }

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  function leave() {
    const target = loginPathFor(user.role);
    setMenuOpen(false);
    logout();
    navigate(target);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        <SideNav links={links} user={user} onLeave={leave} />
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5 md:hidden">
        <div className="flex items-center gap-2">
          <Brand compact />
        </div>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-md text-slate-700 hover:bg-slate-100"
          aria-label={menuOpen ? "Mbyll menynë" : "Hap menynë"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
        </button>
      </header>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Mbyll menynë"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100%,18rem)] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <Brand />
              <button
                type="button"
                className="grid h-9 w-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
                aria-label="Mbyll menynë"
                onClick={() => setMenuOpen(false)}
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <SideNav links={links} user={user} onLeave={leave} />
          </aside>
        </div>
      ) : null}

      <main className="md:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function SideNav({ links, user, onLeave }) {
  return (
    <>
      <div className="hidden items-center gap-2.5 border-b border-slate-200 px-5 py-4 md:flex">
        <Brand />
      </div>
      <p className="px-5 pb-2 pt-5 text-[11px] font-medium uppercase tracking-wider text-slate-400">Menyja</p>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
        {links.map((item) => (
          <NavItem key={item.to} item={item} />
        ))}
      </nav>
      <div className="border-t border-slate-200 p-4">
        <UserChip user={user} />
        <button
          type="button"
          onClick={onLeave}
          className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-ink"
        >
          <LogOut size={16} strokeWidth={1.75} />
          Dil
        </button>
      </div>
    </>
  );
}

function Brand({ compact = false }) {
  return (
    <>
      <div className="grid h-8 w-8 place-items-center rounded-md bg-brand text-white">
        <ShieldPlus size={17} strokeWidth={1.75} />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight text-ink">PsyCare</div>
        {compact ? null : <div className="text-xs text-slate-500">Sistemi klinik</div>}
      </div>
    </>
  );
}

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${
          isActive
            ? "bg-brand-soft font-medium text-brand"
            : "text-slate-600 hover:bg-slate-50 hover:text-ink"
        }`
      }
    >
      <Icon size={17} strokeWidth={1.75} />
      {item.label}
    </NavLink>
  );
}

function UserChip({ user }) {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xs font-medium text-slate-700">
        {initials(user.full_name)}
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-ink">{user.full_name}</div>
        <div className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</div>
      </div>
    </div>
  );
}
