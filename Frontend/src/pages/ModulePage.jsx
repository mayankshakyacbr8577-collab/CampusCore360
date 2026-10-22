import "../App.css";

function ModulePage({ title, description }) {
  return (
    <div className="erp-module-page">
      <div className="erp-module-card">
        <span className="erp-welcome">CAMPUSCORE360</span>

        <h1>{title}</h1>

        <p>{description}</p>

        <div className="module-coming-soon">
          Module is ready for development.
        </div>
      </div>
    </div>
  );
}

export default ModulePage;
