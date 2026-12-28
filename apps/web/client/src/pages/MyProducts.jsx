import { useState } from 'react';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import ProductForm from '../components/ProductForm.jsx';
import {
  CONDITIONS, ConfirmButton, EmptyState, ErrorAlert, PageHeader, Spinner, StatusBadge, formatPrice, formatDate,
} from '../components/ui.jsx';

export default function MyProducts() {
  const user = useAuth();
  const notify = useToast();
  const [tab, setTab] = useState('drafts');
  const [formMode, setFormMode] = useState(null);   // null | 'new' | { edit: detail }
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState({}); // field -> Spanish message from the API

  const { data, loading, error, reload } = useFetch(
    () => Promise.all([api.drafts(user.id), api.forSale(user.id)]),
    [user.id],
  );
  const [drafts = [], forSale = []] = data || [];
  const list = tab === 'drafts' ? drafts : forSale;

  /** Runs an API action, shows the result in a toast and reloads the data. */
  async function run(action, okMessage) {
    try {
      await action();
      notify(okMessage);
      reload();
    } catch (e) {
      notify(e.message, 'danger');
    }
  }

  async function startEdit(productId) {
    try {
      const d = await api.productDetail(productId);
      setFormMode({
        edit: {
          productId,
          title: d.title, description: d.description, price: d.price, conditionStatus: d.conditionStatus,
          pickupDescription: d.pickupLocation?.description || '',
          latitude: d.pickupLocation?.latitude ?? '', longitude: d.pickupLocation?.longitude ?? '',
        },
      });
    } catch (e) { notify(e.message, 'danger'); }
  }

  async function submit(form) {
    setSaving(true);
    setFormErrors({});
    try {
      let id;
      if (formMode === 'new') {
        id = await api.createProduct({
          title: form.title.trim(), description: form.description.trim(), price: Number(form.price),
          conditionStatus: form.conditionStatus, categoryId: form.categoryId,
          shippingAvailable: form.shippingAvailable, sellerId: user.id,
        });
      } else {
        id = formMode.edit.productId;
        await api.updateProduct(id, {
          description: form.description.trim(), price: Number(form.price), conditionStatus: form.conditionStatus,
        });
      }
      if (id && form.pickupDescription && form.latitude !== '' && form.longitude !== '') {
        await api.setPickup(id, {
          description: form.pickupDescription, latitude: Number(form.latitude), longitude: Number(form.longitude),
        });
      }
      notify(formMode === 'new' ? 'Borrador creado. Ya puedes publicarlo.' : 'Producto actualizado.');
      setFormMode(null);
      setTab('drafts');
      reload();
    } catch (e) {
      // An error tied to one input is shown under it; anything else as a toast
      if (e.field) setFormErrors({ [e.field]: e.message });
      else notify(e.message, 'danger');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Mis productos">
        {!formMode && <button className="btn btn-primary" onClick={() => setFormMode('new')}><i className="bi bi-plus-circle me-1" />Nuevo producto</button>}
      </PageHeader>

      {formMode && (
        <ProductForm
          initial={formMode === 'new' ? undefined : formMode.edit}
          saving={saving}
          errors={formErrors}
          onEdit={(name) => setFormErrors((errs) => ({ ...errs, [name]: undefined }))}
          onSubmit={submit}
          onCancel={() => { setFormMode(null); setFormErrors({}); }}
        />
      )}

      <ul className="nav nav-pills mb-3" role="tablist">
        {[['drafts', 'Borradores', drafts.length], ['forSale', 'En venta', forSale.length]].map(([key, label, n]) => (
          <li className="nav-item" key={key} role="presentation">
            <button className={`nav-link ${tab === key ? 'active' : ''}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              {label} <span className="badge text-bg-light ms-1">{n}</span>
            </button>
          </li>
        ))}
      </ul>

      {loading && <Spinner />}
      <ErrorAlert error={error} onRetry={reload} />

      {!loading && !error && list.length === 0 && (
        <EmptyState icon="box-seam">
          {tab === 'drafts' ? 'No tienes borradores. Crea uno con «Nuevo producto».' : 'Ningún producto en venta. Publica uno de tus borradores.'}
        </EmptyState>
      )}

      {!loading && list.length > 0 && (
        <div className="panel p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 table-responsive-stack">
              <thead>
                <tr><th>Producto</th><th>Estado</th><th>Precio</th><th>Visitas</th><th className="text-end">Acciones</th></tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.productId}>
                    <td data-label="Producto">
                      <div className="fw-semibold">{p.title}</div>
                      <small className="text-muted">{p.categoryName} · {formatDate(p.publicationDate)}</small>
                    </td>
                    <td data-label="Estado">
                      <StatusBadge status={tab === 'drafts' ? 'DRAFT' : 'FOR_SALE'} label={CONDITIONS[p.conditionStatus] || (tab === 'drafts' ? 'Borrador' : 'En venta')} />
                    </td>
                    <td data-label="Precio">{formatPrice(p.price)}</td>
                    <td data-label="Visitas">{p.views}</td>
                    <td className="text-end">
                      <div className="d-inline-flex flex-wrap gap-1 justify-content-end">
                        {tab === 'drafts' ? (
                          <>
                            <button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(p.productId)}>Editar</button>
                            <button className="btn btn-sm btn-success" onClick={() => run(() => api.putForSale(p.productId), 'Producto publicado.')}>Publicar</button>
                            <ConfirmButton message="¿Descartar?" onConfirm={() => run(() => api.discard(p.productId), 'Borrador descartado.')}>Descartar</ConfirmButton>
                          </>
                        ) : (
                          <>
                            <a className="btn btn-sm btn-outline-secondary" href={`/products/${p.productId}`}>Ver</a>
                            <button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(p.productId)}>Editar</button>
                            <button className="btn btn-sm btn-outline-secondary" onClick={() => run(() => api.takeDown(p.productId), 'Producto retirado: vuelve a ser borrador.')}>Retirar</button>
                            <ConfirmButton message="¿Eliminar?" onConfirm={() => run(() => api.remove(p.productId), 'Producto eliminado.')}>Eliminar</ConfirmButton>
                          </>
                        )}
                      </div>
                    </td>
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
