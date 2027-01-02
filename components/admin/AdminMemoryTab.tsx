'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  adminGetTenantMemoryConnections,
  adminPauseMemoryAccount,
  adminResumeMemoryAccount,
  adminRevokeTenantMemoryConnection,
  adminUpdateTenantPlan,
  type IAdminMemoryAccount,
  type IAdminMemoryAccountsResponse,
  type IAdminMemoryConnection,
} from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import ConfirmDestructiveAction from '@/components/dashboard/ConfirmDestructiveAction';
import styles from './Admin.module.css';

interface AdminMemoryTabProps {
  data: IAdminMemoryAccountsResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

const TIER_OPTIONS = [
  { value: 'free', label: 'Free ($5 starter)' },
  { value: 'pro', label: 'Pro ($19/mo)' },
  { value: 'scale', label: 'Scale ($199/mo)' },
  { value: 'custom', label: 'Custom (Admin quotas)' },
  { value: 'hobby', label: 'Legacy: Hobby' },
  { value: 'enterprise', label: 'Legacy: Enterprise' },
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatUsd(val: number): string {
  if (!Number.isFinite(val)) return '$0.00';
  return `$${val.toFixed(2)}`;
}

function errorMessage(err: unknown, fallback: string): string {
  const maybe = err as { response?: { data?: { error?: unknown } } } | null;
  const msg = maybe?.response?.data?.error;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
}

export default function AdminMemoryTab({ data, loading, onRefresh }: AdminMemoryTabProps) {
  const { toast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'unprovisioned'>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');

  // Manage Account modal state
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [connections, setConnections] = useState<IAdminMemoryConnection[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [connectionsDegraded, setConnectionsDegraded] = useState(false);

  // Plan / credit edit state
  const [planTier, setPlanTier] = useState('free');
  const [creditBalance, setCreditBalance] = useState('0');
  const [creditCap, setCreditCap] = useState('5');
  const [monthlyWriteLimit, setMonthlyWriteLimit] = useState('');
  const [monthlyReadLimit, setMonthlyReadLimit] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  // Pause / resume state
  const [pauseReason, setPauseReason] = useState('');
  const [pauseConfirmOpen, setPauseConfirmOpen] = useState(false);
  const [pauseBusy, setPauseBusy] = useState(false);

  // Key revoke confirmation state
  const [pendingRevokeKey, setPendingRevokeKey] = useState<IAdminMemoryConnection | null>(null);
  const [revokeBusy, setRevokeBusy] = useState(false);

  const accounts = useMemo(() => data?.accounts ?? [], [data]);
  const summary = data?.summary ?? null;

  const selectedAccount: IAdminMemoryAccount | null = useMemo(
    () => accounts.find((a) => a.tenantId === selectedTenantId) ?? null,
    [accounts, selectedTenantId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (statusFilter === 'paused' && !a.memoryPaused) return false;
      if (statusFilter === 'active' && (a.memoryPaused || !a.provisioned)) return false;
      if (statusFilter === 'unprovisioned' && a.provisioned) return false;
      if (tierFilter !== 'all' && a.subscriptionTier !== tierFilter) return false;
      if (q) {
        const hay = `${a.name} ${a.tenantId} ${a.emails.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accounts, query, statusFilter, tierFilter]);

  const loadConnections = useCallback(
    async (tenantId: string) => {
      setConnectionsLoading(true);
      try {
        const res = await adminGetTenantMemoryConnections(tenantId);
        setConnections(res.results);
        setConnectionsDegraded(res.substrateDegraded);
      } catch {
        toast('Failed to load memory API keys for tenant', 'error');
        setConnections([]);
      } finally {
        setConnectionsLoading(false);
      }
    },
    [toast],
  );

  const openManage = (acct: IAdminMemoryAccount) => {
    setSelectedTenantId(acct.tenantId);
    setPlanTier(acct.subscriptionTier);
    setCreditBalance(String(acct.creditBalance));
    setCreditCap(String(acct.creditCap));
    setMonthlyWriteLimit(acct.monthlyWriteLimit != null ? String(acct.monthlyWriteLimit) : '');
    setMonthlyReadLimit(acct.monthlyReadLimit != null ? String(acct.monthlyReadLimit) : '');
    setPauseReason(acct.memoryPausedReason ?? '');
  };

  useEffect(() => {
    if (!selectedTenantId) return;
    loadConnections(selectedTenantId);
  }, [selectedTenantId, loadConnections]);

  const included = data?.planCredits?.[planTier];

  /** Shows what the plan brings. It never lowers what they have. */
  const fillPlanCredits = (amount: number) => {
    setCreditCap(String(amount));
    if (planTier !== 'free') setCreditBalance((now) => String(Math.max(Number(now) || 0, amount)));
  };

  const changeTier = (tier: string) => {
    if (!selectedAccount) return;
    setPlanTier(tier);
    const credits = data?.planCredits?.[tier];
    const same = tier === selectedAccount.subscriptionTier || credits === undefined;
    setCreditCap(String(same ? selectedAccount.creditCap : credits));
    setCreditBalance(
      String(same || tier === 'free' ? selectedAccount.creditBalance : Math.max(selectedAccount.creditBalance, credits)),
    );
  };

  const handleSavePlan = async () => {
    if (!selectedAccount) return;
    const bal = Number(creditBalance);
    const cap = Number(creditCap);
    if (!Number.isFinite(bal) || bal < 0 || !Number.isFinite(cap) || cap < 0) {
      toast('Credit balance and cap must be non-negative numbers', 'error');
      return;
    }
    const writeLim = monthlyWriteLimit.trim() === '' ? null : Math.floor(Number(monthlyWriteLimit));
    const readLim = monthlyReadLimit.trim() === '' ? null : Math.floor(Number(monthlyReadLimit));
    if (
      (writeLim !== null && (!Number.isFinite(writeLim) || writeLim < 0)) ||
      (readLim !== null && (!Number.isFinite(readLim) || readLim < 0))
    ) {
      toast('Monthly quota overrides must be blank (plan default) or non-negative integers', 'error');
      return;
    }
    /* Only what was changed. The balance moves while this is open, and sending
       the old one back would undo what they spent. */
    const payload: Parameters<typeof adminUpdateTenantPlan>[1] = {};
    if (planTier !== selectedAccount.subscriptionTier) {
      payload.subscriptionTier = planTier;
      /* The amounts on screen are already the new plan's. */
      if (included !== undefined) payload.syncCapToTier = false;
    }
    if (bal !== selectedAccount.creditBalance) payload.creditBalance = bal;
    if (cap !== selectedAccount.creditCap) payload.creditCap = cap;
    const prevWriteLim = selectedAccount.monthlyWriteLimit ?? null;
    const prevReadLim = selectedAccount.monthlyReadLimit ?? null;
    if (writeLim !== prevWriteLim) payload.monthlyWriteLimit = writeLim;
    if (readLim !== prevReadLim) payload.monthlyReadLimit = readLim;
    if (Object.keys(payload).length === 0) {
      toast('Nothing has changed', 'info');
      return;
    }

    setSavingPlan(true);
    try {
      await adminUpdateTenantPlan(selectedAccount.tenantId, payload);
      toast(`Updated plan and credits for ${selectedAccount.name}`, 'success');
      onRefresh();
    } catch (err: unknown) {
      toast(errorMessage(err, 'Failed to update tenant plan'), 'error');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleConfirmPause = async () => {
    if (!selectedAccount) return;
    setPauseBusy(true);
    try {
      await adminPauseMemoryAccount(selectedAccount.tenantId, pauseReason.trim() || undefined);
      toast(`Paused memory access for ${selectedAccount.name}`, 'success');
      setPauseConfirmOpen(false);
      onRefresh();
    } catch (err: unknown) {
      toast(errorMessage(err, 'Failed to pause memory access'), 'error');
    } finally {
      setPauseBusy(false);
    }
  };

  const handleResume = async () => {
    if (!selectedAccount) return;
    setPauseBusy(true);
    try {
      await adminResumeMemoryAccount(selectedAccount.tenantId);
      toast(`Resumed memory access for ${selectedAccount.name}`, 'success');
      setPauseReason('');
      onRefresh();
    } catch (err: unknown) {
      toast(errorMessage(err, 'Failed to resume memory access'), 'error');
    } finally {
      setPauseBusy(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!selectedAccount || !pendingRevokeKey) return;
    setRevokeBusy(true);
    try {
      await adminRevokeTenantMemoryConnection(selectedAccount.tenantId, pendingRevokeKey.keyId);
      toast(`Revoked key ${pendingRevokeKey.label}`, 'success');
      setPendingRevokeKey(null);
      await loadConnections(selectedAccount.tenantId);
      onRefresh();
    } catch (err: unknown) {
      toast(errorMessage(err, 'Failed to revoke memory key'), 'error');
    } finally {
      setRevokeBusy(false);
    }
  };

  return (
    <div className={styles.tabPanel}>
      {/* Fleet Memory KPIs */}
      <div className={styles.heatmapSection}>
        <div className={styles.toolbarRow}>
          <div className={styles.sectionTitle}>Memory Service Fleet</div>
          <Button type="button" variant="secondary" size="sm" onClick={onRefresh}>
            Refresh
          </Button>
        </div>

        {summary?.substrateDegraded && (
          <div className={styles.warningBanner} role="status">
            Memory substrate summary is currently degraded — record/turn counts may be incomplete.
            Account pause, key revocation, and plan controls remain available.
          </div>
        )}

        {loading && !summary ? (
          <div className={styles.heatmapGrid}>
            <SkeletonLoader variant="card" count={4} />
          </div>
        ) : summary ? (
          <div className={styles.heatmapGrid}>
            <div className={styles.heatmapCard}>
              <div className={styles.heatmapValue}>{summary.provisionedAccounts}</div>
              <div className={styles.heatmapLabel}>Provisioned</div>
              <div className={styles.kpiSub}>
                of {summary.totalAccounts} accounts · {summary.activeLast7d} active 7d
              </div>
            </div>
            <div
              className={`${styles.heatmapCard} ${
                summary.pausedAccounts > 0 ? styles.heatmapCardCoral : styles.heatmapCardGreen
              }`}
            >
              <div
                className={`${styles.heatmapValue} ${
                  summary.pausedAccounts > 0 ? styles.heatmapValueCoral : styles.heatmapValueGreen
                }`}
              >
                {summary.totalActiveKeys}
              </div>
              <div className={styles.heatmapLabel}>Active API Keys</div>
              <div className={styles.kpiSub}>
                {summary.pausedAccounts} account{summary.pausedAccounts === 1 ? '' : 's'} paused
              </div>
            </div>
            <div className={styles.heatmapCard}>
              <div className={styles.heatmapValue}>{summary.totalRecords.toLocaleString()}</div>
              <div className={styles.heatmapLabel}>Memory Records</div>
              <div className={styles.kpiSub}>
                {summary.totalActiveRecords.toLocaleString()} active ·{' '}
                {summary.totalTurns.toLocaleString()} turns
              </div>
            </div>
            <div className={styles.heatmapCard}>
              <div className={styles.heatmapValue}>{formatUsd(summary.memorySpend30dUsd)}</div>
              <div className={styles.heatmapLabel}>30d Extraction Spend</div>
              <div className={styles.kpiSub}>Shared memory substrate</div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <div className={styles.filterBar}>
        <div className={styles.filterSearch}>
          <Input
            aria-label="Search memory accounts"
            placeholder="Search by tenant name, ID, or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className={styles.filterSelect}>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'paused', label: 'Paused' },
              { value: 'unprovisioned', label: 'Unprovisioned' },
            ]}
          />
        </div>
        <div className={styles.filterSelect}>
          <Select
            aria-label="Filter by tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Tiers' },
              { value: 'free', label: 'Free' },
              { value: 'pro', label: 'Pro ($19)' },
              { value: 'scale', label: 'Scale ($199)' },
              { value: 'custom', label: 'Custom' },
              { value: 'hobby', label: 'Legacy: Hobby' },
              { value: 'enterprise', label: 'Legacy: Enterprise' },
            ]}
          />
        </div>
      </div>

      {/* Accounts Table (Desktop) */}
      <div className={styles.heatmapSection}>
        <div className={styles.sectionTitle}>Memory Accounts ({filtered.length})</div>
        <div className={styles.tableScroll}>
          <table className={styles.tenantTable}>
            <thead>
              <tr>
                <th>Account</th>
                <th>Plan &amp; Credits</th>
                <th>Memory Usage</th>
                <th>API Keys</th>
                <th>Last Active</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((acct) => (
                <tr key={acct.tenantId}>
                  <td>
                    <div className={styles.accountName}>{acct.name}</div>
                    <div className={styles.accountSub}>
                      {acct.emails[0] || 'No email'}
                      {acct.emails.length > 1 ? ` +${acct.emails.length - 1}` : ''}
                    </div>
                    <div className={styles.cellMono}>{acct.tenantId}</div>
                  </td>
                  <td>
                    <div className={styles.cellCaps}>
                      {acct.canonicalTier ?? acct.subscriptionTier}{' '}
                      <span className={styles.accountSub}>
                        · {acct.memoryLlmMode === 'byok' ? `BYOK (${acct.memoryLlmProvider ?? 'custom'})` : 'Platform'}
                      </span>
                    </div>
                    <div className={styles.accountSub}>
                      {formatUsd(acct.creditBalance)} / {formatUsd(acct.creditCap)}
                    </div>
                  </td>
                  <td>
                    <div>
                      {acct.activeRecords.toLocaleString()} records · {acct.turns.toLocaleString()}{' '}
                      turns
                    </div>
                    <div className={styles.accountSub}>
                      Month: {(acct.monthlyWrites ?? 0).toLocaleString()}w / {(acct.monthlyReads ?? 0).toLocaleString()}r · 30d: {formatUsd(acct.memorySpend30dUsd)}
                    </div>
                  </td>
                  <td>
                    {acct.activeKeys} active
                    {acct.totalKeys > acct.activeKeys ? (
                      <span className={styles.accountSub}> / {acct.totalKeys} total</span>
                    ) : null}
                  </td>
                  <td>{formatDate(acct.lastMemoryActivityAt)}</td>
                  <td>
                    <span
                      className={
                        acct.memoryPaused
                          ? styles.statusPillFailed
                          : acct.provisioned
                            ? styles.statusPillRunning
                            : styles.statusPillOther
                      }
                    >
                      {acct.memoryPaused
                        ? 'Paused'
                        : acct.provisioned
                          ? 'Active'
                          : 'Unprovisioned'}
                    </span>
                  </td>
                  <td className={styles.actionCell}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openManage(acct)}
                    >
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    No matching memory accounts
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Stack (mirrors table above below 900px) */}
        <div className={styles.cardStack}>
          {filtered.length === 0 ? (
            <div className={styles.tableCardEmpty}>No matching memory accounts</div>
          ) : (
            filtered.map((acct) => (
              <div key={acct.tenantId} className={styles.tableCard}>
                <div className={styles.tableCardHead}>
                  <span className={styles.tableCardTitle}>{acct.name}</span>
                  <span
                    className={
                      acct.memoryPaused
                        ? styles.statusPillFailed
                        : acct.provisioned
                          ? styles.statusPillRunning
                          : styles.statusPillOther
                    }
                  >
                    {acct.memoryPaused
                      ? 'Paused'
                      : acct.provisioned
                        ? 'Active'
                        : 'Unprovisioned'}
                  </span>
                </div>
                <div className={styles.tableCardFields}>
                  <div className={styles.tableCardField}>
                    <span className={styles.tableCardLabel}>Tenant ID</span>
                    <span className={`${styles.cellMono} ${styles.tableCardValue}`}>
                      {acct.tenantId}
                    </span>
                  </div>
                  <div className={styles.tableCardField}>
                    <span className={styles.tableCardLabel}>Email</span>
                    <span className={styles.tableCardValue}>{acct.emails[0] || '—'}</span>
                  </div>
                  <div className={styles.tableCardField}>
                    <span className={styles.tableCardLabel}>Plan / Credits</span>
                    <span className={styles.tableCardValue}>
                      {acct.subscriptionTier} ({formatUsd(acct.creditBalance)} /{' '}
                      {formatUsd(acct.creditCap)})
                    </span>
                  </div>
                  <div className={styles.tableCardField}>
                    <span className={styles.tableCardLabel}>Usage</span>
                    <span className={styles.tableCardValue}>
                      {acct.activeRecords} rec · {acct.turns} turns · {acct.activeKeys} keys
                    </span>
                  </div>
                  <div className={styles.tableCardField}>
                    <span className={styles.tableCardLabel}>Last Active</span>
                    <span className={styles.tableCardValue}>
                      {formatDate(acct.lastMemoryActivityAt)}
                    </span>
                  </div>
                </div>
                <div className={styles.tableCardActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openManage(acct)}
                  >
                    Manage Account
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Manage Memory Account Modal */}
      <Modal
        open={selectedAccount !== null}
        onClose={() => setSelectedTenantId(null)}
        title={selectedAccount ? `Manage Memory — ${selectedAccount.name}` : 'Manage Memory'}
        width={680}
      >
        {selectedAccount && (
          <div className={styles.modalSections}>
            <div className={styles.modalMetaRow}>
              <span className={styles.cellMono}>{selectedAccount.tenantId}</span>
              <span>{selectedAccount.emails.join(', ') || 'No linked email'}</span>
            </div>

            {/* Section 1: Pause / Resume Memory Access */}
            <section className={styles.modalSection}>
              <h3 className={styles.modalSectionTitle}>Memory Access Control</h3>
              <p className={styles.modalHint}>
                Pausing blocks both dashboard JWT requests and external <code>nmafc_</code> API
                keys immediately with HTTP 403 (<code>memory_paused</code>).
              </p>
              {selectedAccount.memoryPaused ? (
                <div className={styles.pausedBox}>
                  <div>
                    <strong>Paused</strong>
                    {selectedAccount.memoryPausedAt
                      ? ` since ${formatDate(selectedAccount.memoryPausedAt)}`
                      : ''}
                    {selectedAccount.memoryPausedReason
                      ? ` — ${selectedAccount.memoryPausedReason}`
                      : ''}
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={pauseBusy}
                    onClick={handleResume}
                  >
                    Resume Memory Access
                  </Button>
                </div>
              ) : (
                <div className={styles.pauseControls}>
                  <Input
                    label="Pause Reason (Optional)"
                    placeholder="e.g. Abuse review or billing hold"
                    value={pauseReason}
                    onChange={(e) => setPauseReason(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setPauseConfirmOpen(true)}
                  >
                    Pause Memory Access
                  </Button>
                </div>
              )}
            </section>

            {/* Section 2: Plan & Credits */}
            <section className={styles.modalSection}>
              <h3 className={styles.modalSectionTitle}>Plan &amp; Credits</h3>
              <div className={styles.planGrid}>
                <Select
                  label="Subscription Tier"
                  value={planTier}
                  onChange={(e) => changeTier(e.target.value)}
                  options={TIER_OPTIONS}
                />
                <Input
                  label="Credit Balance ($)"
                  type="number"
                  step="0.01"
                  min="0"
                  value={creditBalance}
                  onChange={(e) => setCreditBalance(e.target.value)}
                />
                <Input
                  label="Credit Cap ($)"
                  type="number"
                  step="0.01"
                  min="0"
                  value={creditCap}
                  onChange={(e) => setCreditCap(e.target.value)}
                />
                <Input
                  label="Monthly Write Cap (blank = plan default)"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Plan default"
                  value={monthlyWriteLimit}
                  onChange={(e) => setMonthlyWriteLimit(e.target.value)}
                />
                <Input
                  label="Monthly Read Cap (blank = plan default)"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Plan default"
                  value={monthlyReadLimit}
                  onChange={(e) => setMonthlyReadLimit(e.target.value)}
                />
              </div>
              <div className={styles.modalSectionFooter}>
                {included !== undefined && Number(creditCap) !== included && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => fillPlanCredits(included)}>
                    Use the plan’s ${included}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={savingPlan}
                  onClick={handleSavePlan}
                >
                  Save Plan &amp; Credits
                </Button>
              </div>
            </section>

            {/* Section 3: Memory API Keys */}
            <section className={styles.modalSection}>
              <div className={styles.modalSectionHead}>
                <h3 className={styles.modalSectionTitle}>
                  Memory API Keys ({connections.filter((c) => !c.revokedAt).length} active)
                </h3>
                {connectionsDegraded && (
                  <span className={styles.statusPillOther}>Live last-used unavailable</span>
                )}
              </div>
              {connectionsLoading ? (
                <SkeletonLoader variant="card" count={2} />
              ) : connections.length === 0 ? (
                <div className={styles.emptyCell}>No memory API keys minted for this account</div>
              ) : (
                <div className={styles.keyList}>
                  {connections.map((conn) => (
                    <div key={conn.keyId} className={styles.keyRow}>
                      <div className={styles.keyInfo}>
                        <div className={styles.keyTitleRow}>
                          <strong>{conn.label}</strong>
                          <span
                            className={
                              conn.revokedAt ? styles.couponPillInactive : styles.couponPillActive
                            }
                          >
                            {conn.revokedAt ? 'Revoked' : 'Active'}
                          </span>
                        </div>
                        <div className={styles.keyMeta}>
                          <span className={styles.cellMono}>{conn.keyPrefix}</span>
                          <span>Scopes: {conn.scopes.join(', ')}</span>
                          <span>Created: {formatDate(conn.createdAt)}</span>
                          <span>Last used: {formatDate(conn.lastUsedAt)}</span>
                        </div>
                      </div>
                      {!conn.revokedAt && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => setPendingRevokeKey(conn)}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Modal>

      {/* Typed confirmation for Pause Memory Access */}
      <ConfirmDestructiveAction
        open={pauseConfirmOpen && selectedAccount !== null}
        onClose={() => setPauseConfirmOpen(false)}
        onConfirm={handleConfirmPause}
        title="Pause Memory Access"
        confirmText={selectedAccount?.tenantId ?? 'PAUSE'}
        loading={pauseBusy}
        description={
          selectedAccount
            ? `This immediately blocks all memory reads, writes, MCP tools, and API keys for ${selectedAccount.name} (${selectedAccount.tenantId}). Their stored memories are preserved and you can resume access at any time.`
            : undefined
        }
      />

      {/* Typed confirmation for Revoking an API Key */}
      <ConfirmDestructiveAction
        open={pendingRevokeKey !== null}
        onClose={() => setPendingRevokeKey(null)}
        onConfirm={handleConfirmRevoke}
        title="Revoke Memory API Key"
        confirmText={pendingRevokeKey?.keyId ?? 'REVOKE'}
        loading={revokeBusy}
        description={
          pendingRevokeKey
            ? `Any client using "${pendingRevokeKey.label}" (${pendingRevokeKey.keyPrefix}) will immediately receive 401 Unauthorized.`
            : undefined
        }
      />
    </div>
  );
}
