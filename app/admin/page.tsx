'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/AuthContext';
import {
    getFleetHealth,
    getTenants,
    restartFleet,
    syncPolicy,
    uploadSkill,
    scaleOutCluster,
    scaleInCluster,
    adminGetAllAgents,
    adminStopAgent,
    adminRestartAgent,
    adminDeleteAgent,
    adminGetMemoryAccounts,
    adminGetAnalyticsOverview,
    IFleetHealthResponse,
    ITenant,
    IAgent,
    IAdminMemoryAccountsResponse,
    IAdminAnalyticsOverview,
    AnalyticsRange,
} from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import Button from '@/components/ui/Button';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import { HARNESS_NAMES } from '@/components/dashboard/AgentTypeSelector';
import ConfirmDestructiveAction from '@/components/dashboard/ConfirmDestructiveAction';
import AdminAnalyticsTab from '@/components/admin/AdminAnalyticsTab';
import AdminMemoryTab from '@/components/admin/AdminMemoryTab';
import AdminBlogTab from '@/components/admin/AdminBlogTab';
import AdminCouponsTab from '@/components/admin/AdminCouponsTab';
import AdminTeamTab from '@/components/admin/AdminTeamTab';
import { getMyAdminAccess, type AdminAccess } from '@/lib/adminTeam';
import { isAxiosError } from 'axios';
import { FEATURES } from '@/lib/features';
import styles from '@/components/admin/Admin.module.css';

type AdminTab = 'analytics' | 'memory' | 'fleet' | 'tenants' | 'coupons' | 'blog' | 'team';

