export interface FieldErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  displayName?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePassword(
  password: string,
  options: { requireStrength?: boolean } = {}
): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (options.requireStrength) {
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return 'Password must include both letters and numbers.';
    }
  }
  return null;
}

export function validateLoginForm(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = 'Password is required.';
  return errors;
}

export function validateRegisterForm(
  displayName: string,
  email: string,
  password: string,
  confirmPassword: string
): FieldErrors {
  const errors: FieldErrors = {};
  if (displayName.trim().length > 80) {
    errors.displayName = 'Display name must be 80 characters or fewer.';
  }
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePassword(password, { requireStrength: true });
  if (passwordError) errors.password = passwordError;
  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function validateResetPasswordForm(
  password: string,
  confirmPassword: string
): FieldErrors {
  const errors: FieldErrors = {};
  const passwordError = validatePassword(password, { requireStrength: true });
  if (passwordError) errors.password = passwordError;
  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/**
 * Only allows internal same-origin paths to prevent open redirect attacks.
 */
export function sanitizeNextPath(rawPath: string | null | undefined): string {
  if (!rawPath) return '/dashboard';
  if (!rawPath.startsWith('/') || rawPath.startsWith('//')) {
    return '/dashboard';
  }
  if (rawPath.includes('\\')) return '/dashboard';
  return rawPath;
}

export type RouteAccessDecision =
  | { status: 'loading' }
  | { status: 'allow' }
  | { status: 'redirect'; to: string };

/**
 * Pure route guard evaluation for unit testing and ProtectedRoute.
 */
export function evaluateProtectedRouteAccess(params: {
  initialized: boolean;
  isAuthenticated: boolean;
  currentPath: string;
}): RouteAccessDecision {
  if (!params.initialized) {
    return { status: 'loading' };
  }
  if (!params.isAuthenticated) {
    const encoded = encodeURIComponent(params.currentPath || '/dashboard');
    return { status: 'redirect', to: `/login?next=${encoded}` };
  }
  return { status: 'allow' };
}

/**
 * Validates workflow ownership before allowing editor access on /editor/:workflowId.
 * Note: Backend RLS policies enforce real security once cloud sync is enabled.
 */
export function canUserAccessWorkflow(params: {
  currentUserId: string | null;
  workflowOwnerId: string | null | undefined;
  isLocalOnlyWorkflow?: boolean;
}): boolean {
  if (!params.currentUserId) return false;
  if (params.isLocalOnlyWorkflow) {
    return !params.workflowOwnerId || params.workflowOwnerId === params.currentUserId;
  }
  if (!params.workflowOwnerId) return false;
  return params.workflowOwnerId === params.currentUserId;
}
