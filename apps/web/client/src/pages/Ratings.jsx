import { useRef, useState } from 'react';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import RatingList from '../components/RatingList.jsx';
import { EmptyState, ErrorAlert, PageHeader, Spinner, Stars, formatPrice } from '../components/ui.jsx';

/** Accessible 1–5 score selector built with buttons. */
function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="rating-input" role="radiogroup" aria-label="Puntuación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} estrellas`}
          className={n <= (hover || value) ? 'on' : ''}
          onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => onChange(n)}>
          <i className="bi bi-star-fill" />
        </button>
      ))}
    </div>
  );
}

function RateForm({ sale, role, onDone }) {
  const user = useAuth();
  const notify = useToast();
  const [score, setScore] = useState(0);
  const commentRef = useRef(null); // the comment does not need a re-render while typing
  const [sending, setSending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!score) return notify('Elige una puntuación de 1 a 5.', 'warning');
    setSending(true);
    const comment = commentRef.current.value.trim() || undefined;
    try {
      // The seller rates the purchaser and vice versa
      if (role === 'seller') await api.ratePurchaser({ saleId: sale.saleId, sellerId: user.id, score, comment });
      else await api.rateSeller({ saleId: sale.saleId, purchaserId: user.id, score, comment });
      notify('¡Gracias por tu valoración!');
      onDone();
    } catch (err) {
      notify(err.message, 'danger');
    } finally { setSending(false); }
  }

  return (
    <form className="mt-2" onSubmit={submit}>
      <StarInput value={score} onChange={setScore} />
      <textarea ref={commentRef} className="form-control form-control-sm my-2" rows="2" maxLength={300}
        placeholder="Comentario (opcional)" aria-label="Comentario" />
      <div className="d-flex gap-2">
        <button className="btn btn-sm btn-primary" disabled={sending}>Enviar</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  );
}

export default function Ratings() {
  const user = useAuth();
  const [openId, setOpenId] = useState(null);

  const { data, loading, error, reload } = useFetch(async () => {
    const [bought, sold, asSeller, asPurchaser] = await Promise.all([
      api.salesAsPurchaser(user.id, 'COMPLETED'),
      api.salesAsSeller(user.id, 'COMPLETED'),
      api.receivedAsSeller(user.id).catch(() => []),
      api.receivedAsPurchaser(user.id).catch(() => []),
    ]);
    // Have I already rated each sale? The other party's ratings include saleId and raterId.
    const sellerIds = [...new Set(bought.map((s) => s.seller?.id).filter(Boolean))];
    const buyerIds = [...new Set(sold.map((s) => s.purchaser?.id).filter(Boolean))];
    const lists = await Promise.all([
      ...sellerIds.map((id) => api.receivedAsSeller(id).catch(() => [])),
      ...buyerIds.map((id) => api.receivedAsPurchaser(id).catch(() => [])),
    ]);
    const rated = new Set(lists.flat().filter((r) => r.raterId === user.id).map((r) => r.saleId));
    return [bought, sold, asSeller, asPurchaser, rated];
  }, [user.id]);

  if (loading) return <Spinner />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  const [bought, sold, asSeller, asPurchaser, rated] = data;

  const pending = [
    ...bought.map((s) => ({ ...s, role: 'purchaser', who: 'vendedor' })),
    ...sold.map((s) => ({ ...s, role: 'seller', who: 'comprador' })),
  ].filter((s) => !rated.has(s.saleId));
  const received = [
    ...asSeller.map((r) => ({ ...r, as: 'vendedor' })),
    ...asPurchaser.map((r) => ({ ...r, as: 'comprador' })),
  ];

  return (
    <>
      <PageHeader title="Valoraciones" />

      <div className="panel mb-4">
        <h2 className="h5">Valora tus operaciones completadas</h2>
        {pending.length === 0 ? (
          <EmptyState icon="star">No tienes valoraciones pendientes. Al completar una compra o venta podrás valorar a la otra parte.</EmptyState>
        ) : (
          <ul className="list-group list-group-flush">
            {pending.map((s) => (
              <li key={`${s.role}-${s.saleId}`} className="list-group-item px-0">
                <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                  <div>
                    <strong>{s.product?.title}</strong> <span className="text-muted">· {formatPrice(s.product?.price)}</span>
                    <div className="small text-muted">Valorar al {s.who}</div>
                  </div>
                  {openId !== s.saleId + s.role && (
                    <button className="btn btn-sm btn-outline-primary" onClick={() => setOpenId(s.saleId + s.role)}>Valorar</button>
                  )}
                </div>
                {openId === s.saleId + s.role && <RateForm sale={s} role={s.role} onDone={() => { setOpenId(null); reload(); }} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel">
        <h2 className="h5">Valoraciones recibidas</h2>
        <RatingList ratings={received} emptyText="Aún no has recibido valoraciones." />
      </div>
    </>
  );
}
