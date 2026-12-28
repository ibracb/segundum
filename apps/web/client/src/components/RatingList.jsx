import { useState } from 'react';
import { api } from '../services/index.js';
import { EmptyState, Spinner, Stars } from './ui.jsx';

/**
 * List of ratings. Each one can be expanded to load the full detail with
 * GET /ratings/{id} and to resolve the name of the person who rated.
 */
export default function RatingList({ ratings, emptyText = 'Aún no hay valoraciones.' }) {
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState({ loading: false, data: null, error: null });

  async function toggle(id) {
    if (openId === id) return setOpenId(null);
    setOpenId(id);
    setDetail({ loading: true, data: null, error: null });
    try {
      const rating = await api.ratingById(id);
      const rater = await api.profile(rating.raterId).catch(() => null);
      setDetail({ loading: false, data: { rating, rater }, error: null });
    } catch (error) {
      setDetail({ loading: false, data: null, error });
    }
  }

  if (!ratings.length) return <EmptyState icon="chat-heart">{emptyText}</EmptyState>;

  return (
    <ul className="list-unstyled mb-0">
      {ratings.map((r) => (
        <li key={r.id} className="border-bottom py-2">
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <Stars value={r.score} />
              {r.as && <span className="badge text-bg-light ms-2">como {r.as}</span>}
              {r.comment && <p className="mb-0 mt-1">{r.comment}</p>}
            </div>
            <button className="btn btn-sm btn-outline-secondary flex-none" onClick={() => toggle(r.id)}
              aria-expanded={openId === r.id}>
              {openId === r.id ? 'Ocultar' : 'Detalle'}
            </button>
          </div>
          {openId === r.id && (
            <div className="rating-detail mt-2">
              {detail.loading && <Spinner />}
              {detail.error && <span className="text-danger">{detail.error.message}</span>}
              {detail.data && (
                <dl className="row mb-0 small">
                  <dt className="col-5 col-md-3">Valorado por</dt>
                  <dd className="col-7 col-md-9">{detail.data.rater ? `${detail.data.rater.name} ${detail.data.rater.surname}` : 'Usuario desconocido'}</dd>
                  <dt className="col-5 col-md-3">Puntuación</dt>
                  <dd className="col-7 col-md-9">{detail.data.rating.score} / 5</dd>
                  <dt className="col-5 col-md-3">Rol valorado</dt>
                  <dd className="col-7 col-md-9">{detail.data.rating.ratedUserRole === 'SELLER' ? 'Vendedor' : 'Comprador'}</dd>
                  <dt className="col-5 col-md-3">Venta</dt>
                  <dd className="col-7 col-md-9 text-break"><code>{detail.data.rating.saleId}</code></dd>
                </dl>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
