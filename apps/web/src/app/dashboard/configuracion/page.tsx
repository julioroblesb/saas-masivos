'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'react-hot-toast';
import { Loader2, Building2, X } from 'lucide-react';
import { AutoMessagesConfig } from './AutoMessagesConfig';
import { PaymentMethodsConfig } from './PaymentMethodsConfig';
import type { AutoMessageSettings } from '@/types/spa';

interface CompanySettings extends Record<string, unknown> {
  auto_messages?: Partial<AutoMessageSettings>;
  payment_methods?: string[];
}

export default function ConfiguracionPage() {
  const [companyName, setCompanyName] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [settings, setSettings] = useState<{ greetings: string[]; farewells: string[] }>({
    greetings: [],
    farewells: [],
  });
  const [newGreeting, setNewGreeting] = useState('');
  const [newFarewell, setNewFarewell] = useState('');
  const [fullSettingsObj, setFullSettingsObj] = useState<CompanySettings>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch('/api/settings/company', {
          cache: 'no-store',
        });
        const body = (await response.json()) as {
          data?: {
            company: {
              id: string;
              name: string;
              settings: Record<string, unknown>;
            };
          };
          error?: { message?: string };
        };
        if (!response.ok || !body.data) {
          throw new Error(body.error?.message ?? 'No se pudo cargar la configuración');
        }

        const { company } = body.data;
        const companySettings = company.settings;
        setCompanyId(company.id);
        setCompanyName(company.name);
        setFullSettingsObj(companySettings as CompanySettings);
        setSettings({
          greetings: Array.isArray(companySettings.greetings)
            ? companySettings.greetings.filter(
                (value): value is string => typeof value === 'string',
              )
            : [],
          farewells: Array.isArray(companySettings.farewells)
            ? companySettings.farewells.filter(
                (value): value is string => typeof value === 'string',
              )
            : [],
        });
      } catch (error) {
        console.error('Error cargando configuración:', error);
        toast.error(error instanceof Error ? error.message : 'No se pudo cargar la configuración');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSave = async () => {
    if (!companyName.trim()) {
      toast.error('El nombre de la empresa no puede estar vacío');
      return;
    }

    setIsSaving(true);
    try {
      const formattedSettings = {
        greetings: settings.greetings.filter((s: string) => s.trim()),
        farewells: settings.farewells.filter((s: string) => s.trim()),
      };

      const res = await fetch('/api/settings/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyName: companyName.trim(),
          settings: formattedSettings,
        }),
      });

      if (!res.ok) {
        const errorData = (await res.json()) as {
          error?: { message?: string };
        };
        throw new Error(errorData.error?.message || 'Error desconocido');
      }

      toast.success('Configuración actualizada');
    } catch (error: unknown) {
      console.error('Error al guardar:', error);
      toast.error(
        'Error al actualizar: ' + (error instanceof Error ? error.message : 'Error desconocido'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="workspace-page-heading">
        <div>
          <h1 className="type-page-title text-black dark:text-white">Configuración</h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
            Gestiona la información y ajustes de tu organización.
          </p>
        </div>
      </div>

      <div className="panel mb-6">
        <div className="flex items-center space-x-3 mb-6">
          <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold dark:text-white-light">Perfil de la Empresa</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Este nombre identifica a tu negocio dentro de Renova.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2 max-w-md">
            <label htmlFor="company-name" className="text-sm font-medium dark:text-white-light">
              Nombre de la Empresa
            </label>
            <Input
              id="company-name"
              aria-label="Nombre de la Empresa"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ej. Mi Agencia LLC"
              className="w-full form-input"
            />
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="flex items-center space-x-3 mb-6">
          <div className="p-2 bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 rounded-lg shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold dark:text-white-light">Saludos y despedidas</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Agrega varias opciones de saludo y despedida. El sistema alternará entre ellas al
              preparar tus mensajes.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-4">
              <label htmlFor="new-greeting" className="text-sm font-medium dark:text-white-light">
                Opciones para Saludo{' '}
                <code className="bg-primary/10 px-1 rounded text-xs ml-1 text-primary">
                  {'{{saludo}}'}
                </code>
              </label>

              <div className="flex flex-wrap gap-2 min-h-[40px] p-4 rounded-xl border border-black-light dark:border-dark-light bg-zinc-50 dark:bg-zinc-900/50">
                {settings.greetings.length === 0 && (
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">Sin saludos...</span>
                )}
                {settings.greetings.map((greet, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 px-3 py-1.5 rounded-lg text-sm font-medium"
                  >
                    <span>{greet}</span>
                    <button
                      aria-label={`Eliminar saludo ${greet}`}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          greetings: prev.greetings.filter((_, i) => i !== idx),
                        }))
                      }
                      className="inline-flex min-h-8 min-w-8 items-center justify-center hover:text-danger transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  id="new-greeting"
                  aria-label="Nuevo saludo"
                  value={newGreeting}
                  onChange={(e) => setNewGreeting(e.target.value)}
                  placeholder="Ej. Hola"
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newGreeting.trim()) {
                        setSettings((prev) => ({
                          ...prev,
                          greetings: [...prev.greetings, newGreeting.trim()],
                        }));
                        setNewGreeting('');
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (newGreeting.trim()) {
                      setSettings((prev) => ({
                        ...prev,
                        greetings: [...prev.greetings, newGreeting.trim()],
                      }));
                      setNewGreeting('');
                    }
                  }}
                >
                  Añadir
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <label htmlFor="new-farewell" className="text-sm font-medium dark:text-white-light">
                Opciones para Despedida{' '}
                <code className="bg-primary/10 px-1 rounded text-xs ml-1 text-primary">
                  {'{{despedida}}'}
                </code>
              </label>

              <div className="flex flex-wrap gap-2 min-h-[40px] p-4 rounded-xl border border-black-light dark:border-dark-light bg-zinc-50 dark:bg-zinc-900/50">
                {settings.farewells.length === 0 && (
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    Sin despedidas...
                  </span>
                )}
                {settings.farewells.map((farewell, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 px-3 py-1.5 rounded-lg text-sm font-medium"
                  >
                    <span>{farewell}</span>
                    <button
                      aria-label={`Eliminar despedida ${farewell}`}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          farewells: prev.farewells.filter((_, i) => i !== idx),
                        }))
                      }
                      className="inline-flex min-h-8 min-w-8 items-center justify-center hover:text-danger transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  id="new-farewell"
                  aria-label="Nueva despedida"
                  value={newFarewell}
                  onChange={(e) => setNewFarewell(e.target.value)}
                  placeholder="Ej. Saludos"
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newFarewell.trim()) {
                        setSettings((prev) => ({
                          ...prev,
                          farewells: [...prev.farewells, newFarewell.trim()],
                        }));
                        setNewFarewell('');
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (newFarewell.trim()) {
                      setSettings((prev) => ({
                        ...prev,
                        farewells: [...prev.farewells, newFarewell.trim()],
                      }));
                      setNewFarewell('');
                    }
                  }}
                >
                  Añadir
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-4 flex items-center justify-end">
        <button
          onClick={handleSave}
          disabled={isSaving || !companyName.trim()}
          className="btn btn-primary gap-2"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Guardando...
            </>
          ) : (
            'Guardar Cambios'
          )}
        </button>
      </div>

      {companyId && (
        <div className="space-y-8 mt-8 border-t border-black-light dark:border-dark-light pt-8">
          <PaymentMethodsConfig initialMethods={fullSettingsObj.payment_methods || []} />
          <AutoMessagesConfig initialSettings={fullSettingsObj} />
        </div>
      )}
    </div>
  );
}
