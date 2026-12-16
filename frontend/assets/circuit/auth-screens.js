/* Circuit — account entry and recovery screens (same-origin Zivon API). */

import {
  h, icon, api, apiEnabled, describeApiProblem, navigate, routeHref,
} from './core.js';

const PASSWORD_LENGTH = 10;
const REASON_COPY = {
  too_short: `Use at least ${PASSWORD_LENGTH} characters.`,
  too_long: 'That password is too long. Use at most 128 characters.',
  too_common: 'That password is too common. Choose something less predictable.',
  too_simple: 'That password is too simple. Use a mix of characters.',
  too_predictable: 'That password is too close to your email address.',
  invalid_language: 'Choose English, Hindi or Hinglish.',
  invalid_email: 'Enter a valid email address.',
  invalid_board: 'Choose a board.',
  invalid_class: 'Choose a class from the list.',
};

export function authProblemText(problem, context = '') {
  if (!problem) return 'Something went wrong. Please try again.';
  if (problem.code === 'E-VALIDATION') {
    const reason = problem.payload?.reason;
    if (reason && REASON_COPY[reason]) return REASON_COPY[reason];
    return 'Check the fields and try again.';
  }
  if (problem.code === 'E-AUTH-INVALID') {
    return context === 'delete'
      ? 'That password did not match the account.'
      : 'That email and password did not match. Check them and try again.';
  }
  return describeApiProblem(problem);
}

function notifyAuth() {
  window.dispatchEvent(new CustomEvent('zivon:auth'));
}

function safeNext(query, fallback = 'dashboard') {
  const raw = String(query?.get('next') || '').replace(/^\/+/, '');
  if (!raw || raw.includes('..') || raw.includes('\\') || raw.includes(':')) return fallback;
  if (/^(dashboard|progress|settings|personalized|tests|swot|admin|personalized\/session\/[a-zA-Z0-9-]+)$/.test(raw)) return raw;
  return fallback;
}

function formField({ id, label, type = 'text', value = '', autocomplete = '', required = false, minLength, maxLength, hint, placeholder, inputmode, name }) {
  const control = h('input', {
    id, name: name || id, type, value, autocomplete, required, minlength: minLength, maxlength: maxLength,
    placeholder, inputmode, spellcheck: type === 'email' ? 'false' : null,
  });
  return {
    control,
    element: h('div', { class: 'field' },
      h('label', { for: id, text: label }),
      control,
      hint ? h('p', { class: 'field-hint', text: hint }) : null,
    ),
  };
}

function selectField({ id, label, options, value, hint, name }) {
  const control = h('select', { id, name: name || id });
  for (const [optionValue, optionLabel] of options) {
    control.append(h('option', { value: optionValue, selected: String(optionValue) === String(value), text: optionLabel }));
  }
  return {
    control,
    element: h('div', { class: 'field' }, h('label', { for: id, text: label }), control, hint ? h('p', { class: 'field-hint', text: hint }) : null),
  };
}

function passwordToggle(inputs) {
  const id = `show-password-${Math.random().toString(36).slice(2, 8)}`;
  const checkbox = h('input', { type: 'checkbox', id });
  checkbox.addEventListener('change', () => {
    for (const input of inputs) input.type = checkbox.checked ? 'text' : 'password';
  });
  return h('label', { class: 'check-toggle', for: id }, checkbox, h('span', { text: 'Show password' }));
}

function authAside() {
  return h('aside', { class: 'auth-aside', 'aria-label': 'About accounts' },
    h('p', { class: 'eyebrow', text: 'No account needed to read' }),
    h('h2', { text: 'An account adds continuity — not permission to learn.' }),
    h('ul', { class: 'auth-aside-list' },
      h('li', {}, h('span', { html: icon('book', 18) }), h('span', { text: 'All 10 published lessons, checks and simulations stay open to guests.' })),
      h('li', {}, h('span', { html: icon('layers', 18) }), h('span', { text: 'Signing in connects progress sync, personalized study and saved practice history on the backend.' })),
      h('li', {}, h('span', { html: icon('shield', 18) }), h('span', { text: 'We ask for no phone number, school name or address.' })),
    ),
    h('a', { class: 'text-link', href: routeHref('catalogue') }, h('span', { text: 'Browse lessons without signing in' }), h('span', { html: icon('arrowRight', 15) })),
  );
}

