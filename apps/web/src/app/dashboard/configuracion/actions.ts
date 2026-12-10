'use server';

import { createClient } from '@/utils/supabase/server';
import { PAYMENT_METHOD_OPTIONS } from '@/domain/payments/payment-methods';

export async function updatePaymentMethodsAction(methods: string[]) {
  try {
    if (
      !Array.isArray(methods) ||
      methods.length === 0 ||
      methods.some((method) => !PAYMENT_METHOD_OPTIONS.some((option) => option.value === method))
    ) {
      return { error: 'Selecciona al menos un método de pago válido' };
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'No autorizado' };

    const { data: profile } = await supabase
      .from('profiles')
      .select('company_id')
      .eq('id', user.id)
      .single();
    if (!profile?.company_id) return { error: 'Empresa no encontrada' };

    const { data: currentCompany } = await supabase
      .from('companies')
      .select('settings')
      .eq('id', profile.company_id)
      .single();

    const newSettings = {
      ...(currentCompany?.settings || {}),
      payment_methods: methods,
    };

    const { error } = await supabase.rpc('rpc_update_company_settings', {
      p_name: null,
      p_settings: newSettings,
    });

    if (error) throw error;

    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'Error interno' };
  }
}
