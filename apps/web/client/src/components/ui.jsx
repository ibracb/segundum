import { useState } from 'react';

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
export const formatPrice = (n) => (n == null ? '—' : eur.format(Number(n)));
export const formatDate = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? d : date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const CONDITIONS = {
  NEW: 'Nuevo', LIKE_NEW: 'Como nuevo', GOOD: 'Buen estado', ACCEPTABLE: 'Aceptable', FOR_PARTS: 'Para piezas',
};
export const SALE_STATUS = {
  PENDING: 'Pendiente', RESERVED: 'Reservada', REJECTED: 'Rechazada', CANCELLED: 'Cancelada', COMPLETED: 'Completada',
};

export function Spinner({ label = 'Cargando…' }) {
  return (
    <div className="text-center text-muted py-5">
      <div className="spinner-border" role="status"><span className="visually-hidden">{label}</span></div>
    </div>
  );
}

export function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
      <span><i className="bi bi-exclamation-octagon me-2" />{error.message || 'Ha ocurrido un error'}</span>
      {onRetry && <button className="btn btn-sm btn-outline-danger" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

export function EmptyState({ icon = 'inbox', children }) {
  return (
    <div className="empty-state">
      <i className={`bi bi-${icon}`} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function StatusBadge({ status, label }) {
  return <span className={`badge status-badge status-${status}`}>{label || SALE_STATUS[status] || status}</span>;
}

export function Stars({ value = 0, max = 5 }) {
  const rounded = Math.round(value);
  return (
    <span aria-label={`${value} de ${max} estrellas`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={`bi bi-star-fill star ${i < rounded ? 'on' : ''}`} aria-hidden="true" />
      ))}
    </span>
  );
}

export function PageHeader({ title, children }) {
  return (
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 className="h3 mb-0">{title}</h1>
      {children}
    </div>
  );
}

/** Button that asks for inline confirmation before running destructive actions. */
export function ConfirmButton({ onConfirm, children, className = 'btn btn-sm btn-outline-danger', message = '¿Seguro?', disabled }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>{children}</button>;
  }
  return (
    <span className="btn-group btn-group-sm" role="group" aria-label={message}>
      <button type="button" className="btn btn-danger" onClick={() => { setAsking(false); onConfirm(); }}>{message} Sí</button>
      <button type="button" className="btn btn-outline-secondary" onClick={() => setAsking(false)}>No</button>
    </span>
  );
}
