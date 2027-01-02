'use client';

import Image from 'next/image';
import { ReactNode, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { useNavDrawer } from '@/lib/NavDrawerContext';
import { useDrawerFocus } from '@/lib/useDrawerFocus';
import { LayoutGrid, Settings, Shield, LogOut, Users, CreditCard, Menu, X, Plus } from 'lucide-react';
import styles from '@/components/dashboard/Dashboard.module.css';
import FeatureGate from '@/components/FeatureGate';
import ProductSwitcher from '@/components/dashboard/ProductSwitcher';
import ThemeToggle from '@/components/ui/ThemeToggle';
import MemoryLayout from '@/app/memory/layout';
import { isAccountAreaEnabled, FEATURES } from '@/lib/features';

/** Agent hosting sections only. The hosted memory service is an independent
    product with its own dashboard at /memory and its own section list; the
    ProductSwitcher above the two nav lists is the one control that bridges
    the products, so a user never has to type a URL to reach Memory. */
export const navItems = [
    { href: '/dashboard', label: 'Agents', icon: LayoutGrid },
    /* The Lobby is behind its own build-time flag until the multi-agent
       flow is fully figured out and working: flipping
       NEXT_PUBLIC_FEATURE_LOBBY (and rebuilding) restores the section. */
    ...(FEATURES.lobby ? [{ href: '/dashboard/lobby', label: 'Lobby', icon: Users }] : []),
    { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
    { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

/* Exact match for the section roots, prefix match for nested routes, so
 *  /dashboard/billing/success still highlights Billing — and /dashboard
 *  highlights Agents on its own page only. A root prefix match would make
 *  Agents current on every nested page: two aria-current="page" links in
 *  one nav is a landmark that lies to screen readers (and both items
 *  rendered in the active style). */
function isRouteActive(pathname: string, href: string) {
    if (href === '/dashboard' || href === '/memory') return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const { user, logout, isLoading } = useAuth();
    const router = useRouter();

    const { navOpen, openDrawer, closeDrawer } = useNavDrawer();
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    const drawerRef = useRef<HTMLElement>(null);

    const isBillingRoute = pathname === '/dashboard/billing' || pathname.startsWith('/dashboard/billing/');
    const memoryOnlyMode = !FEATURES.hostedHarness && FEATURES.hostedMemory;

    /* While the account area is gated there is nowhere to send anyone:
       /auth/login and /onboarding are gated too, so redirecting would
       change the URL and still land on the same notice. Skip it and let
       FeatureGate render instead. */
    useEffect(() => {
        if (!isAccountAreaEnabled()) return;
        if (memoryOnlyMode && !isBillingRoute) {
            router.replace('/memory');
            return;
        }
        if (memoryOnlyMode && isBillingRoute) {
            // MemoryLayout owns auth redirects when it wraps shared billing.
            return;
        }
        if (!isLoading && !user) {
            // The destination rides along: ?redirect= means a sign-in puts
            // the reader back where they were, not at /dashboard. Read off
            // window.location rather than the useSearchParams hook — a
            // layout can statically render, and the hook then demands a
            // Suspense boundary this shell has no need to carry.
            const here = `${window.location.pathname}${window.location.search}`;
            router.replace(`/auth/login?redirect=${encodeURIComponent(here)}`);
            return;
        }
        if (!isLoading && user && !user.tenantId) {
            router.replace('/onboarding');
        }
    }, [user, isLoading, router, memoryOnlyMode, isBillingRoute]);

    /* Escape closes, and focus returns to the trigger. Tab stays inside:
       the drawer promises aria-modal, and a Tab that leaks through the
       scrim is a modal that lied (shared with the memory shell). */
    useDrawerFocus(navOpen, drawerRef, menuButtonRef, () => {
        closeDrawer();
        menuButtonRef.current?.focus();
    });

    /* Lock background scroll while the drawer is open. */
    useEffect(() => {
        if (!navOpen) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prev;
        };
    }, [navOpen]);

    const navContent = (
        <>
            <div className={styles.sidebarBrand}>
                <Link href="/">
                    <Image src="/black_logo.svg" alt="OpenLoft" width={100} height={32} priority />
                </Link>
            </div>
            {/* Navigate between products but keep the drawer open so the
               newly mounted shell's sections are visible. */}
            <ProductSwitcher active="agents" />
            <nav className={styles.sidebarNav} id="dashboard-nav" aria-label="Dashboard">
                {navItems.map((item) => {
                    const isActive = isRouteActive(pathname, item.href);
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={isActive ? styles.sidebarLinkActive : styles.sidebarLink}
                            aria-current={isActive ? 'page' : undefined}
                        >
                            <Icon size={16} />
                            {item.label}
                        </Link>
                    );
                })}
                {/* Backend roles are 'platform_admin' | 'tenant_admin' | 'tenant_user'.
                    There is no bare 'admin', so checking for it matched nobody. */}
                {(user?.role === 'platform_admin' || !!user?.adminAreas?.length) && (
                    <Link
                        href="/admin"
                        className={isRouteActive(pathname, '/admin') ? styles.sidebarLinkActive : styles.sidebarLink}
                        aria-current={isRouteActive(pathname, '/admin') ? 'page' : undefined}
                    >
                        <Shield size={16} />
                        Admin
                    </Link>
                )}
            </nav>
            {/* Email + logout live on the mobile bottom dock, so they're
               omitted from the drawer while it's open. Desktop keeps them
               because navOpen is never true there. */}
            <div className={styles.sidebarFooter}>
                <ThemeToggle className={styles.logoutButton} />
                {!navOpen && (
                    <>
                        <div className={styles.sidebarUser}>{user?.email}</div>
                        <button
                            type="button"
                            className={styles.logoutButton}
                            onClick={logout}
                        >
                            <LogOut size={14} />
                            Log Out
                        </button>
                    </>
                )}
            </div>
        </>
    );

    // When hosted agent deployment is flagged off while hosted memory is live:
    // - Shared `/dashboard/billing` renders seamlessly inside the Memory shell.
    // - Every other `/dashboard/*` route forwards cleanly to `/memory`.
    if (memoryOnlyMode) {
        if (isBillingRoute) {
            return <MemoryLayout>{children}</MemoryLayout>;
        }
        return (
            <FeatureGate>
                <div className={styles.dashboardLayout}>
                    <main className={styles.mainContent}>
                        <div style={{ padding: '48px 24px', maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
                            <h1 style={{ fontSize: '1.5rem', marginBottom: 12 }}>Hosted Agents Coming Soon</h1>
                            <p style={{ color: 'var(--mid-grey)', marginBottom: 24 }}>
                                OpenLoft is currently focused on the Hosted Memory Service. Redirecting you to the Memory Console…
                            </p>
                            <Link href="/memory" className="btn-primary">
                                Open Memory Console
                            </Link>
                        </div>
                    </main>
                </div>
            </FeatureGate>
        );
    }

    return (
        <FeatureGate>
        <div className={styles.dashboardLayout}>
            {/* Mobile menu trigger. Lives in the DOM at all widths but is
                only displayed under 900px by CSS. */}
            <button
                ref={menuButtonRef}
                type="button"
                className={styles.mobileMenuButton}
                onClick={openDrawer}
                aria-label="Open navigation"
                aria-expanded={navOpen}
                aria-controls="dashboard-nav"
                /* Hidden while the drawer is open so it can't sit on top of
                   the drawer content / block the brand. Stays in the DOM so
                   the focus-return ref stays valid. */
                style={navOpen ? { display: 'none' } : undefined}
            >
                <Menu size={20} />
            </button>

            {/* Scrim sits behind the drawer. Not focusable — Escape handles close. */}
            {navOpen && (
                <div
                    className={styles.sidebarScrim}
                    onClick={() => closeDrawer()}
                    aria-hidden="true"
                />
            )}

            <aside
                ref={drawerRef}
                className={navOpen ? `${styles.sidebar} ${styles.sidebarOpen}` : styles.sidebar}
                role={navOpen ? 'dialog' : undefined}
                aria-modal={navOpen ? 'true' : undefined}
                aria-label={navOpen ? 'Navigation' : undefined}
            >
                <button
                    type="button"
                    className={styles.drawerClose}
                    onClick={() => { closeDrawer(); menuButtonRef.current?.focus(); }}
                    aria-label="Close navigation"
                >
                    <X size={20} />
                </button>
                {navContent}
            </aside>

            <main className={styles.mainContent}>
                {children}
            </main>

            {/* Thumb-reachable primary action, shown only under 900px.
                Deploy lives on /dashboard via DashboardHeader; this keeps
                the two most common actions one tap away from anywhere. */}
            <div className={styles.bottomBar}>
                <Link href="/dashboard" className={`btn-primary ${styles.bottomBarButton}`}>
                    <Plus size={14} /> New Agent
                </Link>
                <button type="button" onClick={logout} className={styles.bottomBarButton}>
                    <LogOut size={14} /> Log Out
                </button>
            </div>
        </div>
        </FeatureGate>
    );
}
