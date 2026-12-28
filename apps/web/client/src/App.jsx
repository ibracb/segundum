import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AccountLayout from './components/AccountLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MyProducts from './pages/MyProducts.jsx';
import Sales from './pages/Sales.jsx';
import Ratings from './pages/Ratings.jsx';
import Profile from './pages/Profile.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import AdminUserDetail from './pages/AdminUserDetail.jsx';
import AdminSales from './pages/AdminSales.jsx';
import ProductHistory from './pages/ProductHistory.jsx';

/**
 * Administrators and regular users get different areas: the backend restricts the
 * product/sale/rating operations to the USER role and the user list and the
 * global sale search to the ADMINISTRATOR role.
 */
export default function App() {
  const user = useAuth();
  const isAdmin = !!user?.roles?.includes('ADMINISTRATOR');

  return (
    <Routes>
      <Route element={<AccountLayout isAdmin={isAdmin} />}>
        {isAdmin ? (
          <>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="users/:id" element={<AdminUserDetail />} />
            <Route path="sales" element={<AdminSales />} />
            <Route path="history" element={<ProductHistory />} />
            <Route path="profile" element={<Profile />} />
          </>
        ) : (
          <>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<MyProducts />} />
            <Route path="sales" element={<Sales />} />
            <Route path="ratings" element={<Ratings />} />
            <Route path="profile" element={<Profile />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
