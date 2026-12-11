export default function Button({
  variant = 'primary',
  children,
  className = '',
  ...props
}) {
  return (
    <button className={`ui-btn ui-btn-${variant} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}
