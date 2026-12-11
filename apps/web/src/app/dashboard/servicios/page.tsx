'use client';
import { confirmAction } from '@/components/ui/confirm-action';

import React, { useCallback, useRef, useState } from 'react';
import { useModalFocus } from '@/hooks/useModalFocus';
import { CatalogToolbar } from '@/components/ui/catalog-toolbar';
import { normalizeSearch } from '@/lib/workspace-navigation';
import { SectionError } from '@/components/ui/section-error';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { SpaService } from '@/types/spa';
import {
  Plus,
  Edit2,
  Archive,
  Loader2,
  Scissors,
  Image as ImageIcon,
  XCircle,
  Tag,
  FileText,
  Coins,
  Percent,
  Clock,
  HeartPulse,
} from 'lucide-react';
import { toast } from 'react-hot-toast';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Error inesperado';
}

export default function SpaServicesPage() {
  const supabase = createClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Partial<SpaService> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [search, setSearch] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);
  const closeModal = useCallback(() => {
    if (!isSaving && !uploadingImage) setIsModalOpen(false);
  }, [isSaving, uploadingImage]);
  useModalFocus(isModalOpen, modalRef, closeModal);

  const servicesQuery = useQuery({
    queryKey: ['spa-services'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('No autorizado');

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();
      if (!profile?.company_id) throw new Error('Empresa no encontrada');
      const { data, error } = await supabase
        .from('spa_services')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return { companyId: profile.company_id, services: (data || []) as SpaService[] };
    },
  });
  const companyId = servicesQuery.data?.companyId || '';
  const services = servicesQuery.data?.services || [];
  const isLoading = servicesQuery.isPending;
  const visibleItems = services.filter((item) =>
    normalizeSearch(`${item.name} ${item.description || ''}`).includes(normalizeSearch(search)),
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !companyId) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Usa una imagen JPG, PNG o WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('La imagen debe pesar como máximo 5 MB.');
      return;
    }
    setUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${companyId}/${Math.random().toString(36).substring(2)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('spa-media')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('spa-media').getPublicUrl(fileName);

      setEditingService((prev) => (prev ? { ...prev, care_image_url: publicUrl } : null));
      toast.success('Imagen subida correctamente');
    } catch (error: unknown) {
      console.error('Error subiendo imagen:', error);
      toast.error('Error al subir imagen: ' + errorMessage(error));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    if (!editingService?.name || !editingService?.price) {
      toast.error('Nombre y precio son obligatorios');
      return;
    }

    setIsSaving(true);
    try {
      if (editingService.id) {
        // Update
        const { error } = await supabase
          .from('spa_services')
          .update({
            name: editingService.name,
            description: editingService.description,
            price: editingService.price,
            promo_price: editingService.promo_price,
            duration_days: editingService.duration_days || 0,
            care_instructions: editingService.care_instructions,
            care_image_url: editingService.care_image_url,
            is_active: editingService.is_active ?? true,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingService.id);

        if (error) throw error;
        toast.success('Servicio actualizado');
      } else {
        // Create
        const { error } = await supabase.from('spa_services').insert([
          {
            company_id: companyId,
            name: editingService.name,
            description: editingService.description,
            price: editingService.price,
            promo_price: editingService.promo_price,
            duration_days: editingService.duration_days || 0,
            care_instructions: editingService.care_instructions,
            care_image_url: editingService.care_image_url,
            is_active: true,
          },
        ]);

        if (error) throw error;
        toast.success('Servicio creado');
      }

      setIsModalOpen(false);
      await servicesQuery.refetch();
    } catch (error: unknown) {
      toast.error('Error guardando servicio: ' + errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmAction('¿Seguro que deseas archivar este servicio?'))) return;
    try {
      const { error } = await supabase
        .from('spa_services')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      toast.success('Servicio archivado');
      await servicesQuery.refetch();
    } catch (error: unknown) {
      toast.error('Error al archivar: ' + errorMessage(error));
    }
  };

  const openNew = () => {
    setEditingService({ is_active: true, duration_days: 0 });
    setIsModalOpen(true);
  };

  const openEdit = (service: SpaService) => {
    setEditingService(service);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (servicesQuery.isError) {
    return <SectionError onRetry={() => servicesQuery.refetch()} />;
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="workspace-page-heading">
        <div>
          <h1 className="type-page-title flex items-center gap-3 text-black dark:text-white">
            <Scissors className="w-8 h-8 text-primary" /> Servicios
          </h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
            Administra tu catálogo de servicios, precios e instrucciones de cuidado post-servicio.
          </p>
        </div>
        <button onClick={openNew} className="btn btn-primary gap-2 w-full sm:w-auto min-h-[44px]">
          <Plus className="w-4 h-4" /> Nuevo Servicio
        </button>
      </div>

      <CatalogToolbar
        label="Buscar servicios"
        value={search}
        onChange={setSearch}
        count={visibleItems.length}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {visibleItems.length === 0 ? (
          <div className="col-span-full rounded-3xl bg-white/50 dark:bg-dark/50 text-center py-20">
            <Scissors className="w-12 h-12 mx-auto text-zinc-300 dark:text-zinc-600 mb-6 opacity-50" />
            <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">
              {search ? 'No encontramos coincidencias.' : 'Tu catálogo empieza aquí.'}
            </p>
            <button
              type="button"
              className="btn btn-primary mx-auto mt-5"
              onClick={search ? () => setSearch('') : openNew}
            >
              {search ? 'Limpiar búsqueda' : 'Crear mi primer servicio'}
            </button>
          </div>
        ) : (
          visibleItems.map((service) => (
            <div
              key={service.id}
              className="group relative flex min-h-[180px] flex-col rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-dark"
            >
              {/* Top Section: Title & Actions overlay */}
              <div className="flex justify-between items-start gap-2 mb-2">
                <h3 className="text-base font-semibold tracking-tight text-black dark:text-white leading-snug group-hover:text-primary transition-colors flex-1">
                  {service.name}
                </h3>

                <div className="flex flex-row gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(service)}
                    className="catalog-action bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 rounded-xl flex items-center justify-center transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-events-auto"
                    aria-label={`Editar ${service.name}`}
                    title="Editar servicio"
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(service.id)}
                    className="catalog-action bg-danger/10 text-danger rounded-xl flex items-center justify-center transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger pointer-events-auto"
                    aria-label={`Archivar ${service.name}`}
                    title="Archivar servicio"
                  >
                    <Archive className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {!service.is_active && (
                <div className="mb-2">
                  <span className="px-2 py-0.5 rounded-full border border-danger/30 text-danger text-xs font-bold uppercase tracking-widest inline-block">
                    Inactivo
                  </span>
                </div>
              )}

              <p className="text-sm text-zinc-500 dark:text-zinc-400 line-clamp-3 font-medium leading-relaxed mb-4 flex-1">
                {service.description || 'Sin descripción detallada.'}
              </p>

              <div className="mb-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {service.care_instructions
                    ? 'Cuidados configurados'
                    : 'Sin indicaciones de cuidado'}
                </span>
                {service.care_image_url && (
                  <a
                    href={service.care_image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    Ver imagen de cuidados
                  </a>
                )}
              </div>
              {/* Bottom Section: Price & Follow-up */}
              <div className="mt-auto flex flex-col gap-1 border-t border-black-light/20 dark:border-dark-light/30 pt-2">
                <div className="flex items-baseline gap-1">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">S/</span>
                  <span className="text-2xl font-bold tabular-nums tracking-tight text-black dark:text-white">
                    {service.price}
                  </span>
                  {service.promo_price && (
                    <span className="ml-auto text-xs font-bold text-success flex items-center gap-1">
                      <Tag className="w-2.5 h-2.5" /> Promo S/{service.promo_price}
                    </span>
                  )}
                </div>

                {service.duration_days > 0 && (
                  <div className="flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                    <Clock className="w-2.5 h-2.5" /> Seg. a los {service.duration_days} días
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal - Nuevo / Editar Servicio */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] overflow-y-auto">
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-2 duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] my-auto"
          >
            <div className="flex items-center justify-between p-4 border-b border-black-light dark:border-dark-light">
              <h3
                id="service-modal-title"
                className="text-2xl font-semibold tracking-tight text-black dark:text-white flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  {editingService?.id ? (
                    <Edit2 className="w-5 h-5 text-primary" />
                  ) : (
                    <Plus className="w-5 h-5 text-primary" />
                  )}
                </div>
                {editingService?.id ? 'Editar Servicio' : 'Nuevo Servicio'}
              </h3>
              <button
                type="button"
                aria-label="Cerrar formulario de servicio"
                className="catalog-action text-zinc-500 dark:text-zinc-400 hover:text-zinc-600 dark:hover:text-white transition-colors bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center"
                onClick={closeModal}
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 max-h-[65vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3 col-span-1 md:col-span-2">
                  <label
                    htmlFor="service-field-1"
                    className="text-sm font-semibold text-black dark:text-white flex items-center gap-2"
                  >
                    <Tag className="w-4 h-4 text-primary" /> Nombre del Servicio *
                  </label>
                  <input
                    id="service-field-1"
                    type="text"
                    className="form-input w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                    value={editingService?.name || ''}
                    onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                    placeholder="Ej: Limpieza Facial"
                  />
                </div>

                <div className="space-y-3 col-span-1 md:col-span-2">
                  <label
                    htmlFor="service-field-2"
                    className="text-sm font-semibold text-black dark:text-white flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-primary" /> Descripción
                  </label>
                  <textarea
                    id="service-field-2"
                    className="form-textarea w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                    value={editingService?.description || ''}
                    onChange={(e) =>
                      setEditingService({ ...editingService, description: e.target.value })
                    }
                    placeholder="Detalles del servicio..."
                    rows={3}
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <Coins className="w-4 h-4 text-primary" /> Precio Regular *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-medium">
                      S/
                    </span>
                    <input
                      type="number"
                      className="form-input pl-8 w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                      value={editingService?.price || ''}
                      onChange={(e) =>
                        setEditingService({ ...editingService, price: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <Percent className="w-4 h-4 text-primary" /> Precio Promo
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-medium">
                      S/
                    </span>
                    <input
                      type="number"
                      className="form-input pl-8 w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                      value={editingService?.promo_price || ''}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          promo_price: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="col-span-1 md:col-span-2 border-t border-black-light dark:border-dark-light my-2 pt-6">
                  <h4 className="font-bold text-lg tracking-tight text-black dark:text-white mb-6 flex items-center gap-2">
                    Post-Servicio & Seguimiento
                  </h4>

                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-3">
                      <label
                        htmlFor="service-field-3"
                        className="text-sm font-semibold text-black dark:text-white flex items-center gap-2"
                      >
                        <Clock className="w-4 h-4 text-primary" /> Días para seguimiento (Whatsapp
                        autom.)
                      </label>
                      <input
                        id="service-field-3"
                        type="number"
                        className="form-input w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                        value={editingService?.duration_days || 0}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            duration_days: parseInt(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="space-y-3">
                      <label
                        htmlFor="service-field-4"
                        className="text-sm font-semibold text-black dark:text-white flex items-center gap-2"
                      >
                        <HeartPulse className="w-4 h-4 text-primary" /> Instrucciones de Cuidado
                      </label>
                      <textarea
                        id="service-field-4"
                        className="form-textarea w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                        value={editingService?.care_instructions || ''}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            care_instructions: e.target.value,
                          })
                        }
                        placeholder="Ej: No asolearse por 24 hrs..."
                        rows={2}
                      />
                    </div>

                    <div className="space-y-3">
                      <label className="text-sm font-semibold text-black dark:text-white flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-primary" /> Imagen de Cuidados
                        </span>
                        {uploadingImage && (
                          <Loader2 className="w-4 h-4 text-primary animate-spin" />
                        )}
                      </label>
                      <div className="flex items-center gap-4 bg-zinc-50 dark:bg-zinc-900/30 p-4 rounded-2xl border border-black-light dark:border-dark-light">
                        {editingService?.care_image_url ? (
                          <div className="relative w-24 h-24 rounded-xl overflow-hidden shadow-sm border border-zinc-200">
                            <Image
                              src={editingService.care_image_url}
                              alt="Vista previa de cuidados"
                              fill
                              sizes="128px"
                              className="object-cover"
                            />
                            <button
                              className="absolute top-1 right-1 bg-black/60 hover:bg-danger text-white rounded-full p-1 transition-colors backdrop-blur-md"
                              onClick={() =>
                                setEditingService({ ...editingService, care_image_url: '' })
                              }
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <label className="flex flex-col items-center justify-center w-24 h-24 border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-zinc-500 dark:text-zinc-400 hover:text-primary">
                            <ImageIcon className="w-6 h-6 mb-1" />
                            <span className="text-xs font-medium uppercase tracking-wider">
                              Subir
                            </span>
                            <input
                              type="file"
                              className="sr-only"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleImageUpload}
                              disabled={uploadingImage}
                            />
                          </label>
                        )}
                        <span className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-relaxed max-w-[250px]">
                          Sube una imagen o flyer con las instrucciones de cuidado para enviar por
                          WhatsApp.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-span-1 md:col-span-2 pt-2">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={editingService?.is_active ?? true}
                        onChange={(e) =>
                          setEditingService({ ...editingService, is_active: e.target.checked })
                        }
                      />
                      <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/10 rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-transform dark:border-zinc-600 peer-checked:bg-primary"></div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-black dark:text-white group-hover:text-primary transition-colors">
                        Servicio Activo en el Catálogo
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 max-w-[280px]">
                        Si lo desactivas, dejará de aparecer como opción al crear nuevas atenciones,
                        pero no perderás tu historial de ventas.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 border-t border-black-light dark:border-dark-light bg-zinc-50 dark:bg-zinc-900/50">
              <button
                onClick={closeModal}
                className="btn btn-outline-secondary rounded-xl px-6"
                disabled={isSaving}
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                className="btn btn-primary rounded-xl px-8 shadow-md hover:shadow-lg transition"
                disabled={isSaving}
              >
                {isSaving ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Guardando...
                  </span>
                ) : (
                  'Guardar Servicio'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
