import { createContext, useCallback, useContext, useReducer } from 'react';

const ToastContext = createContext(() => {});

function reducer(state, action) {
  switch (action.type) {
    case 'add': return [...state, action.toast];
    case 'remove': return state.filter((t) => t.id !== action.id);
    default: return state;
  }
}

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, dispatch] = useReducer(reducer, []);

  const notify = useCallback((message, type = 'success') => {
    const id = nextId++;
    dispatch({ type: 'add', toast: { id, message, type } });
    setTimeout(() => dispatch({ type: 'remove', id }), 5000);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-container position-fixed bottom-0 end-0 p-3" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast show align-items-center text-bg-${t.type} border-0 mb-2`} role="status">
            <div className="d-flex">
              <div className="toast-body">{t.message}</div>
              <button type="button" className="btn-close btn-close-white me-2 m-auto"
                aria-label="Cerrar" onClick={() => dispatch({ type: 'remove', id: t.id })} />
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Returns notify(message, type) where type is: success | danger | warning | info */
export const useToast = () => useContext(ToastContext);
