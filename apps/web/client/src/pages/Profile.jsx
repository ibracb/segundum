import { useEffect, useState } from 'react';
import { api } from '../services/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { ConfirmButton, ErrorAlert, PageHeader, Spinner } from '../components/ui.jsx';

export default function Profile() {
  const user = useAuth();
  const notify = useToast();
  const { data: profile, loading, error, reload } = useFetch(() => api.profile(user.id), [user.id]);
  const [form, setForm] = useState({ name: '', surname: '', phone: '', password: '' });
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({}); // field -> Spanish message from the API

  // Fills in the form when the profile arrives
  useEffect(() => {
    if (profile) setForm({ name: profile.name || '', surname: profile.surname || '', phone: profile.phone || '', password: '' });
  }, [profile]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setFieldErrors((errs) => ({ ...errs, [k]: undefined })); // clear the error when the user edits the field
  };
  const invalid = (k) => (fieldErrors[k] ? 'is-invalid' : '');
  const feedback = (k) => fieldErrors[k] && <div className="invalid-feedback">{fieldErrors[k]}</div>;

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body = { name: form.name.trim(), surname: form.surname.trim(), phone: form.phone.trim() };
    if (form.password) body.password = form.password;
    try {
      await api.updateProfile(user.id, body);
      notify('Perfil actualizado. Los cambios del nombre se reflejarán al volver a iniciar sesión.');
      reload();
    } catch (err) {
      // An error tied to one input is shown under it; anything else as a toast
      if (err.field && err.field in form) setFieldErrors({ [err.field]: err.message });
      else notify(err.message, 'danger');
    } finally { setSaving(false); }
  }

  async function deactivate() {
    try {
      await api.deactivate(user.id);
      // Log out through Express' POST /logout form
      const f = document.createElement('form');
      f.method = 'post'; f.action = '/logout';
      document.body.appendChild(f);
      f.submit();
    } catch (err) { notify(err.message, 'danger'); }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;

  return (
    <>
      <PageHeader title="Mi perfil" />
      <form className="panel mb-4" onSubmit={save}>
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="pf-name">Nombre</label>
            <input id="pf-name" className={`form-control ${invalid('name')}`} value={form.name} onChange={set('name')} required maxLength={100} pattern="[\p{L} ]+" title="Solo letras y espacios" />{feedback('name')}
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="pf-surname">Apellidos</label>
            <input id="pf-surname" className={`form-control ${invalid('surname')}`} value={form.surname} onChange={set('surname')} required maxLength={100} pattern="[\p{L} ]+" title="Solo letras y espacios" />{feedback('surname')}
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="pf-email">Correo electrónico</label>
            <input id="pf-email" className="form-control" value={profile.email} disabled readOnly />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="pf-phone">Teléfono</label>
            <input id="pf-phone" type="tel" className={`form-control ${invalid('phone')}`} value={form.phone} onChange={set('phone')} required pattern="\+[1-9][0-9]{1,14}" title="Formato internacional sin espacios, por ejemplo +34600000000" />{feedback('phone')}
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="pf-pass">Nueva contraseña</label>
            <input id="pf-pass" type="password" minLength={8} maxLength={64} className={`form-control ${invalid('password')}`} value={form.password} onChange={set('password')}
              placeholder="Déjala vacía para mantener la actual" autoComplete="new-password" />{feedback('password')}
          </div>
        </div>
        <button className="btn btn-primary mt-3" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</button>
      </form>

      {!user.roles?.includes('ADMINISTRATOR') && (
        <div className="panel border-danger-subtle">
          <h2 className="h5 text-danger">Zona de peligro</h2>
          <p className="text-muted">Desactivar tu cuenta impide volver a usarla. Esta acción no se puede deshacer.</p>
          <ConfirmButton message="¿Desactivar cuenta?" onConfirm={deactivate}>Desactivar mi cuenta</ConfirmButton>
        </div>
      )}
    </>
  );
}
