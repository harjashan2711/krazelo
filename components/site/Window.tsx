/** A product window (title bar, traffic-light dots, body), the frame every product view on the site sits in. */
export function Window({
  title,
  children,
  className,
  bodyClassName = "s-window-body",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={`s-window ${className ?? ""}`}>
      <div className="s-window-bar" aria-hidden="true">
        <span className="s-dots">
          <span />
          <span />
          <span />
        </span>
        <span className="s-window-title s-mono">{title}</span>
        <span />
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
