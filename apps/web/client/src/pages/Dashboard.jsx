import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { ErrorAlert, PageHeader, Spinner, Stars } from '../components/ui.jsx';

export default function Dashboard() {
  const user = useAuth();
  // Four parallel requests with Promise.all
  const { data, loading, error, reload } = useFetch(
    () => Promise.all([api.stats(user.id), api.userRatings(user.id), api.drafts(user.id), api.forSale(user.id)]),
    [user.id],
  );

  if (loading) return <Spinner />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  const [stats, ratings, drafts, forSale] = data;

  const cards = [
    { value: stats.sales, label: 'Ventas completadas' },
    { value: stats.purchases, label: 'Compras completadas' },
    { value: forSale.length, label: 'Productos en venta' },
    { value: drafts.length, label: 'Borradores' },
  ];

  return (
    <>
      <PageHeader title={`Hola, ${user.fullName.split(' ')[0]}`} />

      <div className="stat-grid mb-4">
        {cards.map((c) => (
          <div className="stat" key={c.label}>
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <div className="panel h-100">
            <h2 className="h6 text-uppercase text-muted">Como vendedor</h2>
            <Stars value={ratings.averageRatingAsSeller} />
            <p className="mb-0"><strong>{Number(ratings.averageRatingAsSeller || 0).toFixed(1)}</strong> · {ratings.ratingsAsSeller} valoraciones</p>
          </div>
        </div>
        <div className="col-12 col-md-6">
          <div className="panel h-100">
            <h2 className="h6 text-uppercase text-muted">Como comprador</h2>
            <Stars value={ratings.averageRatingAsPurchaser} />
            <p className="mb-0"><strong>{Number(ratings.averageRatingAsPurchaser || 0).toFixed(1)}</strong> · {ratings.ratingsAsPurchaser} valoraciones</p>
          </div>
        </div>
      </div>
    </>
  );
}
