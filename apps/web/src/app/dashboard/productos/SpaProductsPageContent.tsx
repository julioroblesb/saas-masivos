'use client';
import { confirmAction } from '@/components/ui/confirm-action';

import React, { useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/utils/supabase/client';
import { SpaProduct } from '@/types/spa';
import {
  Plus,
  Edit2,
  Archive,
  Loader2,
  Package,
  Image as ImageIcon,
  XCircle,
  Tag,
  FileText,
  Coins,
  Box,
} from 'lucide-react';
import { toast } from 'react-hot-toast';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Error inesperado';
}

export default function SpaProductsPageContent() {
  const supabase = createClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<SpaProduct> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const productsQuery = useQuery({
    queryKey: ['spa-products'],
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
        .from('spa_products')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return { companyId: profile.company_id, products: (data || []) as SpaProduct[] };
    },
  });
  const companyId = productsQuery.data?.companyId || '';
  const products = productsQuery.data?.products || [];
  const isLoading = productsQuery.isPending;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !companyId) return;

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

      setEditingProduct((prev) => (prev ? { ...prev, image_url: publicUrl } : null));
      toast.success('Imagen subida correctamente');
    } catch (error: unknown) {
      console.error('Error subiendo imagen:', error);
      toast.error('Error al subir imagen: ' + errorMessage(error));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    if (
      !editingProduct?.name ||
      editingProduct?.price === undefined ||
      editingProduct?.stock === undefined
    ) {
      toast.error('Nombre, precio y stock son obligatorios');
      return;
    }

    setIsSaving(true);
    try {
      if (editingProduct.id) {
        // Update
        const { error } = await supabase
          .from('spa_products')
          .update({
            name: editingProduct.name,
            description: editingProduct.description,
            price: editingProduct.price,
            stock: editingProduct.stock,
            image_url: editingProduct.image_url,
            is_active: editingProduct.is_active ?? true,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingProduct.id);

        if (error) throw error;
        toast.success('Producto actualizado');
      } else {
        // Create
        const { error } = await supabase.from('spa_products').insert([
          {
            company_id: companyId,
            name: editingProduct.name,
            description: editingProduct.description,
            price: editingProduct.price,
            stock: editingProduct.stock,
            image_url: editingProduct.image_url,
            is_active: true,
          },
        ]);

        if (error) throw error;
        toast.success('Producto creado');
      }

      setIsModalOpen(false);
      await productsQuery.refetch();
    } catch (error: unknown) {
      toast.error('Error guardando producto: ' + errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmAction('¿Seguro que deseas archivar este producto?'))) return;
    try {
      const { error } = await supabase
        .from('spa_products')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      toast.success('Producto archivado');
      await productsQuery.refetch();
    } catch (error: unknown) {
      toast.error('Error al archivar: ' + errorMessage(error));
    }
  };

  const openNew = () => {
    setEditingProduct({ is_active: true, stock: 0, price: 0 });
    setIsModalOpen(true);
  };

  const openEdit = (product: SpaProduct) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (productsQuery.isError) {
    return (
      <div className="rounded-2xl border border-danger/20 bg-danger/5 p-6" role="alert">
        <p className="text-danger">{productsQuery.error.message}</p>
        <button
          type="button"
          className="btn btn-outline-danger mt-4"
          onClick={() => productsQuery.refetch()}
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-black-light dark:border-dark-light">
        <div>
          <h1 className="type-page-title flex items-center gap-3 text-black dark:text-white">
            <Package className="w-8 h-8 text-primary" /> Inventario de Productos
          </h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
            Administra tu inventario, precios y existencias de productos de cabina o retail.
          </p>
        </div>
        <button onClick={openNew} className="btn btn-primary gap-2 w-full sm:w-auto min-h-[44px]">
          <Plus className="w-4 h-4" /> Nuevo Producto
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-6">
        {products.length === 0 ? (
          <div className="col-span-full rounded-3xl bg-white/50 dark:bg-dark/50 text-center py-20">
            <Package className="w-12 h-12 mx-auto text-zinc-300 dark:text-zinc-600 mb-6 opacity-50" />
            <p className="text-zinc-500 dark:text-zinc-400 text-lg font-medium">
              No tienes productos registrados.
            </p>
          </div>
        ) : (
          products.map((product) => (
            <div
              key={product.id}
              className="group relative flex flex-col p-1.5 rounded-2xl border border-black-light/30 dark:border-dark-dark-light bg-white/40 dark:bg-dark-light/10 hover:border-black-light/60 dark:hover:border-dark-light transition-colors"
            >
              <div className="aspect-square w-full bg-zinc-100 dark:bg-zinc-900 rounded-xl flex items-center justify-center relative overflow-hidden mb-2">
                {product.image_url ? (
                  <Image
                    src={product.image_url}
                    alt={product.name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105"
                  />
                ) : (
                  <Package className="w-10 h-10 text-zinc-300 dark:text-zinc-700" />
                )}

                <div className="absolute inset-0 bg-black/5 dark:bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                <div className="absolute top-2 right-2 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(product)}
                    className="min-h-[44px] min-w-[44px] bg-white/95 text-black rounded-xl shadow-sm border border-black/5 flex items-center justify-center transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-events-auto"
                    aria-label={`Editar ${product.name}`}
                    title="Editar producto"
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(product.id)}
                    className="min-h-[44px] min-w-[44px] bg-white/95 text-danger rounded-xl shadow-sm border border-black/5 flex items-center justify-center transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger pointer-events-auto"
                    aria-label={`Archivar ${product.name}`}
                    title="Archivar producto"
                  >
                    <Archive className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {!product.is_active && (
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/80 backdrop-blur-md text-white text-xs font-bold uppercase tracking-widest rounded-full">
                    Agotado / Inactivo
                  </div>
                )}
              </div>

              <div className="flex flex-col flex-1 px-1.5 pb-1">
                <div className="flex justify-between items-start gap-2 mb-1">
                  <h3 className="text-sm font-bold tracking-tight text-black dark:text-white leading-tight group-hover:text-primary transition-colors">
                    {product.name}
                  </h3>
                  <span className="text-sm font-bold tracking-tight text-black dark:text-white whitespace-nowrap">
                    S/ {product.price}
                  </span>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mb-2 font-medium leading-relaxed">
                  {product.description || 'Sin descripción detallada.'}
                </p>

                <div className="mt-auto pt-1 flex items-center">
                  {product.stock > 0 ? (
                    <span
                      className={`text-xs font-bold uppercase tracking-widest flex items-center gap-1 ${product.stock <= 5 ? 'text-warning' : 'text-zinc-400'}`}
                    >
                      <span
                        className={`w-1 h-1 rounded-full ${product.stock <= 5 ? 'bg-warning' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                      ></span>
                      {product.stock} disp.
                    </span>
                  ) : (
                    <span className="text-xs font-bold uppercase tracking-widest text-danger flex items-center gap-1">
                      <span className="w-1 h-1 rounded-full bg-danger"></span>
                      Sin stock
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-2 duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] my-auto"
          >
            <div className="flex items-center justify-between p-6 border-b border-black-light dark:border-dark-light">
              <h3
                id="product-modal-title"
                className="text-2xl font-semibold tracking-tight text-black dark:text-white flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  {editingProduct?.id ? (
                    <Edit2 className="w-5 h-5 text-primary" />
                  ) : (
                    <Plus className="w-5 h-5 text-primary" />
                  )}
                </div>
                {editingProduct?.id ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                type="button"
                aria-label="Cerrar formulario de producto"
                className="min-h-[44px] min-w-[44px] text-zinc-400 hover:text-zinc-600 dark:hover:text-white transition-colors bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center"
                onClick={() => setIsModalOpen(false)}
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              <div className="flex flex-col items-center mb-8">
                <div className="relative group">
                  <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 overflow-hidden flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-900/50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer group-hover:border-primary/50">
                    {editingProduct?.image_url ? (
                      <>
                        <Image
                          src={editingProduct.image_url}
                          alt="Vista previa del producto"
                          fill
                          sizes="128px"
                          className="object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 min-h-[44px] bg-black/65 flex items-center justify-center backdrop-blur-sm">
                          <label className="min-h-[44px] w-full cursor-pointer text-white flex items-center justify-center gap-2">
                            {uploadingImage ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <ImageIcon className="w-5 h-5" />
                            )}
                            <span className="text-xs font-semibold">Cambiar foto</span>
                            <input
                              type="file"
                              className="hidden"
                              accept="image/*"
                              onChange={handleImageUpload}
                              disabled={uploadingImage}
                            />
                          </label>
                        </div>
                      </>
                    ) : (
                      <label className="w-full h-full cursor-pointer flex flex-col items-center justify-center text-zinc-400 hover:text-primary transition-colors">
                        {uploadingImage ? (
                          <Loader2 className="w-6 h-6 mb-2 animate-spin" />
                        ) : (
                          <ImageIcon className="w-8 h-8 mb-2" />
                        )}
                        <span className="text-xs font-medium uppercase tracking-wider">
                          Subir Foto
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploadingImage}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3 col-span-1 md:col-span-2">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <Tag className="w-4 h-4 text-primary" /> Nombre del Producto *
                  </label>
                  <input
                    type="text"
                    className="form-input w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                    value={editingProduct?.name || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="Ej: Crema Hidratante"
                  />
                </div>

                <div className="space-y-3 col-span-1 md:col-span-2">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" /> Descripción
                  </label>
                  <textarea
                    className="form-textarea w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                    value={editingProduct?.description || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    placeholder="Detalles del producto..."
                    rows={3}
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <Coins className="w-4 h-4 text-primary" /> Precio *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-medium">
                      S/
                    </span>
                    <input
                      type="number"
                      className="form-input pl-8 w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                      value={editingProduct?.price || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, price: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                    <Box className="w-4 h-4 text-primary" /> Stock (Unidades) *
                  </label>
                  <input
                    type="number"
                    className="form-input w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark"
                    value={editingProduct?.stock || 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value) })
                    }
                  />
                </div>

                <div className="col-span-1 md:col-span-2 pt-4 border-t border-black-light dark:border-dark-light my-2">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={editingProduct?.is_active ?? true}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, is_active: e.target.checked })
                        }
                      />
                      <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/10 rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-transform dark:border-zinc-600 peer-checked:bg-primary"></div>
                    </div>
                    <span className="text-sm font-semibold text-black dark:text-white group-hover:text-primary transition-colors">
                      Producto Activo (Visible)
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t border-black-light dark:border-dark-light bg-zinc-50 dark:bg-zinc-900/50">
              <button
                onClick={() => setIsModalOpen(false)}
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
                  'Guardar Producto'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
