export function evaluatePasswordStrength(password) {
  if (!password) return { label: '', color: 'secondary', pct: 0 };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) {
    return {
      label: 'Weak (use 8+ chars with numbers & symbols)',
      color: 'danger',
      pct: 33,
    };
  }
  if (score <= 3) {
    return {
      label: 'Fair (add uppercase & symbols to strengthen)',
      color: 'warning',
      pct: 66,
    };
  }
  return { label: 'Strong password', color: 'success', pct: 100 };
}
