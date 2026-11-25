'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteMemoryLlmConfig,
  getMemoryLlmConfig,
  listMemoryLlmModels,
  testMemoryLlmConfig,
  updateMemoryLlmConfig,
  type ILlmModelCatalogResponse,
  type ILlmModelItem,
  type IMemoryLlmConfig,
  type IMemoryLlmTestResult,
} from '@/lib/api';
import { memoryErrorMessage } from '@/components/memory/memoryFormat';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import ConfirmDestructiveAction from '@/components/dashboard/ConfirmDestructiveAction';
import { useToast } from '@/components/ui/Toast';
import styles from './Settings.module.css';

function formatContext(ctx: number | null): string | null {
  if (!ctx || ctx <= 0) return null;
  if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(1).replace(/\.0$/, '')}M ctx`;
  if (ctx >= 1_000) return `${Math.round(ctx / 1_000)}K ctx`;
  return `${ctx} ctx`;
}

function formatPricing(pricing?: ILlmModelItem['pricing']): string | null {
  if (!pricing) return null;
  const { inputPerMillion, outputPerMillion } = pricing;
  if (inputPerMillion === null && outputPerMillion === null) return null;
  if (inputPerMillion === 0 && outputPerMillion === 0) return '$0 / 1M';
  const i = inputPerMillion != null ? `$${inputPerMillion.toFixed(2)}` : '—';
  const o = outputPerMillion != null ? `$${outputPerMillion.toFixed(2)}` : '—';
  return `${i} / ${o}`;
}

export default function MemorySettingsPage() {
  const { toast } = useToast();

  const [config, setConfig] = useState<IMemoryLlmConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<'platform' | 'byok'>('platform');
  const [provider, setProvider] = useState('openai');
  const [selectedModel, setSelectedModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  // Dynamic live model catalog state
  const [catalog, setCatalog] = useState<ILlmModelCatalogResponse | null>(null);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelSearch, setModelSearch] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [toolsOnly, setToolsOnly] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<IMemoryLlmTestResult | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const catalogReqId = useRef(0);

  const fetchModels = useCallback(
    async (targetProvider: string, opts?: { keyOverride?: string; refresh?: boolean }) => {
      const reqId = ++catalogReqId.current;
      setModelsLoading(true);
      try {
        const res = await listMemoryLlmModels({
          provider: targetProvider,
          apiKey: opts?.keyOverride?.trim() || undefined,
          refresh: opts?.refresh,
        });
        if (catalogReqId.current !== reqId) return;
        setCatalog(res);
      } catch {
        if (catalogReqId.current !== reqId) return;
        setCatalog(null);
      } finally {
        if (catalogReqId.current === reqId) {
          setModelsLoading(false);
        }
      }
    },
    [],
  );

  const applyLoaded = useCallback((data: IMemoryLlmConfig) => {
    setConfig(data);
    setMode(data.mode);
    const chosenProvider =
      data.provider && data.supportedProviders.some((p) => p.id === data.provider)
        ? data.provider
        : data.supportedProviders[0]?.id ?? 'openai';
    setProvider(chosenProvider);

    const provMeta = data.supportedProviders.find((p) => p.id === chosenProvider);
    setSelectedModel(data.model ?? provMeta?.defaultModel ?? 'gpt-4o-mini');
    setApiKey('');
    setTestResult(null);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getMemoryLlmConfig();
      applyLoaded(data);
    } catch (err) {
      setLoadError(memoryErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applyLoaded]);

  useEffect(() => {
    load();
  }, [load]);

  // Fetch live provider models whenever BYOK mode is active and provider changes
  useEffect(() => {
    if (!config || mode !== 'byok') return;
    setFreeOnly(false);
    setToolsOnly(false);
    setModelSearch('');
    void fetchModels(provider);
  }, [config, mode, provider, fetchModels]);

  // Debounced auto-fetch when the user pastes an API key for a key-required provider
  useEffect(() => {
    if (!config || mode !== 'byok' || provider === 'openrouter') return;
    const trimmed = apiKey.trim();
    if (trimmed.length < 16) return;
    const id = window.setTimeout(() => {
      void fetchModels(provider, { keyOverride: trimmed });
    }, 600);
    return () => window.clearTimeout(id);
  }, [config, mode, provider, apiKey, fetchModels]);

  const providerMeta = useMemo(
    () => config?.supportedProviders.find((p) => p.id === provider) ?? null,
    [config, provider],
  );

  const canReuseSavedKey = Boolean(
    config?.hasSavedKey && config.provider === provider,
  );

  const availableModels: ILlmModelItem[] = useMemo(() => {
    if (catalog && catalog.provider === provider && catalog.models.length > 0) {
      return catalog.models;
    }
    return (providerMeta?.models ?? []).map((id) => ({
      id,
      name: id,
      provider,
      isFree: provider === 'openrouter' && (id.endsWith(':free') || id === 'openrouter/free'),
      supportsTools: null,
      contextLength: null,
    }));
  }, [catalog, provider, providerMeta]);

  const hasToolMetadata = useMemo(
    () => availableModels.some((m) => m.supportsTools !== null),
    [availableModels],
  );

  const freeCount = useMemo(
    () => availableModels.filter((m) => m.isFree).length,
    [availableModels],
  );

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return availableModels.filter((m) => {
      if (freeOnly && !m.isFree) return false;
      if (toolsOnly && m.supportsTools !== true) return false;
      if (q) {
        const hay = `${m.id} ${m.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [availableModels, modelSearch, freeOnly, toolsOnly]);

  const effectiveModel = selectedModel.trim();

  const handleProviderChange = (nextProvider: string) => {
    setProvider(nextProvider);
    const meta = config?.supportedProviders.find((p) => p.id === nextProvider);
    setSelectedModel(meta?.defaultModel ?? '');
    setCatalog(null);
    setTestResult(null);
  };

  const handleTest = async () => {
    if (!effectiveModel) {
      toast('Select or enter a model ID before testing.', 'error');
      return;
    }
    if (!apiKey.trim() && !canReuseSavedKey) {
      toast('Paste an API key to test this provider.', 'error');
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testMemoryLlmConfig({
        provider,
        model: effectiveModel,
        apiKey: apiKey.trim() || undefined,
      });
      setTestResult(res);
      if (res.ok) {
        toast(`Verified ${provider}/${effectiveModel} (${res.latencyMs}ms)`, 'success');
      } else {
        toast(res.error ?? 'Provider key verification failed', 'error');
      }
    } catch (err) {
      const msg = memoryErrorMessage(err);
      setTestResult({
        ok: false,
        provider,
        model: effectiveModel,
        error: msg,
        latencyMs: 0,
      });
      toast(msg, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (mode === 'platform') {
        await updateMemoryLlmConfig({ mode: 'platform' });
        toast('Switched Memory Service to OpenLoft Platform Credits', 'success');
        await load();
        return;
      }

      if (!effectiveModel) {
        toast('Select or enter a model ID.', 'error');
        return;
      }
      if (!apiKey.trim() && !canReuseSavedKey) {
        toast('Enter an API key for this provider.', 'error');
        return;
      }

      await updateMemoryLlmConfig({
        mode: 'byok',
        provider,
        model: effectiveModel,
        apiKey: apiKey.trim() || undefined,
      });
      toast(`Saved BYOK extraction model (${provider}/${effectiveModel})`, 'success');
      await load();
    } catch (err) {
      toast(memoryErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteKey = async () => {
    setDeleting(true);
    try {
      await deleteMemoryLlmConfig();
      toast('Removed BYOK key and reverted to Platform Credits', 'success');
      setDeleteOpen(false);
      await load();
    } catch (err) {
      toast(memoryErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.wrap}>
        <Card>
          <SkeletonLoader variant="text-short" />
          <SkeletonLoader variant="card" count={2} />
        </Card>
      </div>
    );
  }

  if (loadError || !config) {
    return (
      <div className={styles.wrap}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Memory Settings</h1>
          </div>
        </header>
        <div className={styles.errorBox} role="alert">
          <AlertTriangle size={18} aria-hidden />
          <span>{loadError ?? 'Failed to load Memory LLM settings.'}</span>
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const providerOptions = config.supportedProviders.map((p) => ({
    value: p.id,
    label: p.label,
  }));

  const isLiveCatalog = catalog?.provider === provider && (catalog.source === 'live' || catalog.source === 'account');

  return (
    <div className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Memory Settings</h1>
          <p className={styles.subtitle}>
            Choose whether memory fact extraction runs on OpenLoft platform credits or your own LLM
            provider API key (BYOK).
          </p>
        </div>
      </header>

      <div className={styles.modeGrid} role="radiogroup" aria-label="Memory LLM billing mode">
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'platform'}
          className={mode === 'platform' ? styles.modeCardActive : styles.modeCard}
          onClick={() => {
            setMode('platform');
            setTestResult(null);
          }}
        >
          <div className={styles.modeHead}>
            <span className={styles.modeTitle}>
              <Sparkles size={16} aria-hidden />
              Platform Credits
            </span>
            <span className={mode === 'platform' ? styles.modeBadgeActive : styles.modeBadge}>
              {config.mode === 'platform' ? 'Active' : 'Managed'}
            </span>
          </div>
          <p className={styles.modeDesc}>
            Zero setup. Uses OpenLoft&apos;s managed model (<code>{config.platformDefaultModel}</code>)
            billed at provider cost + 35% from your credit balance.
          </p>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={mode === 'byok'}
          className={mode === 'byok' ? styles.modeCardActive : styles.modeCard}
          onClick={() => {
            setMode('byok');
            setTestResult(null);
          }}
        >
          <div className={styles.modeHead}>
            <span className={styles.modeTitle}>
              <KeyRound size={16} aria-hidden />
              Bring Your Own Key (BYOK)
            </span>
            <span className={mode === 'byok' ? styles.modeBadgeActive : styles.modeBadge}>
              {config.mode === 'byok' ? 'Active' : '$0 Credit Debit'}
            </span>
          </div>
          <p className={styles.modeDesc}>
            Supply your own OpenAI, Google Gemini, Anthropic, OpenRouter (including free models),
            Groq, DeepSeek, xAI, or Mistral key. $0 OpenLoft credits debited; bounded by your
            plan&apos;s monthly operation quota.
          </p>
        </button>
      </div>

      {mode === 'platform' ? (
        <Card>
          <h2 className={styles.sectionTitle}>Managed Platform Extraction</h2>
          <p className={styles.sectionHint}>
            Writes (<code>/chat</code>, <code>/remember</code>, OpenAI completions, and MCP{' '}
            <code>memory_remember</code>) draw from your OpenLoft credit balance at transparent
            cost-plus rates. Reads (<code>/recall</code>, <code>/records/search</code>) cost $0 in
            token credits.
          </p>
          <div className={styles.actionsRow}>
            <Link href="/dashboard/billing" className="btn-secondary">
              View credits &amp; quotas
            </Link>
            <Button
              type="button"
              variant="primary"
              loading={saving}
              disabled={config.mode === 'platform'}
              onClick={handleSave}
            >
              {config.mode === 'platform' ? 'Currently Active' : 'Switch to Platform Credits'}
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <h2 className={styles.sectionTitle}>BYOK Provider Configuration</h2>
          <p className={styles.sectionHint}>
            Your API key is encrypted inside HashiCorp Vault, never stored in MongoDB, and never
            returned to the browser after saving. Live models are fetched directly from the
            provider&apos;s API.
          </p>

          <div className={styles.formGrid}>
            <Select
              label="LLM Provider"
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value)}
              options={providerOptions}
            />

            <div className={styles.fieldGroup}>
              <label htmlFor="byok-api-key" className={styles.fieldLabel}>
                {providerMeta?.label ?? provider} API Key
              </label>
              <div className={styles.keyRow}>
                <input
                  id="byok-api-key"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  className={styles.keyInput}
                  placeholder={
                    canReuseSavedKey
                      ? `Leave blank to keep saved key (••••${config.keyLast4})`
                      : providerMeta?.keyPlaceholder ?? 'Paste provider API key'
                  }
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setTestResult(null);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                >
                  {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </Button>
              </div>
              {canReuseSavedKey && (
                <div className={styles.savedChip}>
                  <ShieldCheck size={14} aria-hidden />
                  Saved in Vault: ••••{config.keyLast4}
                </div>
              )}
            </div>

            {/* Dynamic Live Model Picker */}
            <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
              <div className={styles.catalogBox}>
                <div className={styles.catalogHeader}>
                  <div className={styles.catalogMeta}>
                    <span className={isLiveCatalog ? styles.sourcePillLive : styles.sourcePillFallback}>
                      {modelsLoading
                        ? 'Loading…'
                        : catalog?.source === 'account'
                          ? 'Live from your key'
                          : catalog?.source === 'live'
                            ? `Live from ${providerMeta?.label ?? provider}`
                            : 'Default list'}
                    </span>
                    <span>
                      {availableModels.length} model{availableModels.length === 1 ? '' : 's'}
                      {freeCount > 0 ? ` (${freeCount} free)` : ''}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    icon={<RefreshCw size={13} />}
                    loading={modelsLoading}
                    onClick={() =>
                      void fetchModels(provider, {
                        keyOverride: apiKey.trim() || undefined,
                        refresh: true,
                      })
                    }
                  >
                    Refresh models
                  </Button>
                </div>

                {catalog?.warning && (
                  <p className={styles.catalogWarning} role="status">
                    {catalog.warning}
                  </p>
                )}

                <div className={styles.catalogControls}>
                  <input
                    type="search"
                    aria-label="Search provider models"
                    placeholder={`Search ${providerMeta?.label ?? provider} models (e.g. free, flash, mini, claude)…`}
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    className={styles.searchInput}
                  />
                  <div className={styles.filterGroup} role="group" aria-label="Filter models">
                    <button
                      type="button"
                      className={!freeOnly && !toolsOnly ? styles.filterChipActive : styles.filterChip}
                      onClick={() => {
                        setFreeOnly(false);
                        setToolsOnly(false);
                      }}
                    >
                      All ({availableModels.length})
                    </button>
                    {freeCount > 0 && (
                      <button
                        type="button"
                        aria-pressed={freeOnly}
                        className={freeOnly ? styles.filterChipActive : styles.filterChip}
                        onClick={() => setFreeOnly((v) => !v)}
                      >
                        Free only ({freeCount})
                      </button>
                    )}
                    {hasToolMetadata && (
                      <button
                        type="button"
                        aria-pressed={toolsOnly}
                        className={toolsOnly ? styles.filterChipActive : styles.filterChip}
                        onClick={() => setToolsOnly((v) => !v)}
                      >
                        Tool-calling
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className={styles.modelList}
                  role="listbox"
                  aria-label="Available models"
                >
                  {filteredModels.length === 0 ? (
                    <div className={styles.emptyModels}>
                      No models match your filter. You can still type any model ID directly below.
                    </div>
                  ) : (
                    filteredModels.map((m) => {
                      const active = selectedModel === m.id;
                      const ctx = formatContext(m.contextLength);
                      const price = formatPricing(m.pricing);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={active ? styles.modelOptionActive : styles.modelOption}
                          onClick={() => {
                            setSelectedModel(m.id);
                            setTestResult(null);
                          }}
                        >
                          <span className={styles.modelOptionMain}>
                            <span className={styles.modelOptionId}>{m.id}</span>
                            {m.name !== m.id && (
                              <span className={styles.modelOptionName}>{m.name}</span>
                            )}
                          </span>
                          <span className={styles.modelBadges}>
                            {m.isFree && <span className={styles.freePill}>Free</span>}
                            {m.supportsTools === true && (
                              <span className={styles.toolPill}>Tools</span>
                            )}
                            {ctx && <span className={styles.metaPill}>{ctx}</span>}
                            {!m.isFree && price && <span className={styles.metaPill}>{price}</span>}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className={styles.fullSpan}>
              <Input
                label="Selected Model ID (editable for custom or newly released models)"
                placeholder="e.g. meta-llama/llama-3.3-70b-instruct:free or gpt-4.1-mini"
                value={selectedModel}
                onChange={(e) => {
                  setSelectedModel(e.target.value);
                  setTestResult(null);
                }}
              />
              <p className={styles.fieldHint} style={{ marginTop: 6 }}>
                The extraction engine uses tool-calling (OpenAI tools dialect). Pick a model that
                supports structured tool calls.
              </p>
            </div>
          </div>

          {testResult && (
            <div
              className={testResult.ok ? styles.testBannerOk : styles.testBannerErr}
              role="status"
            >
              {testResult.ok ? (
                <>
                  <CheckCircle2 size={16} aria-hidden />
                  <span>
                    Connection verified for <strong>{testResult.provider}/{testResult.model}</strong>{' '}
                    ({testResult.latencyMs}ms).
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle size={16} aria-hidden />
                  <span>{testResult.error ?? 'Provider check failed.'}</span>
                </>
              )}
            </div>
          )}

          <div className={styles.actionsRow}>
            <div>
              {config.hasSavedKey && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={14} />}
                  onClick={() => setDeleteOpen(true)}
                >
                  Remove Saved Key
                </Button>
              )}
            </div>

            <div className={styles.actionsPrimary}>
              <Button
                type="button"
                variant="secondary"
                loading={testing}
                disabled={saving || (!apiKey.trim() && !canReuseSavedKey) || !effectiveModel}
                onClick={handleTest}
              >
                Test Connection
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={saving}
                disabled={testing || (!apiKey.trim() && !canReuseSavedKey) || !effectiveModel}
                onClick={handleSave}
              >
                Save BYOK Configuration
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className={styles.infoBox}>
        <Cpu size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>How BYOK affects billing:</strong> When BYOK is active, OpenLoft debits{' '}
          <strong>$0.00</strong> from your platform credit balance for memory extraction — your LLM
          provider bills you directly. Monthly write and read quotas for your subscription plan
          still apply. Manage your plan in{' '}
          <Link href="/dashboard/billing" style={{ textDecoration: 'underline' }}>
            Billing
          </Link>
          .
        </div>
      </div>

      <ConfirmDestructiveAction
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteKey}
        title="Remove BYOK API Key"
        confirmText="REMOVE"
        loading={deleting}
        description="This permanently deletes your saved LLM API key from Vault and reverts memory extraction to OpenLoft Platform Credits. Your stored memories are untouched."
      />
    </div>
  );
}
