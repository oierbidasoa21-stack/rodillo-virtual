/** What shows while a section's code arrives (T25): never a blank screen. */
export default function Loading({
  label = 'Cargando…',
  overlay = false,
}: {
  label?: string;
  overlay?: boolean;
}) {
  return (
    <div className={overlay ? 'loading loading-overlay' : 'loading'} role="status">
      <span className="loading-dot" aria-hidden="true" />
      {label}
    </div>
  );
}
