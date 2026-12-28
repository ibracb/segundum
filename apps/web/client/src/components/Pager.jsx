/** Previous/next pager for paged HAL responses ({ number, totalPages, totalElements }). */
export default function Pager({ page, onChange }) {
  if (!page || page.totalPages <= 1) return null;
  return (
    <nav className="d-flex justify-content-between align-items-center mt-3" aria-label="Paginación">
      <span className="text-muted small">{page.totalElements} resultados · página {page.number + 1} de {page.totalPages}</span>
      <div className="btn-group">
        <button className="btn btn-sm btn-outline-secondary" disabled={page.number === 0} onClick={() => onChange(page.number - 1)}>
          <i className="bi bi-chevron-left" /> Anterior
        </button>
        <button className="btn btn-sm btn-outline-secondary" disabled={page.number >= page.totalPages - 1} onClick={() => onChange(page.number + 1)}>
          Siguiente <i className="bi bi-chevron-right" />
        </button>
      </div>
    </nav>
  );
}
