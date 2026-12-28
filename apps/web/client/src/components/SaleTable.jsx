import { EmptyState, StatusBadge, formatDate, formatPrice } from './ui.jsx';

const fullName = (p) => [p?.name, p?.surname].filter(Boolean).join(' ') || '—';

/** Read-only table of sales (administrator views). */
export default function SaleTable({ sales, emptyText = 'No hay ventas.' }) {
  if (!sales.length) return <EmptyState icon="receipt">{emptyText}</EmptyState>;
  return (
    <div className="panel p-0">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0 table-responsive-stack">
          <thead>
            <tr><th>Producto</th><th>Vendedor</th><th>Comprador</th><th>Precio</th><th>Fecha</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.saleId}>
                <td data-label="Producto"><a href={`/products/${s.product?.productId}`}>{s.product?.title}</a></td>
                <td data-label="Vendedor">{fullName(s.seller)}</td>
                <td data-label="Comprador">{fullName(s.purchaser)}</td>
                <td data-label="Precio">{formatPrice(s.product?.price)}</td>
                <td data-label="Fecha">{formatDate(s.datetime)}</td>
                <td data-label="Estado"><StatusBadge status={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
