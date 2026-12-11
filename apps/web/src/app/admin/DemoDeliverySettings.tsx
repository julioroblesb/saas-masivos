'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { MessageCircle, Save } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { updateDemoDeliverySettings } from './actions';

export interface DemoDeliveryConfig {
  senderCompanyId: string | null;
  messagesEnabled: boolean;
  senders: Array<{ id: string; name: string; phone: string | null; connected: boolean }>;
}

export function DemoDeliverySettings({ config }: { config: DemoDeliveryConfig }) {
  const [sender, setSender] = useState(config.senderCompanyId || '');
  const [enabled, setEnabled] = useState(config.messagesEnabled);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const selected = config.senders.find((item) => item.id === sender);
  const options = config.senders.map((item) => ({
    value: item.id,
    label: `${item.name} · ${item.phone ? `+${item.phone}` : 'Sin número vinculado'} · ${item.connected ? 'Conectado' : 'Desconectado'}`,
  }));
  const save = async () => {
    setSaving(true);
    try {
      const result = await updateDemoDeliverySettings({
        senderCompanyId: sender || null,
        messagesEnabled: enabled,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success('Remitente de las demos actualizado');
      router.refresh();
    } finally {
      setSaving(false);
    }
  };
  return (
    <section
      aria-labelledby="demo-delivery-title"
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-dark"
    >
      <div className="mb-4 flex items-start gap-3">
        <MessageCircle className="mt-1 h-5 w-5 text-primary" />
        <div>
          <h2 id="demo-delivery-title" className="text-lg font-bold">
            WhatsApp de las demostraciones
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            El saludo y los seguimientos de nuevas demos salen desde el WhatsApp de este negocio. La
            plantilla de datos de la demo se conserva.
          </p>
        </div>
      </div>
      <label htmlFor="demo-sender-company" className="mb-2 block text-sm font-semibold">
        Negocio y número remitente
      </label>
      <CustomSelect
        inputId="demo-sender-company"
        aria-label="Remitente de mensajes demo"
        options={options}
        value={options.find((item) => item.value === sender) ?? null}
        onChange={(option) => setSender(option?.value || '')}
      />
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          className="form-checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        Enviar mensajes al abrir una demo
      </label>
      <p
        role="status"
        className={`mt-3 rounded-xl p-3 text-sm ${enabled && selected?.connected ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200'}`}
      >
        {!enabled
          ? 'Envíos desactivados. La demo del sistema seguirá disponible.'
          : selected?.connected
            ? `Remitente conectado${selected.phone ? `: +${selected.phone}` : ''}. Las nuevas solicitudes pueden encolarse.`
            : 'Remitente desconectado. Vincula el WhatsApp desde la cuenta de ese negocio; mientras tanto, la demo avisará que el mensaje no está disponible.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-xs text-zinc-500">
          Guardar no envía mensajes de prueba ni reenvía los pendientes anteriores.
        </p>
        <button
          className="btn btn-primary min-h-11 gap-2"
          disabled={saving || (enabled && !sender)}
          onClick={save}
        >
          <Save className="h-4 w-4" />
          {saving ? 'Guardando…' : 'Guardar remitente'}
        </button>
      </div>
    </section>
  );
}
