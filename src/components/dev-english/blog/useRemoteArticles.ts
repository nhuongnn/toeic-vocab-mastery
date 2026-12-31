import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { createRemoteArticles } from '@/lib/dev-english/blog/saved-client';
import { supabase } from '@/lib/supabase';

/** The saved articles of the account. Null when signed out, undefined while that is not known yet. */
export function useRemoteArticles() {
  const { user, isLoading } = useAuth();
  const userId = user?.id;
  return useMemo(() => {
    if (isLoading) return undefined;
    return userId && supabase ? createRemoteArticles(supabase, userId) : null;
  }, [userId, isLoading]);
}
