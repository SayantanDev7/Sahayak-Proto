import { useContext } from 'react';
import { UserSchemeContext } from '../context/UserSchemeContext';

export function useUserSchemes() {
  const context = useContext(UserSchemeContext);
  if (!context) {
    throw new Error('useUserSchemes must be used within a UserSchemeProvider');
  }
  return context;
}
