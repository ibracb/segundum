import { useState } from 'react';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { EmptyState, ErrorAlert, PageHeader, SALE_STATUS, Spinner, StatusBadge, formatDate, formatPrice, ConfirmButton } from '../components/ui.jsx';

const fullName = (p) => [p?.name, p?.surname].filter(Boolean).join(' ') || '—';

export default function Sales() {
  const user = useAuth();
  const notify = useToast();
  const [role, setRole] = useState('purchaser'); // purchaser | seller
  const [status, setStatus] = useState('');

  const { data: sales, loading, error, reload } = useFetch(
    () => (role === 'seller' ? api.salesAsSeller(user.id, status) : api.salesAsPurchaser(user.id, status)),
    [user.id, role, status],
  );

  async function act(saleId, action, body, okMessage) {
    try {
      await api.saleAction(saleId, action, body);
      notify(okMessage);
      reload();
    } catch (e) { notify(e.message, 'danger'); }
  }

  /** Actions available for each role and status (sale-service state machine). */
  function actions(s) {
    if (role === 'seller') {
      const body = { sellerId: user.id };
      if (s.status === 'PENDING') return (
        <>
          <button className="btn btn-sm btn-success" onClick={() => act(s.saleId, 'reserve', body, 'Venta reservada.')}>Reservar</button>
          <ConfirmButton message="¿Rechazar?" onConfirm={() => act(s.saleId, 'reject', body, 'Propuesta rechazada.')}>Rechazar</ConfirmButton>
        </>
      );
      if (s.status === 'RESERVED') return (
        <>
          <button className="btn btn-sm btn-primary" onClick={() => act(s.saleId, 'complete', body, 'Venta completada.')}>Completar</button>
          <ConfirmButton message="¿Cancelar?" onConfirm={() => act(s.saleId, 'cancel-by-seller', body, 'Venta cancelada.')}>Cancelar</ConfirmButton>
        </>
      );
    } else if (s.status === 'RESERVED') {
      return <ConfirmButton message="¿Cancelar?" onConfirm={() => act(s.saleId, 'cancel-by-purchaser', { purchaserId: user.id }, 'Compra cancelada.')}>Cancelar compra</ConfirmButton>;
    }
    return <span className="text-muted small">—</span>;
  }

  return (
    <>
      <PageHeader title="Compras y ventas" />

      <div className="d-flex flex-wrap gap-2 justify-content-between mb-3">
        <div className="btn-group" role="group" aria-label="Rol">
          <button className={`btn ${role === 'purchaser' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setRole('purchaser')}>Mis compras</button>
          <button className={`btn ${role === 'seller' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setRole('seller')}>Mis ventas</button>
        </div>
        <select className="form-select w-auto" aria-label="Filtrar por estado" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(SALE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {loading && <Spinner />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && sales?.length === 0 && (
        <EmptyState icon="receipt">{role === 'seller' ? 'Todavía no has recibido propuestas de compra.' : 'Aún no has propuesto ninguna compra. Explora el catálogo.'}</EmptyState>
      )}

      {sales?.length > 0 && (
        <div className="panel p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 table-responsive-stack">
              <thead>
                <tr><th>Producto</th><th>{role === 'seller' ? 'Comprador' : 'Vendedor'}</th><th>Precio</th><th>Fecha</th><th>Estado</th><th className="text-end">Acciones</th></tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.saleId}>
                    <td data-label="Producto"><a href={`/products/${s.product?.productId}`}>{s.product?.title}</a></td>
                    <td data-label={role === 'seller' ? 'Comprador' : 'Vendedor'}>{fullName(role === 'seller' ? s.purchaser : s.seller)}</td>
                    <td data-label="Precio">{formatPrice(s.product?.price)}</td>
                    <td data-label="Fecha">{formatDate(s.datetime)}</td>
                    <td data-label="Estado"><StatusBadge status={s.status} /></td>
                    <td className="text-end"><div className="d-inline-flex flex-wrap gap-1 justify-content-end">{actions(s)}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
