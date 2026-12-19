import { evaluatePasswordStrength } from '../utils/passwordUtils';

export default function PasswordStrengthMeter({ password }) {
  if (!password) return null;
  const strength = evaluatePasswordStrength(password);

  return (
    <div className="mt-2 auth-strength-wrap" aria-live="polite">
      <div className="progress" style={{ height: 5 }}>
        <div
          className={`progress-bar bg-${strength.color}`}
          role="progressbar"
          aria-valuenow={strength.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ width: `${strength.pct}%` }}
        />
      </div>
      <small className={`text-${strength.color} d-block mt-1 text-break`}>
        {strength.label}
      </small>
    </div>
  );
}
