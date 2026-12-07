import "./ui.css";

function PageHeader({ eyebrow, title, subtitle, actions, className = "" }) {
  return (
    <div className={`ui-page-header ${className}`}>
      <div className="ui-page-header__text">
        {eyebrow && <span className="ui-page-header__eyebrow">{eyebrow}</span>}
        {title && <h1 className="ui-page-header__title">{title}</h1>}
        {subtitle && <p className="ui-page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-header__actions">{actions}</div>}
    </div>
  );
}

export default PageHeader;
