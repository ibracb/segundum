import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const userLinks = [
  { to: '/', label: 'Resumen', icon: 'speedometer2', end: true },
  { to: '/products', label: 'Mis productos', icon: 'box-seam' },
  { to: '/sales', label: 'Compras y ventas', icon: 'arrow-left-right' },
  { to: '/ratings', label: 'Valoraciones', icon: 'star' },
  { to: '/profile', label: 'Mi perfil', icon: 'person-gear' },
];

const adminLinks = [
  { to: '/', label: 'Resumen', icon: 'speedometer2', end: true },
  { to: '/users', label: 'Usuarios', icon: 'people' },
  { to: '/sales', label: 'Todas las ventas', icon: 'receipt' },
  { to: '/history', label: 'Más vistos', icon: 'bar-chart' },
  { to: '/profile', label: 'Mi perfil', icon: 'person-gear' },
];

export default function AccountLayout({ isAdmin }) {
  const links = isAdmin ? adminLinks : userLinks;
  const user = useAuth();
  return (
    <div className="container">
      <div className="account-layout">
        <aside>
          <nav className="account-nav" aria-label="Menú de la cuenta">
            {links.map(({ to, label, icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <i className={`bi bi-${icon}`} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <section aria-label={`Panel de ${user?.fullName}`}>
          <Outlet />
        </section>
      </div>
    </div>
  );
}
