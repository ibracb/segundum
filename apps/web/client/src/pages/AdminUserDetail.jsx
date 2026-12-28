import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/index.js';
import { useFetch } from '../hooks/useFetch.js';
import RatingList from '../components/RatingList.jsx';
import SaleTable from '../components/SaleTable.jsx';
import { EmptyState, ErrorAlert, PageHeader, Spinner, Stars, formatDate, formatPrice } from '../components/ui.jsx';

const TABS = [
  ['sales', 'Ventas'], ['purchases', 'Compras'], ['products', 'En venta'], ['ratings', 'Valoraciones'],
];

export default function AdminUserDetail() {
  const { id } = useParams();
  const [tab, setTab] = useState('sales');

  const { data, loading, error, reload } = useFetch(async () => {
    const [profile, stats, ratings, asSeller, asPurchaser, sold, bought, forSale] = await Promise.all([
      api.profile(id), api.stats(id), api.userRatings(id),
      api.receivedAsSeller(id).catch(() => []),
      api.receivedAsPurchaser(id).catch(() => []),
      api.searchSales({ sellerId: id, size: 50 }),
      api.searchSales({ purchaserId: id, size: 50 }),
      api.forSale(id).catch(() => []),
    ]);
    return { profile, stats, ratings, asSeller, asPurchaser, sold: sold.items, bought: bought.items, forSale };
  }, [id]);

  if (loading) return <Spinner />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  const { profile, stats, ratings, asSeller, asPurchaser, sold, bought, forSale } = data;

  return (
    <>
      <PageHeader title={`${profile.name} ${profile.surname}`}>
        <Link className="btn btn-outline-secondary btn-sm" to="/users"><i className="bi bi-arrow-left me-1" />Usuarios</Link>
      </PageHeader>

      <div className="panel mb-3">
        <dl className="row mb-0">
          <dt className="col-5 col-md-3">Correo</dt><dd className="col-7 col-md-9">{profile.email}</dd>
          <dt className="col-5 col-md-3">Teléfono</dt><dd className="col-7 col-md-9">{profile.phone}</dd>
          <dt className="col-5 col-md-3">Nacimiento</dt><dd className="col-7 col-md-9">{formatDate(profile.birthdate)}</dd>
        </dl>
      </div>

      <div className="stat-grid mb-3">
        <div className="stat"><div className="stat-value">{stats.sales}</div><div className="stat-label">Ventas completadas</div></div>
        <div className="stat"><div className="stat-value">{stats.purchases}</div><div className="stat-label">Compras completadas</div></div>
        <div className="stat"><Stars value={ratings.averageRatingAsSeller} /><div className="stat-label">Como vendedor · {ratings.ratingsAsSeller}</div></div>
        <div className="stat"><Stars value={ratings.averageRatingAsPurchaser} /><div className="stat-label">Como comprador · {ratings.ratingsAsPurchaser}</div></div>
      </div>

      <ul className="nav nav-pills mb-3" role="tablist">
        {TABS.map(([key, label]) => (
          <li className="nav-item" key={key} role="presentation">
            <button className={`nav-link ${tab === key ? 'active' : ''}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>
          </li>
        ))}
      </ul>

      {tab === 'sales' && <SaleTable sales={sold} emptyText="Este usuario no tiene ventas." />}
      {tab === 'purchases' && <SaleTable sales={bought} emptyText="Este usuario no tiene compras." />}
      {tab === 'products' && (forSale.length === 0 ? <EmptyState icon="box-seam">No tiene productos en venta.</EmptyState> : (
        <div className="panel">
          <ul className="list-unstyled mb-0">
            {forSale.map((p) => (
              <li key={p.productId} className="d-flex justify-content-between border-bottom py-2">
                <a href={`/products/${p.productId}`}>{p.title}</a>
                <span className="text-muted">{formatPrice(p.price)} · {p.views} visitas</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {tab === 'ratings' && (
        <div className="panel">
          <RatingList emptyText="Este usuario no ha recibido valoraciones."
            ratings={[...asSeller.map((r) => ({ ...r, as: 'vendedor' })), ...asPurchaser.map((r) => ({ ...r, as: 'comprador' }))]} />
        </div>
      )}
    </>
  );
}
