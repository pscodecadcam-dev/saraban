import { createContext, useContext } from 'react';
import type { SiteInfo, User } from './types';

export interface AppState {
  user: User;
  site: SiteInfo;
  signIn: (token: string, user: User) => void;
  signOut: () => Promise<void>;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('AppContext missing');
  return state;
}
