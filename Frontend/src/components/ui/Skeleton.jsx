import "./ui.css";

function Skeleton({ variant = "text", rows = 3, className = "" }) {
  if (variant === "rows") {
    return (
      <div className={className} aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="ui-skeleton ui-skeleton--row" />
        ))}
      </div>
    );
  }
  return <div className={`ui-skeleton ui-skeleton--${variant} ${className}`} aria-hidden="true" />;
}

export default Skeleton;
