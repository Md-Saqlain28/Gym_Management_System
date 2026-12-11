export default function Toast({ message, onClose }) {
  if (!message) return null;
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        background: 'var(--btn-primary-bg)',
        color: 'var(--btn-primary-fg)',
        padding: '12px 16px',
        borderRadius: 'var(--radius)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        zIndex: 1000,
        fontWeight: 600,
        fontSize: '0.9rem',
      }}
    >
      <span>{message}</span>
      {onClose && (
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            fontWeight: 700,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