function authShell(inner) {
  return h('div', { class: 'page page-auth' },
    h('div', { class: 'auth-layout' }, h('section', { class: 'auth-main' }, inner), authAside()),
  );
}

function serviceNotice() {
  if (apiEnabled()) return null;
  return h('div', { class: 'state-card state-card-compact', role: 'note' },
    h('span', { class: 'state-icon', 'aria-hidden': 'true', html: icon('info', 20) }),
    h('div', {},
      h('strong', { text: 'Account service is not attached to this preview.' }),
      h('p', { text: 'The form is wired to the Zivon account API. Submitting it here will report the missing connection rather than pretend to sign you in. Reading, checks, practice and speaking rehearsal work without an account.' }),
    ),
  );
}

export function loginScreen({ route }) {
  const next = safeNext(route.query);
  const nextParam = next === 'dashboard' ? '' : next;
  const email = formField({ id: 'login-email', label: 'Email', type: 'email', autocomplete: 'email', required: true, maxLength: 254 });
  const password = formField({ id: 'login-password', label: 'Password', type: 'password', autocomplete: 'current-password', required: true, minLength: PASSWORD_LENGTH });
  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large btn-block' }, h('span', { text: 'Sign in' }), h('span', { html: icon('arrowRight', 18) }));
  const form = h('form', { class: 'auth-form', method: 'post', action: '/v1/auth/login' },
    email.element, password.element, passwordToggle([password.control]), status, submit,
  );
  let busy = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    submit.disabled = true;
    status.className = 'form-status';
    status.textContent = 'Signing in…';
    try {
      const result = await api.request('/v1/auth/login', {
        method: 'POST',
        body: { email: email.control.value.trim(), password: password.control.value },
      });
      api.session = result;
      notifyAuth();
      status.textContent = 'Signed in. Opening your study desk…';
      navigate(next, {}, { replace: true });
    } catch (problem) {
      status.className = 'form-status is-error';
      status.textContent = authProblemText(problem);
      submit.disabled = false;
    } finally {
      busy = false;
    }
  });

  const inner = h('div', { class: 'auth-card' },
    h('p', { class: 'eyebrow', text: 'Welcome back' }),
    h('h1', { text: 'Sign in to continue your thread.' }),
    h('p', { class: 'page-lede', text: 'Your lessons stay open without an account. Signing in is for synced progress, personalized study and account controls.' }),
    serviceNotice(),
    form,
    h('div', { class: 'auth-links' },
      h('a', { class: 'text-link', href: routeHref('forgot-password') }, h('span', { text: 'Forgot password?' })),
      h('a', { class: 'text-link', href: routeHref('signup', nextParam ? { next: nextParam } : {}) }, h('span', { text: 'Create an account' })),
    ),
  );
  return { element: authShell(inner), cleanup() {} };
}

