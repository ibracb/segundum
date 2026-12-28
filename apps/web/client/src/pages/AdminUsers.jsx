import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { ConfirmButton, EmptyState, ErrorAlert, PageHeader, Spinner, formatDate } from '../components/ui.jsx';

export const isActive = (u) => u.status === 'ACTIVE';
export const roleLabel = (u) => (u.roles?.includes('ADMINISTRATOR') ? 'Administrador' : 'Usuario');

export default function AdminUsers() {
  const me = useAuth();
  const notify = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { data: users, loading, error, reload } = useFetch(() => api.users(), []);

  async function deactivate(u) {
    try {
      await api.deactivate(u.id);
      notify(`Cuenta de ${u.name} ${u.surname} desactivada.`);
      reload();
    } catch (e) { notify(e.message, 'danger'); }
  }

  const text = query.trim().toLowerCase();
  const filtered = (users || []).filter((u) =>
    (!text || `${u.name} ${u.surname} ${u.email}`.toLowerCase().includes(text)) &&
    (!status || (status === 'ACTIVE') === isActive(u)));

  return (
    <>
      <PageHeader title="Usuarios" />
      <div className="d-flex flex-wrap gap-2 mb-3">
        <input className="form-control w-auto flex-grow-1" type="search" placeholder="Buscar por nombre o correo…"
          aria-label="Buscar usuarios" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="form-select w-auto" aria-label="Filtrar por estado" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          <option value="ACTIVE">Activos</option>
          <option value="INACTIVE">Inactivos</option>
        </select>
      </div>

      {loading && <Spinner />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && filtered.length === 0 && <EmptyState icon="people">No hay usuarios que coincidan.</EmptyState>}

      {filtered.length > 0 && (
        <div className="panel p-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 table-responsive-stack">
              <thead>
                <tr><th>Usuario</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th>Alta</th><th>Estado</th><th className="text-end">Acciones</th></tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td data-label="Usuario" className="fw-semibold">{u.name} {u.surname}</td>
                    <td data-label="Correo">{u.email}</td>
                    <td data-label="Teléfono">{u.phone}</td>
                    <td data-label="Rol">{roleLabel(u)}</td>
                    <td data-label="Alta">{formatDate(u.registrationDate)}</td>
                    <td data-label="Estado">
                      <span className={`badge status-badge ${isActive(u) ? 'status-RESERVED' : 'status-REJECTED'}`}>{isActive(u) ? 'Activo' : 'Inactivo'}</span>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex flex-wrap gap-1 justify-content-end">
                        <Link className="btn btn-sm btn-outline-primary" to={`/users/${u.id}`}>Ver</Link>
                        {isActive(u) && u.id !== me.id && !u.roles?.includes('ADMINISTRATOR') && (
                          <ConfirmButton message="¿Desactivar?" onConfirm={() => deactivate(u)}>Desactivar</ConfirmButton>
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