export default function AdminPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const fileRef = useRef<HTMLInputElement>(null);

    /* The server decides, on every visit. The role saved at sign-in can be old. */
    const [access, setAccess] = useState<AdminAccess | null>(null);
    const [denied, setDenied] = useState(false);
    const [chosenTab, setActiveTab] = useState<AdminTab | null>(null);
    const activeTab: AdminTab = chosenTab ?? (access?.full ? 'analytics' : (access?.areas[0] ?? 'blog'));
    /* Once opened, the blog stays mounted: switching tabs must not throw away
       a post someone is writing. */
    const [blogOpened, setBlogOpened] = useState(false);
    const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('30d');

    const [health, setHealth] = useState<IFleetHealthResponse | null>(null);
    const [tenants, setTenants] = useState<ITenant[]>([]);
    const [agents, setAgents] = useState<IAgent[]>([]);
    const [memoryAccounts, setMemoryAccounts] = useState<IAdminMemoryAccountsResponse | null>(null);
    const [analytics, setAnalytics] = useState<IAdminAnalyticsOverview | null>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const [loading, setLoading] = useState(true);

    /* Destructive actions are confirmed in-app with type-to-confirm: the
       native confirm() was unstyleable and Restart Fleet had no guard at
       all. */
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const [pendingDeleteName, setPendingDeleteName] = useState<string>('');
    const [confirmBusy, setConfirmBusy] = useState(false);
    const [pendingRestart, setPendingRestart] = useState(false);

    const loadData = useCallback(async () => {
        /* allSettled: one failed Promise.all used to blank all datasets
           — the still-good tables rendered transient, false empty rows while
           a single dead endpoint took the whole page down. Skip agent fleet
           probes entirely when hosted agent deployment is flagged off. */
        const [healthR, tenantsR, agentsR, memoryR, analyticsR] = await Promise.allSettled([
            FEATURES.hostedHarness ? getFleetHealth() : Promise.resolve(null),
            getTenants(),
            FEATURES.hostedHarness ? adminGetAllAgents() : Promise.resolve([]),
            adminGetMemoryAccounts(),
            adminGetAnalyticsOverview(analyticsRange),
        ]);
        setHealth(healthR.status === 'fulfilled' ? healthR.value : null);
        setTenants(tenantsR.status === 'fulfilled' ? tenantsR.value : []);
        setAgents(agentsR.status === 'fulfilled' ? agentsR.value : []);
        setMemoryAccounts(memoryR.status === 'fulfilled' ? memoryR.value : null);
        setAnalytics(analyticsR.status === 'fulfilled' ? analyticsR.value : null);

        const settled = FEATURES.hostedHarness
            ? [healthR, tenantsR, agentsR, memoryR, analyticsR]
            : [tenantsR, memoryR, analyticsR];
        const failed = settled.filter((r) => r.status === 'rejected').length;
        if (failed === settled.length) toast('Failed to load admin data', 'error');
        else if (failed > 0) toast('Some admin data failed to load — reload to retry', 'error');
        setLoading(false);
    }, [toast, analyticsRange]);

    const refreshAnalytics = useCallback(
        async (range: AnalyticsRange) => {
            setAnalyticsLoading(true);
            try {
                const res = await adminGetAnalyticsOverview(range);
                setAnalytics(res);
            } catch {
                toast('Failed to refresh analytics', 'error');
            } finally {
                setAnalyticsLoading(false);
            }
        },
        [toast],
    );

    const refreshMemoryAccounts = useCallback(async () => {
        try {
            const [memoryRes, tenantsRes] = await Promise.allSettled([
                adminGetMemoryAccounts(),
                getTenants(),
            ]);
            if (memoryRes.status === 'fulfilled') setMemoryAccounts(memoryRes.value);
            if (tenantsRes.status === 'fulfilled') setTenants(tenantsRes.value);
        } catch {
            toast('Failed to refresh memory accounts', 'error');
        }
    }, [toast]);

    const handleRangeChange = (next: AnalyticsRange) => {
        setAnalyticsRange(next);
        void refreshAnalytics(next);
    };

    /* The load used to run for any authenticated user: a non-admin saw the
       "Access Denied" card rendered only after the probes had already gone
       out. The probes are behind the same gate that renders the page. */
    const email = user?.email;
    const role = user?.role;
    useEffect(() => {
        if (!email) return;
        let current = true;
        getMyAdminAccess().then(
            (mine) => {
                if (!current) return;
                setAccess(mine);
                setDenied(false);
            },
            (error) => {
                if (!current) return;
                /* A server from before roles existed knows only full admins. */
                if (role === 'platform_admin' && isAxiosError(error) && error.response?.status === 404) {
                    setAccess({ full: true, areas: ['blog', 'coupons'] });
                } else {
                    setDenied(true);
                }
            },
        );
        return () => {
            current = false;
        };
    }, [email, role]);

    const isAdmin = access?.full === true;
    useEffect(() => {
        if (!isAdmin) return;
        loadData();
    }, [isAdmin, loadData]);

    const handleRestart = async () => {
        setPendingRestart(false);
        setConfirmBusy(true);
        try {
            await restartFleet();
            toast('Fleet restart initiated', 'success');
            loadData();
        } catch {
            toast('Failed to restart fleet', 'error');
        } finally {
            setConfirmBusy(false);
        }
    };

    const handleSync = async () => {
        try {
            await syncPolicy();
            toast('Policy sync complete', 'success');
        } catch {
            toast('Failed to sync policies', 'error');
        }
    };

    const handleScaleOut = async () => {
        try {
            toast('Scale out requested (Watch Discord for updates)', 'success');
            const res = await scaleOutCluster();
            toast(res.message, 'success');
        } catch (error: any) {
            toast(error?.response?.data?.error || 'Failed to scale out', 'error');
        }
    };

    const handleScaleIn = async () => {
        try {
            toast('Scale in requested', 'success');
            const res = await scaleInCluster();
            toast(res.message, 'success');
        } catch (error: any) {
            toast(error?.response?.data?.error || 'Failed to scale in', 'error');
        }
    };

    const handleAgentStop = async (agentId: string) => {
        try {
            await adminStopAgent(agentId);
            toast('Agent stopped', 'success');
            loadData();
        } catch { toast('Failed to stop agent', 'error'); }
    };

    const handleAgentRestart = async (agentId: string) => {
        try {
            await adminRestartAgent(agentId);
            toast('Agent restarted', 'success');
            loadData();
        } catch { toast('Failed to restart agent', 'error'); }
    };

    const handleAgentDelete = async (agentId: string) => {
        setPendingDeleteId(null);
        setConfirmBusy(true);
        try {
            await adminDeleteAgent(agentId);
            toast('Agent deleted', 'success');
            loadData();
        } catch { toast('Failed to delete agent', 'error'); } finally {
            setConfirmBusy(false);
        }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            await uploadSkill(file);
            toast('Skill uploaded', 'success');
        } catch {
            toast('Failed to upload skill', 'error');
        }
    };

    if (user && !denied && !access) {
        return (
            <div className={styles.adminPage}>
                <SkeletonLoader variant="card" count={2} />
            </div>
        );
    }

    if (!user || denied || !access) {
        return (
            <div className={styles.adminPage}>
                <div className={styles.adminTitle}>Access Denied</div>
                <p className={styles.accessDeniedNote}>
                    Admin privileges required.
                </p>
            </div>
        );
    }

    const tabs: Array<{ id: AdminTab; label: string; count?: number }> = [
        ...(access.full
            ? [
                  { id: 'analytics' as const, label: 'Analytics' },
                  { id: 'memory' as const, label: 'Memory Accounts', count: memoryAccounts?.summary.totalAccounts },
                  ...(FEATURES.hostedHarness ? [{ id: 'fleet' as const, label: 'Fleet & Agents', count: agents.length }] : []),
                  { id: 'tenants' as const, label: 'Tenants', count: tenants.length },
              ]
            : []),
        ...(access.areas.includes('coupons') ? [{ id: 'coupons' as const, label: 'Coupons' }] : []),
        ...(access.areas.includes('blog') ? [{ id: 'blog' as const, label: 'Blog' }] : []),
        ...(access.full ? [{ id: 'team' as const, label: 'Team' }] : []),
    ];

    return (
        <div className={styles.adminPage}>
            <div className={styles.adminHeader}>
                <div>
                    <h1 className={styles.adminTitle}>Control Plane</h1>
                    <div className={styles.adminBrand}>OpenLoft Admin</div>
                </div>
                {activeTab === 'fleet' && (
                    <div className={styles.adminActions}>
                        <Button variant="secondary" size="sm" onClick={handleScaleOut}>Test Scale Out</Button>
                        <Button variant="secondary" size="sm" onClick={handleScaleIn}>Test Scale In</Button>
                        <Button variant="secondary" size="sm" onClick={handleSync}>Sync Policy</Button>
                        <Button variant="danger" size="sm" onClick={() => setPendingRestart(true)}>Restart Fleet</Button>
                    </div>
                )}
            </div>

            <nav className={styles.tabBar} role="tablist" aria-label="Admin sections">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        className={activeTab === tab.id ? styles.tabBtnActive : styles.tabBtn}
                        onClick={() => {
                            setActiveTab(tab.id);
                            if (tab.id === 'blog') setBlogOpened(true);
                        }}
                    >
                        <span>{tab.label}</span>
                        {tab.count !== undefined && (
                            <span className={styles.tabBadge}>{tab.count}</span>
                        )}
                    </button>
                ))}
            </nav>

            {activeTab === 'analytics' && (
                <AdminAnalyticsTab
                    data={analytics}
                    range={analyticsRange}
                    loading={loading || analyticsLoading}
                    onRangeChange={handleRangeChange}
                    onRefresh={() => refreshAnalytics(analyticsRange)}
                />
            )}

            {activeTab === 'coupons' && <AdminCouponsTab member={!access.full} />}
            {activeTab === 'team' && <AdminTeamTab myEmail={user.email} />}

            {(blogOpened || activeTab === 'blog') && (
                <div hidden={activeTab !== 'blog'}>
                    <AdminBlogTab />
                </div>
            )}

            {activeTab === 'memory' && (
                <AdminMemoryTab
                    data={memoryAccounts}
                    loading={loading}
                    onRefresh={refreshMemoryAccounts}
                />
            )}

            {activeTab === 'fleet' && (
                <>
                    {/* Fleet Health Heatmap */}
                    <div className={styles.heatmapSection}>
                        <div className={styles.sectionTitle}>Fleet Health</div>
                        {loading ? (
                            <div className={styles.heatmapGrid}>
                                <SkeletonLoader variant="card" count={4} />
                            </div>
                        ) : health ? (
                            <div className={styles.heatmapGrid}>
                                <div className={styles.heatmapCard}>
                                    <div className={styles.heatmapValue}>{health.totalAgents}</div>
                                    <div className={styles.heatmapLabel}>Total</div>
                                </div>
                                <div className={`${styles.heatmapCard} ${styles.heatmapCardGreen}`}>
                                    <div className={`${styles.heatmapValue} ${styles.heatmapValueGreen}`}>
                                        {health.statusCounts.running}
                                    </div>
                                    <div className={styles.heatmapLabel}>Running</div>
                                </div>
                                <div className={styles.heatmapCard}>
                                    <div className={styles.heatmapValue}>{health.statusCounts.stopped}</div>
                                    <div className={styles.heatmapLabel}>Stopped</div>
                                </div>
                                <div className={`${styles.heatmapCard} ${styles.heatmapCardCoral}`}>
                                    <div className={`${styles.heatmapValue} ${styles.heatmapValueCoral}`}>
                                        {health.statusCounts.failed}
                                    </div>
                                    <div className={styles.heatmapLabel}>Failed</div>
                                </div>
                            </div>
                        ) : null}
                    </div>

                    {/* Agent Management */}
                    <div className={styles.heatmapSection}>
                        <div className={styles.sectionTitle}>All Agents ({agents.length})</div>
                        <div className={styles.tableScroll}>
                            <table className={styles.tenantTable}>
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Agent ID</th>
                                        <th>Tenant</th>
                                        <th>Type</th>
                                        <th>Provider</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {agents.map((a) => (
                                        <tr key={a.agentId}>
                                            <td>{a.name || '—'}</td>
                                            <td className={styles.cellMono}>{a.agentId}</td>
                                            <td className={styles.cellMono}>{a.tenantId}</td>
                                            <td>
                                                <span className={a.agentType === 'hermes' ? styles.typePillHermes : styles.typePillOpenClaw}>
                                                    {HARNESS_NAMES[a.agentType] ?? a.agentType}
                                                </span>
                                            </td>
                                            <td>{a.llmProvider}</td>
                                            <td>
                                                <span className={a.status === 'running'
                                                    ? styles.statusPillRunning
                                                    : a.status === 'failed'
                                                        ? styles.statusPillFailed
                                                        : styles.statusPillOther}>
                                                    {a.status}
                                                </span>
                                            </td>
                                            <td className={styles.actionCell}>
                                                {a.status === 'running' && (
                                                    <>
                                                        <Button variant="ghost" size="sm" onClick={() => handleAgentRestart(a.agentId)}>Restart</Button>
                                                        <Button variant="ghost" size="sm" onClick={() => handleAgentStop(a.agentId)}>Stop</Button>
                                                    </>
                                                )}
                                                <Button variant="danger" size="sm" onClick={() => { setPendingDeleteId(a.agentId); setPendingDeleteName(a.name || a.agentId); }}>Delete</Button>
                                            </td>
                                        </tr>
                                    ))}
                                    {agents.length === 0 && (
                                        <tr><td colSpan={7} className={styles.emptyCell}>No agents deployed</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Same data, card layout — see .cardStack */}
                        <div className={styles.cardStack}>
                            {agents.length === 0 ? (
                                <div className={styles.tableCardEmpty}>No agents deployed</div>
                            ) : agents.map((a) => (
                                <div key={a.agentId} className={styles.tableCard}>
                                    <div className={styles.tableCardHead}>
                                        <span className={styles.tableCardTitle}>{a.name || a.agentId}</span>
                                        <span className={a.status === 'running'
                                            ? styles.statusPillRunning
                                            : a.status === 'failed'
                                                ? styles.statusPillFailed
                                                : styles.statusPillOther}>
                                            {a.status}
                                        </span>
                                    </div>
                                    <div className={styles.tableCardFields}>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Agent ID</span>
                                            <span className={`${styles.cellMono} ${styles.tableCardValue}`}>{a.agentId}</span>
                                        </div>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Tenant</span>
                                            <span className={`${styles.cellMono} ${styles.tableCardValue}`}>{a.tenantId}</span>
                                        </div>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Type</span>
                                            <span className={styles.tableCardValue}>
                                                <span className={a.agentType === 'hermes' ? styles.typePillHermes : styles.typePillOpenClaw}>
                                                    {HARNESS_NAMES[a.agentType] ?? a.agentType}
                                                </span>
                                            </span>
                                        </div>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Provider</span>
                                            <span className={styles.tableCardValue}>{a.llmProvider}</span>
                                        </div>
                                    </div>
                                    <div className={styles.tableCardActions}>
                                        {a.status === 'running' && (
                                            <>
                                                <Button type="button" variant="ghost" size="sm" onClick={() => handleAgentRestart(a.agentId)}>Restart</Button>
                                                <Button type="button" variant="ghost" size="sm" onClick={() => handleAgentStop(a.agentId)}>Stop</Button>
                                            </>
                                        )}
                                        <Button type="button" variant="danger" size="sm" onClick={() => { setPendingDeleteId(a.agentId); setPendingDeleteName(a.name || a.agentId); }}>Delete</Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Registry Upload */}
                    <div className={styles.heatmapSection}>
                        <div className={styles.sectionTitle}>Skill Registry</div>
                        <div className={styles.uploadZone} onClick={() => fileRef.current?.click()}>
                            <div className={styles.uploadLabel}>Click to upload skill manifest (.zip / .json)</div>
                            <input
                                ref={fileRef}
                                type="file"
                                className={styles.uploadInput}
                                accept=".zip,.json"
                                onChange={handleUpload}
                            />
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'tenants' && (
                <>
                    {/* Tenant Management */}
                    <div className={styles.heatmapSection}>
                        <div className={styles.sectionTitle}>Tenants ({tenants.length})</div>
                        <div className={styles.tableScroll}>
                            <table className={styles.tenantTable}>
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Tier</th>
                                        <th>Tokens Used</th>
                                        <th>Compute (min)</th>
                                        <th>Created</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tenants.map((t) => (
                                        <tr key={t._id}>
                                            <td>{t.name}</td>
                                            <td>{t.subscriptionTier}</td>
                                            <td>{t.billing.tokenUsage.toLocaleString()}</td>
                                            <td>{t.billing.computeMinutes}</td>
                                            <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className={styles.cardStack}>
                            {tenants.length === 0 ? (
                                <div className={styles.tableCardEmpty}>No tenants</div>
                            ) : tenants.map((t) => (
                                <div key={t._id} className={styles.tableCard}>
                                    <div className={styles.tableCardHead}>
                                        <span className={styles.tableCardTitle}>{t.name}</span>
                                        <span className={`${styles.cellCaps} ${styles.statusPillOther}`}>{t.subscriptionTier}</span>
                                    </div>
                                    <div className={styles.tableCardFields}>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Tokens used</span>
                                            <span className={styles.tableCardValue}>{t.billing.tokenUsage.toLocaleString()}</span>
                                        </div>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Compute (min)</span>
                                            <span className={styles.tableCardValue}>{t.billing.computeMinutes}</span>
                                        </div>
                                        <div className={styles.tableCardField}>
                                            <span className={styles.tableCardLabel}>Created</span>
                                            <span className={styles.tableCardValue}>{new Date(t.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                </>
            )}

            {/* Both destructive guards share the typed-confirmation modal; the
                fleet restart was guarded by nothing at all, and agent delete
                used the unstyleable native confirm(). */}
            <ConfirmDestructiveAction
                open={pendingRestart}
                onClose={() => setPendingRestart(false)}
                onConfirm={handleRestart}
                title="Restart Fleet"
                confirmText="RESTART"
                loading={confirmBusy}
                description="All deployed agents restart. Runs in flight are interrupted; memory is not touched."
            />
            <ConfirmDestructiveAction
                open={pendingDeleteId !== null}
                onClose={() => { setPendingDeleteId(null); setPendingDeleteName(''); }}
                onConfirm={() => pendingDeleteId && handleAgentDelete(pendingDeleteId)}
                title="Delete agent"
                confirmText={pendingDeleteName}
                loading={confirmBusy}
                description={pendingDeleteName ? `This permanently removes ${pendingDeleteName}, its containers and its logs. Its memory records stay with the tenant.` : undefined}
            />
        </div>
    );
}
