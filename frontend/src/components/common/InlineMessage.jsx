export function InlineMessage({ children, tone = 'error' }) {
  if (!children) return null;
  return <div role={tone === 'error' ? 'alert' : 'status'} className={tone === 'error' ? 'alert-error' : 'alert-success'}>{children}</div>;
}
