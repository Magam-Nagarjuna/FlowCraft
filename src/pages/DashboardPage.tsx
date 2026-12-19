import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudUpload,
  Copy,
  LayoutTemplate,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Trash2,
  User as UserIcon,
  Workflow,
} from 'lucide-react';
import { GuestImportModal } from '@/components/modals/GuestImportModal';
import { ProfileModal } from '@/components/modals/ProfileModal';
import { TemplatesModal } from '@/components/modals/TemplatesModal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TemplateMiniPreview } from '@/components/ui/TemplateMiniPreview';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';
import type { WorkflowRecord, WorkflowTemplate } from '@/types/workflow';
import {
  filterPendingGuestImports,
  readImportedGuestIds,
  writeImportedGuestIds,
  type CloudWorkflowRecord,
} from '@/utils/cloudSync';
import { loadWorkflowLibrary } from '@/utils/workflowStorage';

type SortOption = 'updated' | 'name' | 'nodes';

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DashboardSkeleton() {
  return (
    <div
      className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading workflows"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="animate-pulse rounded-2xl border border-line bg-surface-elevated p-3.5"
        >
          <div className="h-28 rounded-xl bg-surface-muted" />
          <div className="mt-3 h-4 w-2/3 rounded bg-surface-muted" />
          <div className="mt-2 h-3 w-1/2 rounded bg-surface-muted" />
          <div className="mt-4 h-8 w-20 rounded-lg bg-surface-muted" />
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const logout = useAuthStore((state) => state.logout);

  const theme = useFlowStore((state) => state.theme);
  const toggleTheme = useFlowStore((state) => state.toggleTheme);

  const workflows = useCloudWorkflowStore((state) => state.workflows);
  const loading = useCloudWorkflowStore((state) => state.loading);
  const error = useCloudWorkflowStore((state) => state.error);
  const loadedForUserId = useCloudWorkflowStore(
    (state) => state.loadedForUserId
  );
  const fetchWorkflows = useCloudWorkflowStore((state) => state.fetchWorkflows);
  const createWorkflow = useCloudWorkflowStore((state) => state.createWorkflow);
  const renameWorkflow = useCloudWorkflowStore((state) => state.renameWorkflow);
  const duplicateWorkflow = useCloudWorkflowStore(
    (state) => state.duplicateWorkflow
  );
  const deleteWorkflow = useCloudWorkflowStore((state) => state.deleteWorkflow);
  const importGuestWorkflows = useCloudWorkflowStore(
    (state) => state.importGuestWorkflows
  );

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [pendingDelete, setPendingDelete] =
    useState<CloudWorkflowRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [importVersion, setImportVersion] = useState(0);

  const accountRef = useRef<HTMLDivElement>(null);

  // Fetch authenticated user's real cloud workflows from Supabase
  useEffect(() => {
    if (!user?.id) return;
    if (loadedForUserId !== user.id) {
      void fetchWorkflows(user.id);
    }
  }, [user?.id, loadedForUserId, fetchWorkflows]);

  useEffect(() => {
    if (!accountOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountOpen]);

  useEffect(() => {
    if (!actionSuccess) return;
    const timer = window.setTimeout(() => setActionSuccess(null), 3200);
    return () => window.clearTimeout(timer);
  }, [actionSuccess]);

  // Discover local guest workflows not yet imported into this account
  const pendingGuestWorkflows = useMemo(() => {
    if (!user?.id) return [];
    void importVersion;
    const localLib = loadWorkflowLibrary();
    if (localLib.status !== 'ok') return [];
    const importedIds = readImportedGuestIds(user.id);
    return filterPendingGuestImports(localLib.library.workflows, importedIds);
  }, [user?.id, importVersion]);

  const filteredWorkflows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const list = workflows.filter((wf) =>
      normalized
        ? wf.name.toLowerCase().includes(normalized) ||
          wf.description.toLowerCase().includes(normalized)
        : true
    );

    return list.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'nodes') {
        return b.nodes.length - a.nodes.length;
      }
      return (
        Date.parse(b.updatedAt || b.createdAt) -
        Date.parse(a.updatedAt || a.createdAt)
      );
    });
  }, [workflows, query, sortBy]);

  const displayName =
    profile?.displayName ||
    (typeof user?.user_metadata?.display_name === 'string' &&
      user.user_metadata.display_name.trim()) ||
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name.trim()) ||
    user?.email?.split('@')[0] ||
    'User';

  const avatarUrl =
    profile?.avatarUrl ||
    (typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null) ||
    (typeof user?.user_metadata?.picture === 'string'
      ? user.user_metadata.picture
      : null);

  const avatarInitials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleCreate = async () => {
    if (!user?.id || creating) return;
    setCreating(true);
    setActionError(null);
    const result = await createWorkflow(user.id, {
      name: 'Untitled Workflow',
      nodes: [],
      edges: [],
    });
    setCreating(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    navigate(`/editor/${result.data.id}`);
  };

  const handleTemplateSelect = async (template: WorkflowTemplate) => {
    if (!user?.id) return;
    setActionError(null);
    const result = await createWorkflow(user.id, {
      name: template.name,
      description: template.description,
      nodes: template.nodes,
      edges: template.edges,
    });
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    navigate(`/editor/${result.data.id}`);
  };

  const handleDuplicate = async (workflowId: string) => {
    if (!user?.id) return;
    setActionError(null);
    const result = await duplicateWorkflow(user.id, workflowId);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionSuccess(`Duplicated as "${result.data.name}".`);
  };

  const handleDeleteConfirm = async () => {
    if (!user?.id || !pendingDelete) return;
    setActionError(null);
    const name = pendingDelete.name;
    const result = await deleteWorkflow(user.id, pendingDelete.id);
    setPendingDelete(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionSuccess(`Deleted "${name}".`);
  };

  const commitRename = async (workflowId: string) => {
    if (!user?.id) return;
    const nextName = draftName.trim();
    setRenamingId(null);
    if (!nextName) return;
    const result = await renameWorkflow(user.id, workflowId, nextName);
    if (!result.ok) {
      setActionError(result.error);
    }
  };

  const handleImportGuest = async (selected: WorkflowRecord[]) => {
    if (!user?.id) {
      return {
        importedCount: 0,
        failedCount: selected.length,
        firstError: 'Please sign in first.',
      };
    }

    const result = await importGuestWorkflows(user.id, selected);
    if (result.imported.length > 0) {
      const existingImported = readImportedGuestIds(user.id);
      for (const item of result.imported) {
        existingImported.add(item.guestId);
      }
      writeImportedGuestIds(user.id, existingImported);
      setImportVersion((prev) => prev + 1);
      setActionSuccess(
        `Imported ${result.imported.length} guest workflow${result.imported.length === 1 ? '' : 's'} to your cloud account.`
      );
    }

    return {
      importedCount: result.imported.length,
      failedCount: result.failed.length,
      firstError: result.failed[0]?.error,
    };
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="fc-focus-ring inline-flex items-center gap-2.5 rounded-lg"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white shadow-xs">
                <Workflow className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-bold tracking-tight text-ink">
                FlowCraft
              </span>
            </Link>
            <span className="hidden items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 sm:inline-flex">
              <Cloud className="h-3 w-3" aria-hidden="true" />
              Cloud Sync
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTemplatesOpen(true)}
              className="hidden sm:inline-flex"
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
              Templates
            </Button>

            <Button
              variant="icon"
              size="icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>

            {/* User account menu */}
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-label="Account menu"
                className="fc-focus-ring flex h-8 items-center gap-2 rounded-full border border-line bg-surface-elevated pr-2.5 pl-1 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                    {avatarInitials || <UserIcon className="h-3.5 w-3.5" />}
                  </span>
                )}
                <span className="hidden max-w-[130px] truncate sm:inline">
                  {displayName}
                </span>
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-line bg-surface-elevated p-2 shadow-xl"
                >
                  <div className="border-b border-line px-2.5 py-2">
                    <div className="truncate text-xs font-semibold text-ink">
                      {displayName}
                    </div>
                    <div className="truncate text-[11px] text-ink-subtle">
                      {user?.email ?? ''}
                    </div>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountOpen(false);
                        setProfileOpen(true);
                      }}
                      className="fc-focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      <UserIcon
                        className="h-3.5 w-3.5 text-ink-subtle"
                        aria-hidden="true"
                      />
                      Edit Profile
                    </button>
                    <Link
                      to="/demo"
                      role="menuitem"
                      className="fc-focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink hover:bg-surface-muted"
                    >
                      <Workflow
                        className="h-3.5 w-3.5 text-ink-subtle"
                        aria-hidden="true"
                      />
                      Guest Editor (Local)
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="fc-focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Top section */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Your Cloud Workflows
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Synced securely to your Supabase account with Row Level Security.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setTemplatesOpen(true)}
              className="sm:hidden"
            >
              <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
              Templates
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleCreate}
              disabled={creating}
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              Create Workflow
            </Button>
          </div>
        </div>

        {/* Notifications */}
        {actionError && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {actionSuccess && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
          >
            <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Optional Guest Workflow Import Prompt */}
        {pendingGuestWorkflows.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/8 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-ink">
              <CloudUpload
                className="h-4 w-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span>
                Found{' '}
                <strong>
                  {pendingGuestWorkflows.length} local guest workflow
                  {pendingGuestWorkflows.length === 1 ? '' : 's'}
                </strong>{' '}
                in browser storage. Import copies into your cloud account?
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              Review &amp; Import
            </Button>
          </div>
        )}

        {/* Search & sort */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search workflows..."
              aria-label="Search workflows"
              className="fc-focus-ring h-9 w-full rounded-xl border border-line bg-surface-elevated pr-3 pl-9 text-xs text-ink placeholder:text-ink-subtle"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="hidden sm:inline">Sort by</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              aria-label="Sort workflows"
              className="fc-focus-ring h-9 rounded-xl border border-line bg-surface-elevated px-3 text-xs font-medium text-ink cursor-pointer"
            >
              <option value="updated">Recently Updated</option>
              <option value="name">Name (A–Z)</option>
              <option value="nodes">Most Nodes</option>
            </select>
          </label>

          <Button
            variant="icon"
            size="icon"
            disabled={loading}
            onClick={() => user?.id && fetchWorkflows(user.id)}
            aria-label="Refresh workflows"
            title="Refresh workflows"
            className="border border-line bg-surface-elevated"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* Loading, Error, Empty, or Grid */}
        {loading && workflows.length === 0 ? (
          <DashboardSkeleton />
        ) : error && workflows.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-rose-500/35 bg-rose-500/8 p-8 text-center">
            <AlertCircle
              className="mx-auto h-7 w-7 text-rose-500"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-sm font-semibold text-ink">
              Could not load workflows
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{error}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => user?.id && fetchWorkflows(user.id)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : filteredWorkflows.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-line-strong bg-surface-elevated px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/12 text-brand">
              <Workflow className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-sm font-semibold text-ink">
              {query ? 'No matching workflows' : 'No cloud workflows yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs text-ink-muted">
              {query
                ? `No workflows match "${query}". Try a different search term.`
                : 'Create a blank workflow, pick from 8 engineering templates, or import any local guest diagrams.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTemplatesOpen(true)}
              >
                Browse Templates
              </Button>
              <Button variant="primary" size="sm" onClick={handleCreate}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create Workflow
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWorkflows.map((wf) => {
              const isRenaming = renamingId === wf.id;
              return (
                <article
                  key={wf.id}
                  className="group flex flex-col rounded-2xl border border-line bg-surface-elevated p-3.5 transition-all hover:border-brand/50 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/editor/${wf.id}`)}
                    className="fc-focus-ring block w-full rounded-xl text-left cursor-pointer"
                    aria-label={`Open ${wf.name}`}
                  >
                    <TemplateMiniPreview nodes={wf.nodes} edges={wf.edges} />
                  </button>

                  <div className="mt-3 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          maxLength={120}
                          value={draftName}
                          onChange={(event) => setDraftName(event.target.value)}
                          onBlur={() => void commitRename(wf.id)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') void commitRename(wf.id);
                            if (event.key === 'Escape') setRenamingId(null);
                          }}
                          aria-label="Rename workflow"
                          className="fc-focus-ring h-7 flex-1 rounded-md border border-brand bg-surface px-2 text-xs font-medium text-ink"
                        />
                        <Button
                          variant="icon"
                          size="icon"
                          className="h-7 w-7"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => void commitRename(wf.id)}
                          aria-label="Save name"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/editor/${wf.id}`)}
                        className="fc-focus-ring max-w-full truncate rounded text-left text-sm font-semibold text-ink hover:text-brand cursor-pointer"
                      >
                        {wf.name}
                      </button>
                    )}

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-subtle">
                      <span className="font-mono">
                        {wf.nodes.length} nodes · {wf.edges.length} edges
                      </span>
                      <span>{formatRelativeDate(wf.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/editor/${wf.id}`)}
                    >
                      Open
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="icon"
                        size="icon"
                        onClick={() => {
                          setDraftName(wf.name);
                          setRenamingId(wf.id);
                        }}
                        aria-label={`Rename ${wf.name}`}
                        title="Rename workflow"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="icon"
                        size="icon"
                        onClick={() => void handleDuplicate(wf.id)}
                        aria-label={`Duplicate ${wf.name}`}
                        title="Duplicate workflow"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="icon"
                        size="icon"
                        onClick={() => setPendingDelete(wf)}
                        aria-label={`Delete ${wf.name}`}
                        title="Delete workflow"
                        className="hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={handleTemplateSelect}
      />

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />

      <GuestImportModal
        open={importOpen}
        guestWorkflows={pendingGuestWorkflows}
        onClose={() => setImportOpen(false)}
        onImport={handleImportGuest}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete cloud workflow?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.name}" from your Supabase account? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
