"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Radio,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  Wifi,
  XCircle,
} from "lucide-react";

interface CategoryItem {
  id?: string;
  externalId: string;
  name: string;
  isSelected?: boolean;
  channelCount: number;
}

interface ProviderSummary {
  id: string;
  name: string;
  serverUrl: string;
  username: string;
  allowPrivateNetwork: boolean;
  isActive: boolean;
  isPublished: boolean;
  lastSyncedAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  categoriesCount: number;
  channelsCount: number;
  categories: CategoryItem[];
  hasPassword: boolean;
}

interface TestResult {
  ok: boolean;
  status: string;
  message: string;
  categories?: CategoryItem[];
  totalChannels?: number;
  accountInfo?: {
    status: string;
    expiresAt: string | null;
    maxConnections: string | null;
    activeConnections: string | null;
  };
}

const STEPS = ["Connect", "Choose", "Import", "Publish"] as const;

export function AdminXtreamForm() {
  const [loading, setLoading] = React.useState(true);
  const [provider, setProvider] = React.useState<ProviderSummary | null>(null);

  const [name, setName] = React.useState("Xtream Live TV");
  const [serverUrl, setServerUrl] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [allowPrivateNetwork, setAllowPrivateNetwork] = React.useState(false);

  const [categories, setCategories] = React.useState<CategoryItem[]>([]);
  const [selectedCatIds, setSelectedCatIds] = React.useState<Set<string>>(
    new Set()
  );

  const [testing, setTesting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [savingOrder, setSavingOrder] = React.useState(false);
  const [orderDirty, setOrderDirty] = React.useState(false);
  const [catFilter, setCatFilter] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [importProgress, setImportProgress] = React.useState<{
    imported: number;
    total: number;
    message: string;
  } | null>(null);

  const [testResult, setTestResult] = React.useState<TestResult | null>(null);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadProvider = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/xtream");
      if (!res.ok) return;
      const data = (await res.json()) as { provider: ProviderSummary | null };
      setProvider(data.provider);
      if (data.provider) {
        setName(data.provider.name || "Xtream Live TV");
        setServerUrl(data.provider.serverUrl);
        setUsername(data.provider.username);
        setAllowPrivateNetwork(data.provider.allowPrivateNetwork);
        if (data.provider.categories?.length) {
          setCategories(data.provider.categories);
          setSelectedCatIds(
            new Set(
              data.provider.categories
                .filter((c) => c.isSelected !== false)
                .map((c) => c.externalId)
            )
          );
        }
      } else {
        setName("Xtream Live TV");
        setServerUrl("");
        setUsername("");
        setAllowPrivateNetwork(false);
        setCategories([]);
        setSelectedCatIds(new Set());
      }
      setPassword("");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadProvider();
  }, [loadProvider]);

  const stepIndex = React.useMemo(() => {
    if (provider?.isPublished) return 3;
    if ((provider?.channelsCount ?? 0) > 0 || importing) return 2;
    if (categories.length > 0 || testResult?.ok) return 1;
    return 0;
  }, [provider?.isPublished, provider?.channelsCount, importing, categories.length, testResult?.ok]);

  const saveProviderConfig = async (): Promise<boolean> => {
    const res = await fetch("/api/admin/xtream", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim() || "Xtream Live TV",
        serverUrl: serverUrl.trim(),
        username: username.trim(),
        password: password || undefined,
        allowPrivateNetwork,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({
        type: "error",
        text: data.error || "Failed to save configuration.",
      });
      return false;
    }
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const ok = await saveProviderConfig();
      if (ok) {
        setBanner({
          type: "success",
          text: "Provider settings saved securely on the server.",
        });
        await loadProvider();
      }
    } catch {
      setBanner({ type: "error", text: "Failed to save configuration." });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/xtream/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverUrl: serverUrl.trim() || undefined,
          username: username.trim() || undefined,
          password: password || undefined,
          allowPrivateNetwork,
        }),
      });
      const data = (await res.json()) as TestResult;
      setTestResult(data);

      if (data.ok && Array.isArray(data.categories)) {
        setCategories(data.categories);
        setSelectedCatIds((prev) => {
          if (prev.size > 0) {
            const valid = new Set(data.categories!.map((c) => c.externalId));
            const kept = Array.from(prev).filter((id) => valid.has(id));
            if (kept.length > 0) return new Set(kept);
          }
          return new Set(data.categories!.map((c) => c.externalId));
        });

        // Auto-save connection if credentials were provided so Import works right away
        if (serverUrl.trim() && username.trim() && (password.trim() || provider)) {
          await saveProviderConfig();
          await loadProvider();
        }
      }
    } catch {
      setTestResult({
        ok: false,
        status: "error",
        message: "Could not reach the provider. Check the server address and credentials.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleToggleCategory = (externalId: string) => {
    setSelectedCatIds((prev) => {
      const next = new Set(prev);
      if (next.has(externalId)) next.delete(externalId);
      else next.add(externalId);
      return next;
    });
  };

  const moveCategory = (externalId: string, direction: "up" | "down" | "top") => {
    setCategories((prev) => {
      const idx = prev.findIndex((c) => c.externalId === externalId);
      if (idx < 0) return prev;
      const next = [...prev];
      if (direction === "top") {
        if (idx === 0) return prev;
        const [item] = next.splice(idx, 1);
        next.unshift(item);
      } else if (direction === "up") {
        if (idx === 0) return prev;
        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      } else {
        if (idx === next.length - 1) return prev;
        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      }
      return next;
    });
    setOrderDirty(true);
  };

  const handleSaveCategoryOrder = async () => {
    if (categories.length === 0) return;
    setSavingOrder(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/xtream/categories/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedExternalIds: categories.map((c) => c.externalId),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to save category order.",
        });
        return;
      }
      setOrderDirty(false);
      setBanner({
        type: "success",
        text: "Category order saved. Live TV will show categories in this exact order.",
      });
    } catch {
      setBanner({ type: "error", text: "Failed to save category order." });
    } finally {
      setSavingOrder(false);
    }
  };

  const handleImport = async () => {
    if (selectedCatIds.size === 0) {
      setBanner({ type: "error", text: "Select at least one category to import." });
      return;
    }

    setImporting(true);
    setBanner(null);
    setImportProgress({
      imported: 0,
      total: 0,
      message: "Starting import…",
    });

    try {
      // Ensure latest connection fields are saved first
      if (serverUrl.trim() && username.trim()) {
        const savedOk = await saveProviderConfig();
        if (!savedOk) {
          setImporting(false);
          setImportProgress(null);
          return;
        }
      }

      const res = await fetch("/api/admin/xtream/sync?stream=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          selectedCategoryExternalIds: Array.from(selectedCatIds),
        }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setBanner({
          type: "error",
          text: errData.error || "Import failed.",
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const evt = JSON.parse(trimmed) as {
            type: "progress" | "done" | "error";
            imported?: number;
            total?: number;
            message?: string;
            categoriesCount?: number;
            channelsCount?: number;
            partialFailures?: number;
            error?: string;
          };

          if (evt.type === "progress") {
            setImportProgress({
              imported: evt.imported ?? 0,
              total: evt.total ?? 0,
              message: evt.message ?? "Importing…",
            });
          } else if (evt.type === "done") {
            const partialNote =
              evt.partialFailures && evt.partialFailures > 0
                ? ` (${evt.partialFailures} skipped due to errors)`
                : "";
            setBanner({
              type: "success",
              text: `Imported ${evt.channelsCount ?? 0} channels across ${evt.categoriesCount ?? 0} categories${partialNote}.`,
            });
            await loadProvider();
          } else if (evt.type === "error") {
            setBanner({
              type: "error",
              text: evt.error || "Import failed.",
            });
          }
        }
      }
    } catch {
      setBanner({ type: "error", text: "Failed to import Live TV channels." });
    } finally {
      setImporting(false);
    }
  };

  const handlePublish = async (nextPublished: boolean) => {
    setPublishing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/xtream/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: nextPublished }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        isPublished?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to update publish status.",
        });
        return;
      }
      setBanner({
        type: "success",
        text: data.isPublished
          ? "Published. Viewers can now browse and watch Live TV."
          : "Unpublished. Live TV channels are now hidden from viewers.",
      });
      await loadProvider();
    } catch {
      setBanner({ type: "error", text: "Failed to update publish status." });
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove Xtream provider and all imported Live TV channels?")) {
      return;
    }
    setDeleting(true);
    setBanner(null);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/xtream", { method: "DELETE" });
      if (!res.ok) {
        setBanner({ type: "error", text: "Failed to remove provider." });
        return;
      }
      setBanner({ type: "success", text: "Xtream provider removed." });
      await loadProvider();
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#14110F] p-8 text-sm text-[#A79E96]">
        <Loader2 className="h-4 w-4 animate-spin text-[#ED773C]" />
        Loading provider configuration…
      </div>
    );
  }

  const progressPct =
    importProgress && importProgress.total > 0
      ? Math.min(100, Math.round((importProgress.imported / importProgress.total) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* 4-Step Progress Pills */}
      <div className="flex flex-wrap gap-2" aria-label="Setup steps">
        {STEPS.map((label, idx) => (
          <span
            key={label}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              idx <= stepIndex
                ? "border-[#ED773C] bg-[#ED773C]/10 text-[#F4EFEA]"
                : "border-[#2E2621] text-[#A79E96]"
            }`}
          >
            {label}
          </span>
        ))}
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Two-Column Admin Cards matching Prototype */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Connection */}
        <section className="rounded-xl border border-[#2E2621] bg-[#14110F] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#F4EFEA]">1. Connection</h2>
            {provider && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  provider.isPublished
                    ? "border-[#ED773C]/40 bg-[#ED773C]/15 text-[#ED773C]"
                    : "border-[#2E2621] bg-[#1D1815] text-[#A79E96]"
                }`}
              >
                {provider.isPublished ? "Published" : "Draft"}
              </span>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <label className="block space-y-1.5 text-sm">
              <span className="text-[#F4EFEA]">Provider name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My TV Provider"
                className="w-full rounded-md border border-[#2E2621] bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F4EFEA] placeholder:text-[#A79E96]/50 focus:border-[#ED773C] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-[#F4EFEA]">Server address</span>
              <input
                type="text"
                required
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="http://provider.example:8080"
                className="w-full rounded-md border border-[#2E2621] bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F4EFEA] placeholder:text-[#A79E96]/50 focus:border-[#ED773C] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-[#F4EFEA]">Username</span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="xtream-user"
                className="w-full rounded-md border border-[#2E2621] bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F4EFEA] placeholder:text-[#A79E96]/50 focus:border-[#ED773C] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-[#F4EFEA]">
                Password{" "}
                <span className="text-xs text-[#A79E96]">
                  (stored on the server, never sent to browsers)
                </span>
              </span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required={!provider}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={provider ? "••••••••••" : "Enter password"}
                  className="w-full rounded-md border border-[#2E2621] bg-[#0B0A09] py-2.5 pl-3 pr-10 text-sm text-[#F4EFEA] placeholder:text-[#A79E96]/50 focus:border-[#ED773C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#A79E96] transition-colors hover:text-[#F4EFEA]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#2E2621] bg-[#0B0A09]/70 p-3 text-xs text-[#A79E96]">
              <input
                type="checkbox"
                checked={allowPrivateNetwork}
                onChange={(e) => setAllowPrivateNetwork(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#ED773C]"
              />
              <span>
                Allow private/LAN provider address (only enable for local network
                servers; SSRF protection blocks private IPs by default).
              </span>
            </label>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#ED773C] px-4 py-2 text-sm font-semibold text-[#160B04] transition-colors hover:bg-[#ff8a4f] disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wifi className="h-4 w-4" />
                )}
                {testing ? "Testing…" : "Test connection"}
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#2E2621] bg-transparent px-4 py-2 text-sm font-medium text-[#F4EFEA] transition-colors hover:border-[#ED773C] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save
              </button>

              {provider && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-red-500/30 px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>

            {testResult && (
              <div
                role="status"
                className={`rounded-lg border p-3 text-sm ${
                  testResult.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/30 bg-red-500/10 text-red-300"
                }`}
              >
                <p className="font-medium">
                  {testResult.ok && typeof testResult.totalChannels === "number"
                    ? `Connected. ${testResult.categories?.length ?? 0} categories and ${testResult.totalChannels} channels found.`
                    : testResult.message}
                </p>
                {testResult.accountInfo && (
                  <p className="mt-1 text-xs opacity-80">
                    Account: {testResult.accountInfo.status}
                    {testResult.accountInfo.maxConnections
                      ? ` · Max connections: ${testResult.accountInfo.maxConnections}`
                      : ""}
                  </p>
                )}
              </div>
            )}
          </form>
        </section>

        {/* 2. Choose categories, Import, Publish */}
        <section className="flex flex-col rounded-xl border border-[#2E2621] bg-[#14110F] p-5 sm:p-6">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#F4EFEA]">
              2. Choose categories
            </h2>
            {categories.length > 0 && (
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCatIds(
                      new Set(categories.map((c) => c.externalId))
                    )
                  }
                  className="text-[#ED773C] hover:underline"
                >
                  All
                </button>
                <span className="text-[#2E2621]">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedCatIds(new Set())}
                  className="text-[#A79E96] hover:text-[#F4EFEA]"
                >
                  None
                </button>
              </div>
            )}
          </div>

          <p className="mb-3 text-sm text-[#A79E96]">
            {categories.length > 0
              ? "Only selected categories reach viewers. Reorder with arrows to choose which appear first."
              : "Test the connection first."}
          </p>

          {categories.length > 0 && (
            <input
              type="search"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              placeholder="Filter categories (e.g. AR, Morocco, beIN)…"
              aria-label="Filter categories"
              className="mb-3 w-full rounded-md border border-[#2E2621] bg-[#0B0A09] px-3 py-2 text-xs text-[#F4EFEA] placeholder:text-[#A79E96]/50 focus:border-[#ED773C] focus:outline-none"
            />
          )}

          {categories.length > 0 && (
            <div className="mb-4 max-h-72 flex-1 divide-y divide-[#2E2621] overflow-y-auto pr-1">
              {categories
                .filter((cat) =>
                  catFilter.trim()
                    ? cat.name.toLowerCase().includes(catFilter.trim().toLowerCase())
                    : true
                )
                .map((cat) => {
                  const realIdx = categories.findIndex(
                    (c) => c.externalId === cat.externalId
                  );
                  return (
                    <div
                      key={cat.externalId}
                      className="flex min-h-[44px] items-center gap-2 py-2 text-sm text-[#F4EFEA]"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={selectedCatIds.has(cat.externalId)}
                          onChange={() => handleToggleCategory(cat.externalId)}
                          className="h-4 w-4 shrink-0 accent-[#ED773C]"
                        />
                        <span className="w-6 shrink-0 text-[11px] tabular-nums text-[#A79E96]">
                          #{realIdx + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{cat.name}</span>
                      </label>
                      <span className="hidden shrink-0 text-xs text-[#A79E96] sm:inline">
                        {cat.channelCount} ch
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveCategory(cat.externalId, "top")}
                          disabled={realIdx === 0}
                          title="Move to top"
                          aria-label={`Move ${cat.name} to top`}
                          className="rounded p-1 text-[#A79E96] transition hover:bg-white/5 hover:text-[#ED773C] disabled:opacity-25"
                        >
                          <ArrowUpToLine className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(cat.externalId, "up")}
                          disabled={realIdx === 0}
                          title="Move up"
                          aria-label={`Move ${cat.name} up`}
                          className="rounded p-1 text-[#A79E96] transition hover:bg-white/5 hover:text-[#F4EFEA] disabled:opacity-25"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(cat.externalId, "down")}
                          disabled={realIdx === categories.length - 1}
                          title="Move down"
                          aria-label={`Move ${cat.name} down`}
                          className="rounded p-1 text-[#A79E96] transition hover:bg-white/5 hover:text-[#F4EFEA] disabled:opacity-25"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {importProgress && (
            <div className="my-3 space-y-2">
              <div className="h-1 w-full overflow-hidden rounded bg-[#2E2621]">
                <div
                  className="h-full bg-[#ED773C] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p role="status" className="text-xs text-[#A79E96]">
                {importProgress.message}
              </p>
            </div>
          )}

          <div className="mt-auto flex flex-wrap gap-2.5 pt-2">
            {categories.length > 0 && provider && (
              <button
                type="button"
                onClick={handleSaveCategoryOrder}
                disabled={savingOrder || !orderDirty}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#ED773C]/50 bg-[#1D1815] px-4 py-2 text-sm font-semibold text-[#F4EFEA] transition-colors hover:border-[#ED773C] hover:bg-[#ED773C]/15 disabled:opacity-40"
              >
                {savingOrder ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 text-[#ED773C]" />
                )}
                {savingOrder ? "Saving order…" : "Save order"}
              </button>
            )}

            {categories.length > 0 && (
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || selectedCatIds.size === 0}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#ED773C] px-4 py-2 text-sm font-semibold text-[#160B04] transition-colors hover:bg-[#ff8a4f] disabled:opacity-50"
              >
                {importing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {importing ? "Importing…" : "Import selected"}
              </button>
            )}

            {provider && provider.channelsCount > 0 && (
              <button
                type="button"
                onClick={() => handlePublish(!provider.isPublished)}
                disabled={publishing}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
                  provider.isPublished
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                    : "border-[#ED773C] bg-[#1D1815] text-[#F4EFEA] hover:bg-[#ED773C] hover:text-[#160B04]"
                }`}
              >
                {publishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
                {provider.isPublished
                  ? "Published (Unpublish)"
                  : "Publish to viewers"}
              </button>
            )}
          </div>

          {provider && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#2E2621] pt-3 text-xs text-[#A79E96]">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-[#ED773C]" />
                {provider.channelsCount} imported channels
              </span>
              {provider.lastSyncedAt && (
                <span>
                  Last synced: {new Date(provider.lastSyncedAt).toLocaleString()}
                </span>
              )}
              {provider.lastError && (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {provider.lastError}
                </span>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
