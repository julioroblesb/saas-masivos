'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';

export function useWorkspace() {
  return useQuery({
    queryKey: ['workspace-context'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) return null;
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role, company_id')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      const { data: company, error: companyError } = profile.company_id
        ? await supabase.from('companies').select('name').eq('id', profile.company_id).single()
        : { data: null, error: null };
      if (companyError) throw companyError;
      return {
        email: user.email ?? '',
        role: profile.role as string,
        companyName: company?.name ?? 'Renova CRM',
      };
    },
  });
}
