
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { isAdmin, isCashier, isKitchen } from "@/lib/auth";

type Role = "admin" | "cashier" | "kitchen";

type NavItem = {
    label: string;
    href: string;
    icon: string;
};

const adminItems: NavItem[] = [
    { label: "Dashboard", href: "/admin", icon: "▦" },
    { label: "Manual Order", href: "/admin/manual-order", icon: "＋" },
    { label: "Cashier / Payment", href: "/admin/cashier", icon: "＄" },
    { label: "Kitchen Display", href: "/admin/kitchen", icon: "♨" },
    { label: "Floor Management", href: "/admin/floor", icon: "▤" },
    { label: "Order History", href: "/admin/history", icon: "◷" },
    { label: "Menu Management", href: "/admin/menu", icon: "☷" },
    { label: "QR Code Management", href: "/admin/qrcodes", icon: "▦" },
];

const cashierItems: NavItem[] = [
    { label: "Dashboard", href: "/admin/cashier", icon: "▦" },
    { label: "Manual Order", href: "/admin/manual-order", icon: "＋" },
];

const kitchenItems: NavItem[] = [
    { label: "Dashboard", href: "/admin/kitchen", icon: "▦" },
];

function getUserRole(email?: string | null): Role | null {
    if (isAdmin(email)) return "admin";
    if (isCashier(email)) return "cashier";
    if (isKitchen(email)) return "kitchen";
    return null;
}

function getRoleHome(role: Role) {
    if (role === "cashier") return "/admin/cashier";
    if (role === "kitchen") return "/admin/kitchen";
    return "/admin";
}

function canAccessPath(role: Role, pathname: string) {
    if (role === "admin") return true;

    if (role === "cashier") {
        return (
            pathname === "/admin/cashier" ||
            pathname.startsWith("/admin/cashier/") ||
            pathname === "/admin/manual-order" ||
            pathname.startsWith("/admin/manual-order/")
        );
    }

    if (role === "kitchen") {
        return (
            pathname === "/admin/kitchen" ||
            pathname.startsWith("/admin/kitchen/")
        );
    }

    return false;
}

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const pathname = usePathname();

    const [role, setRole] = useState<Role | null>(null);
    const [checking, setChecking] = useState(true);
    const [authError, setAuthError] = useState("");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        let active = true;

        async function loadSession() {
            try {
                const { data, error } = await supabase.auth.getSession();

                if (!active) return;

                if (error) {
                    console.error("SESSION ERROR:", error);
                    setAuthError("Unable to verify login. Please try again.");
                    setChecking(false);
                    return;
                }

                const session = data.session;

                if (!session) {
                    router.replace("/login");
                    return;
                }

                const userRole = getUserRole(session.user.email);

                if (!userRole) {
                    await supabase.auth.signOut();

                    if (active) {
                        router.replace("/login");
                    }
                    return;
                }

                if (!active) return;

                setRole(userRole);
                setAuthError("");
                setChecking(false);
            } catch (error) {
                console.error("AUTH ERROR:", error);

                if (active) {
                    setAuthError("Unable to verify login. Please try again.");
                    setChecking(false);
                }
            }
        }

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (!active) return;

            if (event === "SIGNED_OUT" || !session) {
                setRole(null);
                setChecking(false);
                router.replace("/login");
                return;
            }

            const userRole = getUserRole(session.user.email);

            if (!userRole) {
                setRole(null);
                router.replace("/login");
                return;
            }

            setRole(userRole);
            setAuthError("");
            setChecking(false);
        });

        loadSession();

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, [router]);

    // Check whether the current role is allowed to access this page.
    useEffect(() => {
        if (checking || !role) return;

        if (!canAccessPath(role, pathname)) {
            router.replace(getRoleHome(role));
        }
    }, [checking, role, pathname, router]);

    const navItems = useMemo(() => {
        if (role === "admin") return adminItems;
        if (role === "cashier") return cashierItems;
        if (role === "kitchen") return kitchenItems;
        return [];
    }, [role]);

    async function logout() {
        try {
            const { error } = await supabase.auth.signOut();

            if (error) {
                console.error("LOGOUT ERROR:", error);
                alert("Unable to log out. Please try again.");
                return;
            }

            router.replace("/login");
        } catch (error) {
            console.error("LOGOUT ERROR:", error);
            alert("Unable to log out. Please try again.");
        }
    }

    if (checking || !role) {
        if (authError) {
            return (
                <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-100 text-slate-700">
                    <p>{authError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="rounded-lg bg-blue-600 px-5 py-2 text-white"
                    >
                        Retry
                    </button>
                </div>
            );
        }

        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
                Loading JIKASEI POS...
            </div>
        );
    }

    // Avoid briefly displaying a page that the current role cannot access.
    if (!canAccessPath(role, pathname)) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
                Redirecting...
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 md:flex md:h-screen md:overflow-hidden">
            {/* Desktop Sidebar */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-slate-900 text-white md:flex">
                <div className="border-b border-slate-700 px-6 py-6">
                    <p className="text-xl font-extrabold tracking-wide">
                        JIKASEI POS
                    </p>
                    <p className="mt-1 text-xs capitalize text-slate-400">
                        {role} workspace
                    </p>
                </div>

                <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
                    {navItems.map((item) => {
                        const active =
                            pathname === item.href ||
                            (item.href !== "/admin" &&
                                pathname.startsWith(`${item.href}/`));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                                    active
                                        ? "bg-blue-600 text-white shadow"
                                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                                }`}
                            >
                                <span className="w-5 text-center text-lg">
                                    {item.icon}
                                </span>
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t border-slate-700 p-3">
                    <button
                        onClick={logout}
                        className="w-full rounded-lg px-4 py-3 text-left text-sm font-semibold text-red-300 transition hover:bg-red-950 hover:text-white"
                    >
                        ↪ Log out
                    </button>
                </div>
            </aside>

            {/* Mobile Navigation */}
            <div className="sticky top-0 z-40 bg-slate-900 text-white md:hidden">
                <div className="flex items-center justify-between px-4 py-3">
                    <div>
                        <p className="font-extrabold tracking-wide">
                            JIKASEI POS
                        </p>
                        <p className="text-xs capitalize text-slate-400">
                            {role} workspace
                        </p>
                    </div>

                    <button
                        onClick={() => setMobileMenuOpen((open) => !open)}
                        className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold"
                        aria-expanded={mobileMenuOpen}
                        aria-label="Toggle navigation"
                    >
                        {mobileMenuOpen ? "Close ✕" : "Menu ☰"}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <nav className="grid grid-cols-2 gap-2 border-t border-slate-700 p-3">
                        {navItems.map((item) => {
                            const active =
                                pathname === item.href ||
                                (item.href !== "/admin" &&
                                    pathname.startsWith(`${item.href}/`));

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={`rounded-lg px-3 py-3 text-sm font-medium ${
                                        active
                                            ? "bg-blue-600 text-white"
                                            : "bg-slate-800 text-slate-200"
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}

                        <button
                            onClick={logout}
                            className="rounded-lg bg-red-950 px-3 py-3 text-left text-sm font-semibold text-red-200"
                        >
                            Log out
                        </button>
                    </nav>
                )}
            </div>

            {/* Page Content */}
            <main className="h-screen min-w-0 flex-1 overflow-y-auto">
                {children}
            </main>
        </div>
    );
}
