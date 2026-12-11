'use client';
import { confirmAction } from '@/components/ui/confirm-action';

import { useState } from 'react';
import { EditTenantModal } from './EditTenantModal';
import { deleteTenant } from './actions';
import { toast } from 'react-hot-toast';
import { Edit2, Trash2, Building } from 'lucide-react';
import { evaluateTenantAccess } from '@/domain/subscriptions/evaluate-tenant-access';
import type { Tables } from '@/types/database.generated';

type Company = Tables<'companies'> & {
  profiles: Array<{ full_name: string | null }>;
};

export function TenantTable({ companies }: { companies: Company[] }) {
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  const formatDate = (isoStr: string) => {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const getEffectiveBadge = (company: Company) => {
    const access = evaluateTenantAccess(company);
    if (access.reason === 'cancelled')
      return { label: 'CANCELADA', className: 'bg-danger/10 text-danger border-danger/20' };
    if (access.reason === 'suspended')
      return { label: 'SUSPENDIDA', className: 'bg-warning/10 text-warning border-warning/20' };
    if (access.reason === 'subscription_not_configured')
      return {
        label: 'SIN CONFIGURAR',
        className: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-200',
      };
    if (access.reason === 'expired')
      return { label: 'VENCIDA', className: 'bg-danger/10 text-danger border-danger/20' };
    if (access.allowed)
      return { label: 'ACTIVA', className: 'bg-success/10 text-success border-success/20' };
    return { label: 'INVÁLIDA', className: 'bg-zinc-100 text-zinc-500 border-zinc-200' };
  };

  const handleDelete = async (id: string, name: string) => {
    if (
      !(await confirmAction(
        `¿Confirmas cancelar el acceso de "${name}"? Sus datos e historial se conservarán.`,
      ))
    ) {
      return;
    }

    toast.loading('Cancelando acceso...', { id: 'delete' });
    const res = await deleteTenant(id);
    if (res?.error) {
      toast.error(res.error, { id: 'delete' });
    } else {
      toast.success('Acceso del cliente cancelado', { id: 'delete' });
    }
  };

  if (!companies || companies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="p-4 bg-zinc-100 dark:bg-zinc-800 rounded-full mb-4">
          <Building className="w-8 h-8 text-zinc-400" />
        </div>
        <h3 className="text-lg font-semibold text-black dark:text-white mb-2">
          No hay empresas registradas
        </h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
          Aún no has registrado ningún tenant. Haz clic en &quot;Añadir Nuevo Cliente&quot; para
          comenzar.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto -mx-6 px-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-black-light dark:border-dark-light">
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400">
                Empresa
              </th>
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400">
                Estado Efectivo
              </th>
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400">
                Plan
              </th>
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400">
                Registro
              </th>
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400">
                Vencimiento
              </th>
              <th className="py-4 px-4 font-semibold text-sm text-zinc-500 dark:text-zinc-400 text-right">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black-light dark:divide-dark-light">
            {companies.map((company) => {
              const badge = getEffectiveBadge(company);
              const isExpired =
                company.subscription_end_at && new Date(company.subscription_end_at) < new Date();

              return (
                <tr
                  key={company.id}
                  className="group hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                        {company.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-black dark:text-white">
                          {company.name}
                        </div>
                        <div className="text-zinc-500 dark:text-zinc-400 text-xs mt-0.5">
                          {company.profiles?.[0]?.full_name || 'Sin dueño'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="py-4 px-4 capitalize font-medium text-black dark:text-white text-sm">
                    {company.plan_type || 'prueba'}
                  </td>
                  <td className="py-4 px-4 text-zinc-500 dark:text-zinc-400 font-mono text-xs">
                    {formatDate(company.created_at)}
                  </td>
                  <td className="py-4 px-4 font-mono text-xs">
                    {company.subscription_end_at ? (
                      isExpired ? (
                        <span className="text-danger font-semibold bg-danger/10 px-2 py-1 rounded-md">
                          {formatDate(company.subscription_end_at)} (Vencido)
                        </span>
                      ) : (
                        <span className="text-zinc-500 dark:text-zinc-400">
                          {formatDate(company.subscription_end_at)}
                        </span>
                      )
                    ) : (
                      <span className="text-zinc-400">-</span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => setEditingCompany(company)}
                        className="p-2 text-zinc-500 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                        aria-label={`Editar suscripción de ${company.name}`}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(company.id, company.name)}
                        className="p-2 text-zinc-500 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                        aria-label={`Cancelar acceso de ${company.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingCompany && (
        <EditTenantModal
          key={editingCompany.id}
          company={editingCompany}
          isOpen={true}
          onClose={() => setEditingCompany(null)}
        />
      )}
    </>
  );
}
