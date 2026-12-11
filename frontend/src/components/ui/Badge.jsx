export default function Badge({ inverted = false, children, className = '' }) {
  return (
    <span className={`ui-badge ${inverted ? 'ui-badge-inverted' : ''} ${className}`.trim()}>
      {children}
    </span>
  );
}
