import { useState } from 'react';
import { api } from '../services/index.js';
import { useFetch } from '../hooks/useFetch.js';
import Pager from '../components/Pager.jsx';
import SaleTable from '../components/SaleTable.jsx';
import { ErrorAlert, PageHeader, SALE_STATUS, Spinner } from '../components/ui.jsx';

export default function AdminSales() {
  const [filters, setFilters] = useState({ status: '', sellerId: '', purchaserId: '' });
  const [pageNumber, setPageNumber] = useState(0);

  const users = useFetch(() => api.users(), []);
  const { data, loading, error, reload } = useFetch(
    () => api.searchSales({ ...filters, page: pageNumber, size: 10 }),
    [filters.status, filters.sellerId, filters.purchaserId, pageNumber],
  );

  const set = (key) => (e) => { setFilters((f) => ({ ...f, [key]: e.target.value })); setPageNumber(0); };
  const people = (users.data || []).filter((u) => !u.roles?.includes('ADMINISTRATOR'));

  return (
    <>
      <PageHeader title="Todas las ventas" />
      <div className="row g-2 mb-3">
        <div className="col-12 col-md-4">
          <select className="form-select" aria-label="Estado" value={filters.status} onChange={set('status')}>
            <option value="">Todos los estados</option>
            {Object.entries(SALE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="col-12 col-md-4">
          <select className="form-select" aria-label="Vendedor" value={filters.sellerId} onChange={set('sellerId')}>
            <option value="">Cualquier vendedor</option>
            {people.map((u) => <option key={u.id} value={u.id}>{u.name} {u.surname}</option>)}
          </select>
        </div>
        <div className="col-12 col-md-4">
          <select className="form-select" aria-label="Comprador" value={filters.purchaserId} onChange={set('purchaserId')}>
            <option value="">Cualquier comprador</option>
            {people.map((u) => <option key={u.id} value={u.id}>{u.name} {u.surname}</option>)}
          </select>
        </div>
      </div>

      {loading && <Spinner />}
      <ErrorAlert error={error} onRetry={reload} />
      {data && (
        <>
          <SaleTable sales={data.items} emptyText="No hay ventas con esos filtros." />
          <Pager page={data.page} onChange={setPageNumber} />
        </>
      )}
    </>
  );
}
