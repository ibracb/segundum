import { useEffect, useReducer, useRef } from 'react';
import CategoryPicker from './CategoryPicker.jsx';
import { CONDITIONS } from './ui.jsx';

const empty = { title: '', description: '', price: '', conditionStatus: 'GOOD', categoryId: '', shippingAvailable: false,
  pickupDescription: '', latitude: '', longitude: '' };

function reducer(state, action) {
  if (action.type === 'field') return { ...state, [action.name]: action.value };
  if (action.type === 'reset') return { ...empty, ...action.values };
  return state;
}

/**
 * Product form (create and edit). When editing, the API only allows changing
 * description, price and condition; title and category are locked.
 */
export default function ProductForm({ initial, onSubmit, onCancel, saving, errors = {}, onEdit }) {
  const editing = !!initial;
  const [form, dispatch] = useReducer(reducer, { ...empty, ...initial });
  const titleRef = useRef(null);

  useEffect(() => { titleRef.current?.focus(); }, []);
  useEffect(() => { dispatch({ type: 'reset', values: initial }); }, [initial]);

  const set = (name) => (e) => {
    dispatch({ type: 'field', name, value: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    onEdit?.(name); // lets the parent clear the API error of this field
  };
  const invalid = (name) => (errors[name] ? 'is-invalid' : '');
  const feedback = (name) => errors[name] && <div className="invalid-feedback d-block">{errors[name]}</div>;

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit(form);
  }

  return (
    <form className="panel mb-4" onSubmit={handleSubmit}>
      <h2 className="h5 mb-3">{editing ? 'Editar producto' : 'Nuevo producto'}</h2>
      <div className="row g-3">
        <div className="col-12 col-md-8">
          <label className="form-label" htmlFor="p-title">Título</label>
          <input ref={titleRef} id="p-title" className={`form-control ${invalid('title')}`} value={form.title} onChange={set('title')}
            required maxLength={200} disabled={editing} />
          {feedback('title')}
        </div>
        <div className="col-12 col-md-4">
          <label className="form-label" htmlFor="p-price">Precio (€)</label>
          <input id="p-price" type="number" min="0" step="0.01" className={`form-control ${invalid('price')}`}
            value={form.price} onChange={set('price')} required />
          {feedback('price')}
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="p-desc">Descripción</label>
          <textarea id="p-desc" rows="3" className={`form-control ${invalid('description')}`} value={form.description} onChange={set('description')} required maxLength={2000} />
          {feedback('description')}
        </div>
        <div className="col-12 col-md-4">
          <label className="form-label" htmlFor="p-cond">Estado</label>
          <select id="p-cond" className="form-select" value={form.conditionStatus} onChange={set('conditionStatus')}>
            {Object.entries(CONDITIONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {!editing && (
          <div className="col-12 col-md-8">
            <label className="form-label">Categoría</label>
            <CategoryPicker required value={form.categoryId}
              onChange={(id) => { dispatch({ type: 'field', name: 'categoryId', value: id }); onEdit?.('categoryId'); }} />
            {feedback('categoryId')}
          </div>
        )}
        {!editing && (
          <div className="col-12">
            <div className="form-check">
              <input id="p-ship" type="checkbox" className="form-check-input" checked={form.shippingAvailable} onChange={set('shippingAvailable')} />
              <label className="form-check-label" htmlFor="p-ship">Disponible para envío</label>
            </div>
          </div>
        )}
        <fieldset className="col-12">
          <legend className="form-label mb-1">Punto de recogida (opcional)</legend>
          <div className="row g-2">
            <div className="col-12 col-md-6">
              <input className={`form-control ${invalid('pickupDescription')}`} placeholder="Ej. Plaza de las Flores, Murcia" aria-label="Descripción del punto de recogida"
                maxLength={500} value={form.pickupDescription} onChange={set('pickupDescription')} />
              {feedback('pickupDescription')}
            </div>
            <div className="col-6 col-md-3">
              <input type="number" step="any" min="-90" max="90" className={`form-control ${invalid('latitude')}`} placeholder="Latitud" aria-label="Latitud"
                value={form.latitude} onChange={set('latitude')} />
              {feedback('latitude')}
            </div>
            <div className="col-6 col-md-3">
              <input type="number" step="any" min="-180" max="180" className={`form-control ${invalid('longitude')}`} placeholder="Longitud" aria-label="Longitud"
                value={form.longitude} onChange={set('longitude')} />
              {feedback('longitude')}
            </div>
          </div>
        </fieldset>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button className="btn btn-primary" type="submit" disabled={saving || (!editing && !form.categoryId)}>
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear borrador'}
        </button>
        <button className="btn btn-outline-secondary" type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
