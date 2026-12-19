import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canUserAccessWorkflow,
  evaluateProtectedRouteAccess,
  hasErrors,
  sanitizeNextPath,
  validateEmail,
  validateLoginForm,
  validatePassword,
  validateRegisterForm,
  validateResetPasswordForm,
} from '../src/utils/authValidation.ts';

describe('Auth form validation', () => {
  it('validates email addresses', () => {
    assert.ok(validateEmail(''));
    assert.ok(validateEmail('not-an-email'));
    assert.ok(validateEmail('missing@tld'));
    assert.equal(validateEmail('dev@flowcraft.app'), null);
  });

  it('validates password length and strength rules', () => {
    assert.ok(validatePassword(''));
    assert.ok(validatePassword('short1'));
    assert.ok(validatePassword('onlyletters', { requireStrength: true }));
    assert.ok(validatePassword('123456789', { requireStrength: true }));
    assert.equal(validatePassword('FlowCraft1', { requireStrength: true }), null);
  });

  it('validates login, register, and reset password forms', () => {
    assert.equal(hasErrors(validateLoginForm('', '')), true);
    assert.equal(hasErrors(validateLoginForm('dev@flowcraft.app', 'secret')), false);

    const badReg = validateRegisterForm('A'.repeat(85), 'bad', 'weak', 'mismatch');
    assert.ok(badReg.displayName);
    assert.ok(badReg.email);
    assert.ok(badReg.password);
    assert.ok(badReg.confirmPassword);

    const okReg = validateRegisterForm(
      'Alex Rivera',
      'alex@flowcraft.app',
      'StrongPass9',
      'StrongPass9'
    );
    assert.equal(hasErrors(okReg), false);

    assert.equal(
      hasErrors(validateResetPasswordForm('StrongPass9', 'Different9')),
      true
    );
    assert.equal(
      hasErrors(validateResetPasswordForm('StrongPass9', 'StrongPass9')),
      false
    );
  });
});

describe('Route protection, redirect safety, and ownership checks', () => {
  it('prevents open redirects in next query parameter', () => {
    assert.equal(sanitizeNextPath(null), '/dashboard');
    assert.equal(sanitizeNextPath('https://evil.example'), '/dashboard');
    assert.equal(sanitizeNextPath('//evil.example/phish'), '/dashboard');
    assert.equal(sanitizeNextPath('/\\evil.example'), '/dashboard');
    assert.equal(sanitizeNextPath('/editor/wf-123'), '/editor/wf-123');
    assert.equal(sanitizeNextPath('/dashboard'), '/dashboard');
  });

  it('evaluates protected route transitions without premature redirects', () => {
    // Still initializing session -> loading (prevents flickering redirect!)
    assert.deepEqual(
      evaluateProtectedRouteAccess({
        initialized: false,
        isAuthenticated: false,
        currentPath: '/dashboard',
      }),
      { status: 'loading' }
    );

    // Initialized + signed out -> redirect to login with safe return path
    assert.deepEqual(
      evaluateProtectedRouteAccess({
        initialized: true,
        isAuthenticated: false,
        currentPath: '/editor/wf-abc',
      }),
      { status: 'redirect', to: '/login?next=%2Feditor%2Fwf-abc' }
    );

    // Initialized + signed in -> allow access
    assert.deepEqual(
      evaluateProtectedRouteAccess({
        initialized: true,
        isAuthenticated: true,
        currentPath: '/dashboard',
      }),
      { status: 'allow' }
    );
  });

  it('enforces workflow ownership checks', () => {
    assert.equal(
      canUserAccessWorkflow({
        currentUserId: null,
        workflowOwnerId: 'user-1',
      }),
      false
    );
    assert.equal(
      canUserAccessWorkflow({
        currentUserId: 'user-2',
        workflowOwnerId: 'user-1',
      }),
      false
    );
    assert.equal(
      canUserAccessWorkflow({
        currentUserId: 'user-1',
        workflowOwnerId: 'user-1',
      }),
      true
    );
    assert.equal(
      canUserAccessWorkflow({
        currentUserId: 'user-1',
        workflowOwnerId: null,
        isLocalOnlyWorkflow: false,
      }),
      false
    );
    assert.equal(
      canUserAccessWorkflow({
        currentUserId: 'user-1',
        workflowOwnerId: null,
        isLocalOnlyWorkflow: true,
      }),
      true
    );
  });
});
