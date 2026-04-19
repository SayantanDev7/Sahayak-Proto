import React, { createContext, useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';

const STORAGE_KEY = 'sahayak_enrolled_schemes';

export const UserSchemeContext = createContext(null);

export function UserSchemeProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [enrolledSchemes, setEnrolledSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);

  // ── Load from localStorage as immediate fallback ──────────
  const loadLocal = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch { /* ignore */ }
    return [];
  }, []);

  // ── Persist to localStorage ───────────────────────────────
  const saveLocal = useCallback((schemes) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(schemes));
  }, []);

  // ── Fetch from backend on auth state change ───────────────
  useEffect(() => {
    if (!isAuthenticated) {
      setEnrolledSchemes([]);
      setLoading(false);
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    const fetchFromBackend = async () => {
      setLoading(true);
      try {
        const res = await api.get('/auth/me');
        const apps = res.data?.user?.applications || [];
        setEnrolledSchemes(apps);
        saveLocal(apps);
        setBackendAvailable(true);
      } catch (err) {
        console.warn('Backend unreachable, using localStorage fallback', err.message);
        setBackendAvailable(false);
        setEnrolledSchemes(loadLocal());
      } finally {
        setLoading(false);
      }
    };

    fetchFromBackend();
  }, [isAuthenticated, user?.uid, saveLocal, loadLocal]);

  // ── Enroll in a new scheme ────────────────────────────────
  const enrollScheme = useCallback(async (scheme) => {
    // Check if already enrolled
    const exists = enrolledSchemes.find(s => s.schemeId === scheme.id);
    if (exists) return exists;

    const documents = (scheme.docs || scheme.requirements || []).map((doc, idx) => ({
      docId: typeof doc === 'string' ? `doc_${idx}` : (doc.id || `doc_${idx}`),
      label: typeof doc === 'string' ? doc : (doc.label || doc),
      status: 'pending',
      fileName: null
    }));

    const newApp = {
      schemeId: scheme.id,
      schemeName: scheme.title || scheme.name,
      source: scheme.source || 'central',
      stateId: scheme.stateId || '',
      documents,
      progress: 0,
      status: 'In-Progress',
      startedAt: new Date().toISOString()
    };

    // Optimistic update
    const updated = [...enrolledSchemes, newApp];
    setEnrolledSchemes(updated);
    saveLocal(updated);

    // Sync to backend
    if (backendAvailable) {
      try {
        await api.post('/auth/me/applications', {
          schemeId: newApp.schemeId,
          schemeName: newApp.schemeName,
          source: newApp.source,
          stateId: newApp.stateId,
          documents: newApp.documents
        });
      } catch (err) {
        console.warn('Failed to sync enrollment to backend:', err.message);
      }
    }

    return newApp;
  }, [enrolledSchemes, backendAvailable, saveLocal]);

  // ── Update document status for a scheme ──────────────────
  const updateSchemeDoc = useCallback(async (schemeId, docId, status, fileName, meta) => {
    setEnrolledSchemes(prev => {
      const updated = prev.map(app => {
        if (app.schemeId !== schemeId) return app;

        const updatedDocs = app.documents.map(d => 
          d.docId === docId ? { 
            ...d, 
            status, 
            fileName: fileName || d.fileName,
            meta: meta || d.meta 
          } : d
        );

        const uploaded = updatedDocs.filter(d => d.status === 'uploaded').length;
        const total = updatedDocs.length;
        const progress = total > 0 ? Math.round((uploaded / total) * 100) : 0;

        return {
          ...app,
          documents: updatedDocs,
          progress,
          status: progress >= 100 ? 'Submitted' : app.status
        };
      });

      saveLocal(updated);
      return updated;
    });

    // Sync to backend
    if (backendAvailable) {
      try {
        await api.patch(`/auth/me/applications/${schemeId}`, { docId, status, fileName, meta });
      } catch (err) {
        console.warn('Failed to sync doc update to backend:', err.message);
      }
    }
  }, [backendAvailable, saveLocal]);

  // ── Check if a scheme is enrolled ────────────────────────
  const isEnrolled = useCallback((schemeId) => {
    return enrolledSchemes.some(s => s.schemeId === schemeId);
  }, [enrolledSchemes]);

  // ── Get a specific enrolled scheme ───────────────────────
  const getScheme = useCallback((schemeId) => {
    return enrolledSchemes.find(s => s.schemeId === schemeId) || null;
  }, [enrolledSchemes]);

  const value = {
    enrolledSchemes,
    loading,
    enrollScheme,
    updateSchemeDoc,
    isEnrolled,
    getScheme,
    backendAvailable
  };

  return (
    <UserSchemeContext.Provider value={value}>
      {children}
    </UserSchemeContext.Provider>
  );
}

UserSchemeProvider.propTypes = {
  children: PropTypes.node.isRequired
};
