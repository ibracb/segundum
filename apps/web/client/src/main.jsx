import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';

const rootEl = document.getElementById('root');
// Express injects the session user into data-user (see views/account.hbs)
let initialUser = null;
try { initialUser = JSON.parse(rootEl.dataset.user || 'null'); } catch { /* ignorar */ }

createRoot(rootEl).render(
  <StrictMode>
    <BrowserRouter basename="/account">
      <AuthProvider initialUser={initialUser}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
