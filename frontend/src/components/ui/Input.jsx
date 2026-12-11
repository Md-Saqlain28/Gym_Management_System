import { useState } from 'react';

export default function Input({
  label,
  type = 'text',
  error = '',
  valid = false,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="ui-input-wrap">
      <input
        className={`ui-input ${error ? 'ui-input-error' : ''} ${className}`.trim()}
        type={inputType}
        placeholder=" "
        aria-invalid={Boolean(error)}
        {...props}
      />
      {label && <label className="ui-input-label">{label}</label>}
      {isPassword && (
        <button
          type="button"
          onClick={() => setShowPassword((s) => !s)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          style={{
            position: 'absolute',
            right: 10,
            top: 12,
            background: 'none',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            fontSize: '0.75rem',
          }}
        >
          {showPassword ? 'HIDE' : 'SHOW'}
        </button>
      )}
      {!isPassword && valid && !error && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: 12,
            top: 14,
            color: 'var(--text-primary)',
            fontSize: '0.85rem',
          }}
        >
          ✓
        </span>
      )}
      {error && (
        <p style={{ fontSize: '0.78rem', color: 'var(--text-primary)', marginTop: 4 }}>
          ! {error}
        </p>
      )}
    </div>
  );
}
