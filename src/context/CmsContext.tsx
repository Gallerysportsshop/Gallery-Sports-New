import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SiteContent, mergeSiteContent } from '../data/cmsData';
import { SITE_DATA } from '../data/siteData';

const LEGACY_CMS_STORAGE_KEY = 'padelon_cms_content_v1';

interface CmsContextValue {
  content: SiteContent;
  hasUnsavedChanges: boolean;
  updateContent: (updater: (prev: SiteContent) => SiteContent) => void;
  resetContent: () => void;
  replaceAllContent: (next: SiteContent) => void;
  markAsPublished: (snapshot?: SiteContent) => void;
  storageError: string | null;
}

const CmsContext = createContext<CmsContextValue | null>(null);

export function CmsProvider({ children }: { children: ReactNode }) {
  // Always load live codebase SITE_DATA (src/data/siteData.ts) as the single source of truth
  const [initialNormalized] = useState<SiteContent>(() => mergeSiteContent(SITE_DATA));
  const [content, setContent] = useState<SiteContent>(initialNormalized);
  const [publishedSnapshot, setPublishedSnapshot] = useState<SiteContent>(initialNormalized);

  useEffect(() => {
    // Clear any legacy visitor localStorage overrides from earlier builds
    try {
      window.localStorage.removeItem(LEGACY_CMS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const publishedSnapshotJson = useMemo(() => {
    try {
      return JSON.stringify(publishedSnapshot);
    } catch {
      return '';
    }
  }, [publishedSnapshot]);

  const hasUnsavedChanges = useMemo(() => {
    if (content === publishedSnapshot) return false;
    try {
      return JSON.stringify(content) !== publishedSnapshotJson;
    } catch {
      return true;
    }
  }, [content, publishedSnapshot, publishedSnapshotJson]);

  const updateContent = (updater: (prev: SiteContent) => SiteContent) => {
    setContent((prev) => updater(prev));
  };

  const resetContent = () => {
    setContent(publishedSnapshot);
  };

  const replaceAllContent = (next: SiteContent) => {
    setContent(mergeSiteContent(next));
  };

  const markAsPublished = (snapshot?: SiteContent) => {
    setPublishedSnapshot(snapshot ?? content);
  };

  return (
    <CmsContext.Provider
      value={{
        content,
        hasUnsavedChanges,
        updateContent,
        resetContent,
        replaceAllContent,
        markAsPublished,
        storageError: null,
      }}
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
