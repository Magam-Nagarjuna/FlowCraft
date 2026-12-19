import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  GitBranch,
  History,
  Keyboard,
  LayoutTemplate,
  Moon,
  Network,
  Play,
  ShieldCheck,
  Sun,
  Workflow,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TemplateMiniPreview } from '@/components/ui/TemplateMiniPreview';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import { WORKFLOW_TEMPLATES } from '@/data/templates';
import { useAuthStore } from '@/store/useAuthStore';
import { useFlowStore } from '@/store/useFlowStore';
import { cn } from '@/utils/cn';
import { renderWorkflowSvg } from '@/utils/svgRenderer';

const PREVIEW_TEMPLATE_IDS = [
  'tpl-user-auth',
  'tpl-cicd',
  'tpl-checkout',
] as const;

const FEATURES = [
  {
    icon: GitBranch,
    title: '7 Purpose-Built Node Shapes',
    description:
      'Start, End, Process, Decision diamonds, I/O parallelograms, Database cylinders, and contextual Text Notes with smart handle validation.',
  },
  {
    icon: Network,
    title: 'One-Click Auto-Layout',
    description:
      'Automatically organize nodes Top-to-Bottom or Left-to-Right with spacing presets, clean cycle handling, and single-step undo.',
  },
  {
    icon: Download,
    title: 'Pure Vector SVG & 2× PNG Export',
    description:
      'Dedicated standalone SVG rendering pipeline produces crisp, full-bounds Light, Dark, and Transparent exports with zero truncation.',
  },
  {
    icon: ShieldCheck,
    title: 'Non-Blocking Workflow Validation',
    description:
      'Detects missing Start/End nodes, disconnected nodes, unreachable paths, and incomplete decision branches while allowing valid loops.',
  },
  {
    icon: History,
    title: '50-Step Undo & Redo History',
    description:
      'Coalesces continuous drags and rapid text edits into clean history snapshots with instant keyboard shortcuts.',
  },
  {
    icon: Keyboard,
    title: 'Local-First Guest Mode',
    description:
      'Start diagramming instantly with zero signup. Workflows persist safely in browser storage with versioned JSON import and export.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const theme = useFlowStore((state) => state.theme);
  const toggleTheme = useFlowStore((state) => state.toggleTheme);
  const createWorkflowFromTemplate = useFlowStore(
    (state) => state.createWorkflowFromTemplate
  );
  const user = useAuthStore((state) => state.user);

  const [previewId, setPreviewId] = useState<string>(PREVIEW_TEMPLATE_IDS[0]);

  const previewTemplates = useMemo(
    () =>
      PREVIEW_TEMPLATE_IDS.map((id) =>
        WORKFLOW_TEMPLATES.find((item) => item.id === id)
      ).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    []
  );

  const activePreview =
    previewTemplates.find((item) => item.id === previewId) ??
    previewTemplates[0];

  const previewSvg = useMemo(() => {
    if (!activePreview) return null;
    return renderWorkflowSvg({
      nodes: activePreview.nodes,
      edges: activePreview.edges,
      background: theme === 'dark' ? 'dark' : 'light',
      theme,
      padding: 36,
      title: activePreview.name,
    });
  }, [activePreview, theme]);

  const handleOpenTemplateInDemo = (templateId: string) => {
    const template = WORKFLOW_TEMPLATES.find((item) => item.id === templateId);
    if (template) {
      createWorkflowFromTemplate(template);
    }
    navigate('/demo');
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            to="/"
            className="fc-focus-ring inline-flex items-center gap-2.5 rounded-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white shadow-xs">
              <Workflow className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-ink">
              FlowCraft
            </span>
          </Link>

          <nav
            className="hidden items-center gap-6 text-xs font-medium text-ink-muted md:flex"
            aria-label="Primary navigation"
          >
            <a href="#features" className="transition-colors hover:text-ink">
              Features
            </a>
            <a href="#templates" className="transition-colors hover:text-ink">
              Templates
            </a>
          </nav>

          <div className="flex items-center gap-2">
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

            {user ? (
              <Link
                to="/dashboard"
                className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-medium text-white transition-colors hover:bg-brand-hover"
              >
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="fc-focus-ring hidden h-8 items-center rounded-lg px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink sm:inline-flex"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-medium text-white transition-colors hover:bg-brand-hover"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-canvas">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage: `radial-gradient(var(--fc-grid-dot) 1.25px, transparent 1.25px)`,
            backgroundSize: '22px 22px',
          }}
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-22">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 py-1 text-[11px] font-medium text-ink-muted shadow-xs">
              <LayoutTemplate className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>Visual Flowchart &amp; Workflow Builder</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-5xl">
              Design engineering workflows with{' '}
              <span className="text-brand">precision</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
              FlowCraft is a modern visual editor for system flows, decision
              trees, and architecture diagrams. Drag nodes, validate logic
              paths, auto-layout graphs, and export crisp SVG, PNG, or JSON —
              right in your browser.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="fc-focus-ring inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
              >
                {user ? 'Open Dashboard' : 'Get Started'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/demo"
                className="fc-focus-ring inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-elevated px-5 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-muted"
              >
                <Play className="h-3.5 w-3.5 fill-current text-brand" aria-hidden="true" />
                Try Demo
              </Link>
            </div>
            <p className="mt-3 text-xs text-ink-subtle">
              No account needed for Guest Mode — explore every editor feature in{' '}
              <Link
                to="/demo"
                className="font-medium text-ink-muted underline underline-offset-2 hover:text-ink"
              >
                /demo
              </Link>
              .
            </p>
          </div>

          {/* Interactive Workflow Preview Card */}
          <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" aria-hidden="true" />
                <span className="ml-2 font-mono text-[11px] text-ink-subtle">
                  Live SVG Renderer Preview
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {previewTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setPreviewId(tpl.id)}
                    className={cn(
                      'fc-focus-ring rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                      tpl.id === activePreview?.id
                        ? 'bg-surface-elevated text-ink shadow-xs ring-1 ring-line'
                        : 'text-ink-subtle hover:text-ink'
                    )}
                  >
                    {tpl.name.replace(' Flow', '').replace(' Pipeline', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex max-h-[440px] items-center justify-center overflow-auto bg-canvas p-4 sm:p-6">
              {previewSvg && (
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(previewSvg.svg)}`}
                  alt={`${activePreview?.name ?? 'Workflow'} preview rendered by FlowCraft SVG engine`}
                  className="max-h-[380px] w-auto rounded-lg"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-2.5 text-xs">
              <span className="text-ink-muted">
                {activePreview?.nodes.length ?? 0} nodes ·{' '}
                {activePreview?.edges.length ?? 0} connections · Pure vector SVG
              </span>
              <button
                type="button"
                onClick={() =>
                  activePreview && handleOpenTemplateInDemo(activePreview.id)
                }
                className="fc-focus-ring inline-flex items-center gap-1 font-semibold text-brand hover:underline cursor-pointer"
              >
                Open in Interactive Editor
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section
        id="features"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Everything you need to diagram clearly
          </h2>
          <p className="mt-2.5 text-sm text-ink-muted">
            Everything you need to map processes, evaluate decisions, and share
            polished diagrams.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-2xl border border-line bg-surface-elevated p-5 transition-colors hover:border-line-strong"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/12 text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Workflow Template Showcase */}
      <section
        id="templates"
        className="border-y border-line bg-surface-muted/50 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Start from real engineering templates
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                All 8 templates open directly in the editor as new workflows
                without overwriting your existing diagrams.
              </p>
            </div>
            <Link
              to="/demo"
              className="fc-focus-ring inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
            >
              Launch Guest Editor
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_TEMPLATES.map((tpl) => {
              const accent = ACCENT_TOKENS[tpl.accent];
              return (
                <article
                  key={tpl.id}
                  className="group flex flex-col rounded-2xl border border-line bg-surface-elevated p-3.5 transition-all hover:border-brand/50 hover:shadow-md"
                >
                  <TemplateMiniPreview nodes={tpl.nodes} edges={tpl.edges} />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                        accent.badgeBg
                      )}
                    >
                      {tpl.category}
                    </span>
                    <span className="font-mono text-[10px] text-ink-subtle">
                      {tpl.nodes.length}n · {tpl.edges.length}e
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-ink">
                    {tpl.name}
                  </h3>
                  <p className="mt-1 flex-1 text-[11px] leading-relaxed text-ink-muted">
                    {tpl.description}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenTemplateInDemo(tpl.id)}
                    className="mt-3 w-full group-hover:border-brand group-hover:bg-brand group-hover:text-white"
                  >
                    Open in Demo
                  </Button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface-elevated px-6 py-14 text-center shadow-sm sm:px-12 sm:py-16">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage: `radial-gradient(var(--fc-grid-dot) 1.25px, transparent 1.25px)`,
              backgroundSize: '22px 22px',
            }}
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-4xl">
              Turn your ideas into clear workflows.
            </h2>
            <p className="mt-3.5 text-sm leading-relaxed text-ink-muted sm:text-base">
              Design, organize and visualize your processes with an intuitive
              workspace that keeps your ideas connected.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="fc-focus-ring inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
              >
                Get Started
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/demo"
                className="fc-focus-ring inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface px-6 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-muted"
              >
                <Play
                  className="h-3.5 w-3.5 fill-current text-brand"
                  aria-hidden="true"
                />
                Try Free Demo
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-surface-muted/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-ink-subtle sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-white">
              <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="font-semibold text-ink">FlowCraft</span>
            <span>·</span>
            <span>Visual Flowchart &amp; Workflow Builder</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link to="/demo" className="hover:text-ink">
              Guest Editor
            </Link>
            <Link to="/login" className="hover:text-ink">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-ink">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
