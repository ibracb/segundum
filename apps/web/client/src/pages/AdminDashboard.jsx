import { Link } from 'react-router-dom';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { ErrorAlert, PageHeader, SALE_STATUS, Spinner, StatusBadge, formatPrice } from '../components/ui.jsx';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export default function AdminDashboard() {
  const user = useAuth();
  const now = new Date();
  const { data, loading, error, reload } = useFetch(async () => {
    const statuses = Object.keys(SALE_STATUS);
    const [users, total, ...byStatus] = await Promise.all([
      api.users(),
      api.searchSales({ size: 1 }),
      ...statuses.map((status) => api.searchSales({ status, size: 1 })),
    ]);
    const top = await api.history(now.getFullYear(), now.getMonth() + 1, 0, 5).catch(() => ({ items: [] }));
    return {
      users,
      totalSales: total.page?.totalElements ?? total.items.length,
      salesByStatus: statuses.map((status, i) => ({ status, count: byStatus[i].page?.totalElements ?? byStatus[i].items.length })),
      top: top.items,
    };
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;

  const { users, totalSales, salesByStatus, top } = data;
  const cards = [
    { value: users.length, label: 'Usuarios' },
    { value: users.filter((u) => u.status === 'ACTIVE').length, label: 'Usuarios activos' },
    { value: users.filter((u) => u.roles?.includes('ADMINISTRATOR')).length, label: 'Administradores' },
    { value: totalSales, label: 'Ventas totales' },
  ];

  return (
    <>
      <PageHeader title={`Panel de administración · ${user.fullName.split(' ')[0]}`} />
      <div className="stat-grid mb-4">
        {cards.map((c) => (
          <div className="stat" key={c.label}>
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <div className="panel h-100">
            <div className="d-flex justify-content-between align-items-baseline">
              <h2 className="h5">Ventas por estado</h2>
              <Link to="/sales">Ver todas</Link>
            </div>
            <ul className="list-unstyled mb-0">
              {salesByStatus.map(({ status, count }) => (
                <li key={status} className="d-flex justify-content-between align-items-center border-bottom py-2">
                  <StatusBadge status={status} />
                  <strong>{count}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="col-12 col-lg-6">
          <div className="panel h-100">
            <div className="d-flex justify-content-between align-items-baseline">
              <h2 className="h5">Más vistos de {MONTHS[now.getMonth()]}</h2>
              <Link to="/history">Ver ranking</Link>
            </div>
            {top.length === 0 ? (
              <p className="text-muted mb-0">Este mes no se ha publicado ningún producto.</p>
            ) : (
              <ol className="mb-0 ps-3">
                {top.map((p) => (
                  <li key={p.productId} className="py-1">
                    <a href={`/products/${p.productId}`}>{p.title}</a>
                    <span className="text-muted"> · {formatPrice(p.price)} · {p.views} visitas</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
