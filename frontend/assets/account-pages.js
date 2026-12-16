/* Static account helper pages: /login redirect, /verify-email, /reset-password.
   No secrets are read or stored here. The session cookie is HttpOnly. */
(() => {
  'use strict';

  const ERROR_TEXT = {
    'E-NETWORK': "Couldn't reach the Zivon service. Check your connection and try again.",
    'E-SERVICE-UNAVAILABLE': 'The Zivon service is unavailable right now.',
    'E-TOKEN-INVALID': 'That link is invalid or has expired. Request a new one.',
    'E-VALIDATION': "Some of the details aren't valid. Check the form and try again.",
    'E-AUTH-INVALID': "Those sign-in details didn't match.",
    'E-RATE-LIMIT': 'Too many requests. Wait a moment and try again.',
    'E-AUTH-REQUIRED': 'Your session has ended. Sign in again.',
  };

  const REASON_TEXT = {
    invalid_email: 'Enter a valid email address.',
    too_short: 'The password must be at least 10 characters.',
    too_common: 'That password is too common. Choose something less easy to guess.',
    too_simple: 'That password is too simple. Mix in letters, numbers or symbols.',
    too_predictable: 'That password is too close to your email address. Choose a different one.',
    too_long: 'That value is too long.',
  };

  function showStatus(element, message, options) {
    if (!element) return;
    const opts = options || {};
    element.replaceChildren();
    element.hidden = !message;
    if (!message) return;
    element.className = 'form-status' + (opts.tone === 'error' ? ' is-error' : opts.tone === 'ok' ? ' is-ok' : '');
    element.appendChild(document.createTextNode(String(message)));
    if (opts.code) {
      const code = document.createElement('span');
      code.className = 'app-error-code';
      code.textContent = ' ' + opts.code;
      element.appendChild(code);
    }
  }

  function messageFor(code, data) {
    const reason = data && data.reason ? String(data.reason) : '';
    if (code === 'E-VALIDATION' && reason && REASON_TEXT[reason]) return REASON_TEXT[reason];
    return ERROR_TEXT[code] || 'Something went wrong. Try again.';
  }

  async function postJson(path, body) {
    let response;
    try {
      response = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (_err) {
      throw { code: 'E-NETWORK', message: ERROR_TEXT['E-NETWORK'] };
    }
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_err) {
      data = null;
    }
    if (!response.ok) {
      const code = data && typeof data.code === 'string' ? data.code : 'E-SERVICE-UNAVAILABLE';
      throw { code: code, data: data, status: response.status };
    }
    if (data === null && text !== '') {
      throw { code: 'E-SERVICE-UNAVAILABLE', data: { detail: 'unreadable response' } };
    }
    return data;
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
      button.disabled = true;
      if (label) button.textContent = label;
    } else {
      button.disabled = false;
      if (button.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
    }
  }

  function errorOptions(error) {
    const code = error && error.code ? String(error.code) : 'E-UNKNOWN';
    let message = messageFor(code, error && error.data);
    if (code === 'E-SERVICE-UNAVAILABLE' && error && error.data && error.data.detail) {
      message = `The Zivon service is unavailable right now (${error.data.detail}).`;
    } else if (code === 'E-NETWORK') {
      message = ERROR_TEXT['E-NETWORK'];
    }
    return { tone: 'error', code: code, message: message };
  }

  function showError(element, error) {
    const info = errorOptions(error);
    showStatus(element, info.message, { tone: 'error', code: info.code });
  }

  function init() {
    const page = document.body.getAttribute('data-account-page');
    if (page === 'login-redirect') {
      window.location.replace('/app/#/login' + window.location.search);
      return;
    }

    if (page === 'verify-email') {
      const status = document.getElementById('verify-status');
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token') || '';
      if (!token) {
        showStatus(status, 'This verification link is missing its token. Open the link from your email again.', {
          tone: 'error',
          code: 'E-TOKEN-INVALID',
        });
        return;
      }
      showStatus(status, 'Verifying your email…');
      postJson('/v1/auth/verify-email', { token: token })
        .then(() => {
          showStatus(status, 'Email verified. You can sign in now.', { tone: 'ok' });
          const done = document.getElementById('verify-next');
          if (done) done.hidden = false;
        })
        .catch((error) => {
          showError(status, error);
        });
      return;
    }

    if (page === 'reset-password') {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token') || '';
      const emailForm = document.getElementById('reset-email-form');
      const passwordForm = document.getElementById('reset-password-form');
      const emailStatus = document.getElementById('reset-email-status');
      const passwordStatus = document.getElementById('reset-password-status');
      const intro = document.getElementById('reset-intro');
      if (token) {
        if (emailForm) emailForm.hidden = true;
        if (passwordForm) passwordForm.hidden = false;
        if (intro) intro.textContent = 'Choose a new password for your account. The reset link works once.';
        const password = document.getElementById('reset-new-password');
        const confirm = document.getElementById('reset-confirm-password');
        if (passwordForm) {
          passwordForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (passwordForm.dataset.busy === '1') return;
            if (!password.value || password.value.length < 10) {
              showStatus(passwordStatus, 'Use at least 10 characters for the new password.', { tone: 'error' });
              return;
            }
            if (password.value !== confirm.value) {
              showStatus(passwordStatus, 'The two passwords do not match.', { tone: 'error' });
              return;
            }
            passwordForm.dataset.busy = '1';
            const button = passwordForm.querySelector('button[type="submit"]');
            setBusy(button, true, 'Saving…');
            showStatus(passwordStatus, 'Saving your new password…');
            try {
              await postJson('/v1/auth/reset-password', { token: token, new_password: password.value });
              showStatus(passwordStatus, 'Password changed. Sign in with your new password.', { tone: 'ok' });
              passwordForm.hidden = true;
              const done = document.getElementById('reset-next');
              if (done) done.hidden = false;
            } catch (error) {
              passwordForm.dataset.busy = '0';
              setBusy(button, false);
              showError(passwordStatus, error);
            }
          });
        }
      } else {
        if (passwordForm) passwordForm.hidden = true;
        if (emailForm) emailForm.hidden = false;
        if (intro) intro.textContent = 'Enter the email on your account. If it matches an account, Zivon sends a reset link.';
        if (emailForm) {
          emailForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (emailForm.dataset.busy === '1') return;
            const email = document.getElementById('reset-email');
            if (!email.value.trim()) {
              showStatus(emailStatus, 'Enter your email address.', { tone: 'error' });
              return;
            }
            emailForm.dataset.busy = '1';
            const button = emailForm.querySelector('button[type="submit"]');
            setBusy(button, true, 'Sending…');
            showStatus(emailStatus, 'Requesting a reset link…');
            try {
              await postJson('/v1/auth/request-password-reset', { email: email.value.trim() });
              showStatus(
                emailStatus,
                'If an account exists for that address, a reset link is on its way. Check your inbox.',
                { tone: 'ok' }
              );
              emailForm.dataset.busy = '0';
              setBusy(button, false);
            } catch (error) {
              emailForm.dataset.busy = '0';
              setBusy(button, false);
              showError(emailStatus, error);
            }
          });
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
