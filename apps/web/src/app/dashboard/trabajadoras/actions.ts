'use server';

import { createClient } from '@/utils/supabase/server';
import { SpaStaff } from '@/types/crm';
import { revalidatePath } from 'next/cache';
import type { SpaStaffSchedule } from '@/types/spa';

export async function getStaffListAction(): Promise<SpaStaff[]> {
  const supabase = await createClient();

  // Obtenemos los trabajadores
  const { data: staff, error: staffError } = await supabase
    .from('spa_staff')
    .select('*')
    .order('name', { ascending: true });

  if (staffError) {
    console.error('Error fetching staff:', staffError);
    return [];
  }

  // Obtenemos los servicios asociados
  const { data: staffServices, error: servicesError } = await supabase
    .from('spa_staff_services')
    .select('staff_id, service_id');

  if (servicesError) console.error('Error fetching staff services:', servicesError);

  // Combinamos la información
  return staff.map((member) => ({
    id: member.id,
    name: member.name,
    birthday: member.birthday,
    role: member.role,
    isActive: member.is_active,
    services: (staffServices ?? [])
      .filter((staffService) => staffService.staff_id === member.id)
      .map((staffService) => staffService.service_id),
  }));
}

export async function upsertStaffAction(payload: {
  id?: string;
  name: string;
  birthday?: string;
  role?: string;
  isActive: boolean;
  services: string[];
}) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('rpc_save_staff', {
    p_staff_id: payload.id ?? null,
    p_name: payload.name,
    p_role: payload.role || null,
    p_birthday: payload.birthday || null,
    p_active: payload.isActive,
    p_services: payload.services,
  });
  if (error) return { error: 'Error guardando trabajadora: ' + error.message };

  revalidatePath('/dashboard/trabajadoras');
  return { success: true };
}

export async function deleteStaffAction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from('spa_staff').update({ is_active: false }).eq('id', id);
  if (error) return { error: 'Error archivando trabajadora: ' + error.message };

  revalidatePath('/dashboard/trabajadoras');
  return { success: true };
}

export async function getStaffSchedulesAction(staffId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('spa_staff_schedules')
    .select('*')
    .eq('staff_id', staffId)
    .order('day_of_week', { ascending: true });

  if (error) {
    console.error('Error fetching staff schedules:', error);
    return [];
  }
  return data;
}

export async function upsertStaffSchedulesAction(staffId: string, schedules: SpaStaffSchedule[]) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('rpc_save_staff_schedules', {
    p_staff_id: staffId,
    p_schedules: schedules.map(({ day_of_week, start_time, end_time, is_working }) => ({
      day_of_week,
      start_time,
      end_time,
      is_working,
    })),
  });
  if (error) return { error: 'Error guardando horarios: ' + error.message };

  revalidatePath('/dashboard/trabajadoras');
  return { success: true };
}
