import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import {
  CMS_STORAGE_KEY,
  DEFAULT_SITE_CONTENT,
  SiteContent,
  mergeSiteContent,
} from '../data/cmsData';

interface CmsContextValue {
  content: SiteContent;
  updateContent: (updater: (prev: SiteContent) => SiteContent) => void;
  resetContent: () => void;
  replaceAllContent: (next: SiteContent) => void;
  storageError: string | null;
}

const CmsContext = createContext<CmsContextValue | null>(null);

export function CmsProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(() => {
    try {
      const saved = window.localStorage.getItem(CMS_STORAGE_KEY);
      if (!saved) return DEFAULT_SITE_CONTENT;
      return mergeSiteContent(JSON.parse(saved));
    } catch {
      return DEFAULT_SITE_CONTENT;
    }
  });
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(content));
      setStorageError(null);
    } catch {
      setStorageError(
        'Browser storage limit reached for embedded images. Try using smaller images or image URLs.'
      );
    }
  }, [content]);

  const updateContent = (updater: (prev: SiteContent) => SiteContent) => {
    setContent((prev) => updater(prev));
  };

  const resetContent = () => {
    setContent(DEFAULT_SITE_CONTENT);
    try {
      window.localStorage.removeItem(CMS_STORAGE_KEY);
      setStorageError(null);
    } catch {
      // Ignore storage error
    }
  };

  const replaceAllContent = (next: SiteContent) => {
    setContent(mergeSiteContent(next));
  };

  return (
    <CmsContext.Provider
      value={{ content, updateContent, resetContent, replaceAllContent, storageError }}
    >
      {children}
    </CmsContext.Provider>
  );
}

export function useCms(): CmsContextValue {
  const ctx = useContext(CmsContext);
  if (!ctx) {
    throw new Error('useCms must be used within a CmsProvider');
  }
  return ctx;
}