export function signupScreen({ route }) {
  const next = safeNext(route.query);
  const nextParam = next === 'dashboard' ? '' : next;
  const name = formField({ id: 'signup-name', label: 'Display name (optional)', autocomplete: 'nickname', maxLength: 80, hint: 'A nickname is fine. Do not use your full legal name.' });
  const email = formField({ id: 'signup-email', label: 'Email', type: 'email', autocomplete: 'email', required: true, maxLength: 254 });
  const password = formField({ id: 'signup-password', label: 'Password', type: 'password', autocomplete: 'new-password', required: true, minLength: PASSWORD_LENGTH, hint: 'At least 10 characters. Avoid your email address or a common password.' });
  const confirm = formField({ id: 'signup-confirm', label: 'Confirm password', type: 'password', autocomplete: 'new-password', required: true, minLength: PASSWORD_LENGTH });
  const classField = selectField({
    id: 'signup-class', label: 'Class', value: '',
    options: [['', 'Not sure yet'], ['9', 'Class 9'], ['10', 'Class 10'], ['11', 'Class 11'], ['12', 'Class 12']],
  });
  const boardField = selectField({
    id: 'signup-board', label: 'Board', value: 'CBSE',
    options: [['CBSE', 'CBSE'], ['State board', 'State board'], ['Other', 'Other']],
  });
  const languageField = selectField({
    id: 'signup-language', label: 'Preferred language', value: 'en-IN',
    options: [['en-IN', 'English'], ['hi-IN', 'हिंदी'], ['hinglish', 'Hinglish']],
  });
  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large btn-block' }, h('span', { text: 'Create account' }), h('span', { html: icon('arrowRight', 18) }));
  const form = h('form', { class: 'auth-form', method: 'post', action: '/v1/auth/register' },
    name.element, email.element, password.element, confirm.element,
    h('div', { class: 'field-row' }, classField.element, boardField.element),
    languageField.element,
    passwordToggle([password.control, confirm.control]),
    status, submit,
  );
  let busy = false;
  confirm.control.addEventListener('input', () => confirm.control.setCustomValidity(''));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    if (password.control.value !== confirm.control.value) {
      confirm.control.setCustomValidity('The passwords do not match.');
      confirm.control.reportValidity();
      return;
    }
    busy = true;
    submit.disabled = true;
    status.className = 'form-status';
    status.textContent = 'Creating your account…';
    try {
      const body = {
        email: email.control.value.trim(),
        password: password.control.value,
        display_name: name.control.value.trim() || undefined,
        class_level: classField.control.value ? Number(classField.control.value) : undefined,
        board: boardField.control.value,
        language: languageField.control.value,
      };
      const result = await api.request('/v1/auth/register', { method: 'POST', body });
      api.session = result;
      notifyAuth();
      status.textContent = 'Account created. Opening your study desk…';
      navigate(next, {}, { replace: true });
    } catch (problem) {
      status.className = 'form-status is-error';
      status.textContent = authProblemText(problem);
      submit.disabled = false;
    } finally {
      busy = false;
    }
  });

  const inner = h('div', { class: 'auth-card' },
    h('p', { class: 'eyebrow', text: 'Create an account' }),
    h('h1', { text: 'Keep your place between visits.' }),
    h('p', { class: 'page-lede', text: 'An account stores your progress, bookmarks and personalized study on the Zivon backend. Verify your email when the message arrives.' }),
    serviceNotice(),
    form,
    h('div', { class: 'auth-links' },
      h('a', { class: 'text-link', href: routeHref('login', nextParam ? { next: nextParam } : {}) }, h('span', { text: 'Already have an account? Sign in' })),
    ),
  );
  return { element: authShell(inner), cleanup() {} };
}

export function forgotPasswordScreen() {
  const email = formField({ id: 'forgot-email', label: 'Email', type: 'email', autocomplete: 'email', required: true, maxLength: 254 });
  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large btn-block' }, h('span', { text: 'Send reset link' }));
  const form = h('form', { class: 'auth-form', method: 'post', action: '/v1/auth/request-password-reset' },
    email.element, status, submit,
  );
  let busy = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    submit.disabled = true;
    status.className = 'form-status';
    status.textContent = 'Sending request…';
    try {
      await api.request('/v1/auth/request-password-reset', { method: 'POST', body: { email: email.control.value.trim() } });
      status.textContent = 'If an account exists for that address, a password-reset link has been sent. Check your inbox and spam folder.';
    } catch (problem) {
      status.className = 'form-status is-error';
      status.textContent = authProblemText(problem);
      submit.disabled = false;
    } finally {
      busy = false;
    }
  });
  const inner = h('div', { class: 'auth-card' },
    h('p', { class: 'eyebrow', text: 'Account recovery' }),
    h('h1', { text: 'Reset your password.' }),
    h('p', { class: 'page-lede', text: 'Enter the email address on your account. The response is the same whether or not an account exists.' }),
    serviceNotice(), form,
    h('div', { class: 'auth-links' }, h('a', { class: 'text-link', href: routeHref('login') }, h('span', { text: 'Back to sign in' }))),
  );
  return { element: authShell(inner), cleanup() {} };
}

