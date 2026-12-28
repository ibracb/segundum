import { useState } from 'react';
import { api } from '../services/index.js';
import { useFetch } from '../hooks/useFetch.js';
import Pager from '../components/Pager.jsx';
import { EmptyState, ErrorAlert, PageHeader, Spinner, formatDate, formatPrice } from '../components/ui.jsx';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Monthly ranking of products by number of views (GET /products/history/...). */
export default function ProductHistory() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [pageNumber, setPageNumber] = useState(0);
  const years = Array.from({ length: now.getFullYear() - 2023 }, (_, i) => now.getFullYear() - i);

  const { data, loading, error, reload } = useFetch(() => api.history(year, month, pageNumber, 10), [year, month, pageNumber]);

  return (
    <>
      <PageHeader title="Productos más vistos" />
      <div className="d-flex gap-2 mb-3">
        <select className="form-select w-auto" aria-label="Mes" value={month} onChange={(e) => { setMonth(Number(e.target.value)); setPageNumber(0); }}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select className="form-select w-auto" aria-label="Año" value={year} onChange={(e) => { setYear(Number(e.target.value)); setPageNumber(0); }}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {loading && <Spinner />}
      <ErrorAlert error={error} onRetry={reload} />
      {data && data.items.length === 0 && <EmptyState icon="bar-chart">No se publicó ningún producto en ese mes.</EmptyState>}
      {data && data.items.length > 0 && (
        <>
          <div className="panel p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 table-responsive-stack">
                <thead><tr><th>#</th><th>Producto</th><th>Categoría</th><th>Precio</th><th>Publicado</th><th>Visitas</th></tr></thead>
                <tbody>
                  {data.items.map((p, i) => (
                    <tr key={p.productId}>
                      <td data-label="Puesto">{pageNumber * 10 + i + 1}</td>
                      <td data-label="Producto"><a href={`/products/${p.productId}`}>{p.title}</a></td>
                      <td data-label="Categoría">{p.categoryName}</td>
                      <td data-label="Precio">{formatPrice(p.price)}</td>
                      <td data-label="Publicado">{formatDate(p.publicationDate)}</td>
                      <td data-label="Visitas"><strong>{p.views}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pager page={data.page} onChange={setPageNumber} />
        </>
      )}
    </>
  );
}
