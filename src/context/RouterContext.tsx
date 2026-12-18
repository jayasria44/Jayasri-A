import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type PageRoute =
  | '/'
  | '/chat'
  | '/documents'
  | '/resources'
  | '/about'
  | '/login'
  | '/register'
  | '/dashboard'
  | '/admin';

function normalizePath(rawPathname: string): PageRoute {
  const cleaned = rawPathname.replace(/\.html$/i, '').replace(/\/+$/, '') || '/';
  switch (cleaned) {
    case '/index':
    case '/':
      return '/';
    case '/chat':
      return '/chat';
    case '/documents':
      return '/documents';
    case '/resources':
      return '/resources';
    case '/about':
      return '/about';
    case '/login':
      return '/login';
    case '/register':
      return '/register';
    case '/dashboard':
      return '/dashboard';
    case '/admin':
      return '/admin';
    default:
      return '/';
  }
}

interface RouterContextValue {
  route: PageRoute;
  query: URLSearchParams;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    route: normalizePath(window.location.pathname),
    search: window.location.search,
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        route: normalizePath(window.location.pathname),
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setLocationState({
      route: normalizePath(url.pathname),
      search: url.search,
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <RouterContext.Provider
      value={{
        route: locationState.route,
        query: new URLSearchParams(locationState.search),
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}