export function resetPasswordScreen({ route }) {
  const token = route.query.get('token') || '';
  const newPassword = formField({ id: 'reset-password', label: 'New password', type: 'password', autocomplete: 'new-password', required: true, minLength: PASSWORD_LENGTH, hint: 'At least 10 characters.' });
  const confirm = formField({ id: 'reset-confirm', label: 'Confirm new password', type: 'password', autocomplete: 'new-password', required: true, minLength: PASSWORD_LENGTH });
  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large btn-block' }, h('span', { text: 'Save new password' }));
  const form = h('form', { class: 'auth-form', method: 'post' },
    h('input', { type: 'hidden', name: 'token', value: token }), newPassword.element, confirm.element,
    passwordToggle([newPassword.control, confirm.control]), status, submit,
  );
  let busy = false;
  if (!token) {
    status.className = 'form-status is-error';
    status.textContent = 'This reset link has no token. Request a fresh password-reset link from the sign-in page.';
    submit.disabled = true;
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !token) return;
    if (newPassword.control.value !== confirm.control.value) {
      confirm.control.setCustomValidity('The passwords do not match.');
      confirm.control.reportValidity();
      return;
    }
    busy = true;
    submit.disabled = true;
    status.className = 'form-status';
    status.textContent = 'Saving the new password…';
    try {
      await api.request('/v1/auth/reset-password', { method: 'POST', body: { token, new_password: newPassword.control.value } });
      api.forgetSession();
      notifyAuth();
      status.textContent = 'Password updated. You can sign in with the new password now.';
      form.querySelectorAll('input, button').forEach((node) => { node.disabled = true; });
      const link = h('a', { class: 'btn btn-primary', href: routeHref('login') }, h('span', { text: 'Sign in' }));
      form.after(link);
    } catch (problem) {
      status.className = 'form-status is-error';
      status.textContent = authProblemText(problem);
      submit.disabled = false;
    } finally {
      busy = false;
    }
  });
  const inner = h('div', { class: 'auth-card' },
    h('p', { class: 'eyebrow', text: 'Account recovery' }),
    h('h1', { text: 'Choose a new password.' }),
    h('p', { class: 'page-lede', text: 'The reset link works once and is tied to the account that requested it.' }),
    serviceNotice(), form,
    h('div', { class: 'auth-links' }, h('a', { class: 'text-link', href: routeHref('login') }, h('span', { text: 'Back to sign in' }))),
  );
  return { element: authShell(inner), cleanup() {} };
}

export function verifyEmailScreen({ route }) {
  const token = route.query.get('token') || '';
  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-large btn-block' }, h('span', { text: 'Verify my email' }));
  const form = h('form', { class: 'auth-form', method: 'post' }, status, submit);
  let busy = false;
  if (!token) {
    status.className = 'form-status is-error';
    status.textContent = 'This page needs the verification token from your email link. Open the complete link from the message.';
    submit.disabled = true;
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !token) return;
    busy = true;
    submit.disabled = true;
    status.className = 'form-status';
    status.textContent = 'Checking the link…';
    try {
      await api.request('/v1/auth/verify-email', { method: 'POST', body: { token } });
      status.textContent = 'Email verified. You can continue to your study desk.';
      submit.remove();
      const link = h('a', { class: 'btn btn-primary', href: routeHref('dashboard') }, h('span', { text: 'Continue' }));
      form.append(link);
    } catch (problem) {
      status.className = 'form-status is-error';
      status.textContent = authProblemText(problem);
      submit.disabled = false;
    } finally {
      busy = false;
    }
  });
  const inner = h('div', { class: 'auth-card' },
    h('p', { class: 'eyebrow', text: 'Email verification' }),
    h('h1', { text: 'Confirm your email.' }),
    h('p', { class: 'page-lede', text: 'Verification links are time-limited. If yours has expired, sign in and request a new one from account settings.' }),
    serviceNotice(), form,
    h('div', { class: 'auth-links' }, h('a', { class: 'text-link', href: routeHref('dashboard') }, h('span', { text: 'Go to the study desk' }))),
  );
  return { element: authShell(inner), cleanup() {} };
}
