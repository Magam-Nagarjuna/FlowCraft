import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useAuthStore } from '@/store/useAuthStore';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const updateDisplayName = useAuthStore((state) => state.updateDisplayName);

  const initialName =
    profile?.displayName ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : '') ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    user?.email?.split('@')[0] ||
    '';

  const avatarUrl =
    profile?.avatarUrl ||
    (typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null) ||
    (typeof user?.user_metadata?.picture === 'string'
      ? user.user_metadata.picture
      : null);

  const [displayName, setDisplayName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const initials = (displayName || initialName || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const trimmed = displayName.trim();
    if (!trimmed) {
      setError('Display name cannot be empty.');
      return;
    }
    if (trimmed.length > 120) {
      setError('Display name must be 120 characters or fewer.');
      return;
    }

    setSaving(true);
    const result = await updateDisplayName(trimmed);
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not update profile.');
      return;
    }
    setSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <button
        type="button"
        aria-label="Close profile modal"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
      />
      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-surface-elevated p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 id="profile-modal-title" className="text-sm font-semibold text-ink">
            Account Profile
          </h2>
          <Button
            variant="icon"
            size="icon"
            onClick={onClose}
            aria-label="Close profile dialog"
            title="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          {avatarUrl && !avatarFailed ? (
            <img
              src={avatarUrl}
              alt={displayName || 'User avatar'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-12 w-12 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {initials || <UserIcon className="h-5 w-5" aria-hidden="true" />}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-ink">
              {profile?.displayName || initialName || 'FlowCraft User'}
            </div>
            <div className="truncate text-xs text-ink-subtle">
              {user?.email ?? ''}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div>
            <label
              htmlFor="profile-display-name"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Display Name
            </label>
            <input
              ref={inputRef}
              id="profile-display-name"
              type="text"
              maxLength={120}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                if (saved) setSaved(false);
                if (error) setError(null);
              }}
              placeholder="Your name"
              className="fc-focus-ring h-9 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {saved && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Profile updated in Supabase.</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={saving}>
              {saving && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              Save Profile
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
