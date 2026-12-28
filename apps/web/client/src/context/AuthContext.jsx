import { createContext, useContext } from 'react';

// Context with the authenticated user (id, fullName, roles) for the whole component tree
const AuthContext = createContext(null);

export function AuthProvider({ initialUser, children }) {
  return <AuthContext.Provider value={initialUser}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
