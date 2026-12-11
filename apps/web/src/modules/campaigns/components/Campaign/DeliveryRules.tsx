import React from 'react';
import { Timer, Clock } from 'lucide-react';

export function DeliveryRules({
  minDelaySec,
  setMinDelaySec,
  maxDelaySec,
  setMaxDelaySec,
  targetMessageCount,
}: {
  minDelaySec: number;
  setMinDelaySec: (sec: number) => void;
  maxDelaySec: number;
  setMaxDelaySec: (sec: number) => void;
  targetMessageCount: number;
}) {
  const avgDelay = (minDelaySec + maxDelaySec) / 2;
  const estimatedSeconds = targetMessageCount * avgDelay;

  const formatTime = (seconds: number) => {
    if (seconds === 0) return '0 min';
    if (seconds < 60) return `~${Math.round(seconds)} seg`;
    const mins = Math.floor(seconds / 60);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) return `~${hrs} hr ${mins % 60} min`;
    return `~${mins} min`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-primary font-bold">
          3
        </div>
        <h3 className="m-0 text-xl font-bold dark:text-white-light">Cadencia de Envío</h3>
      </div>

      <div className="flex flex-col gap-5 sm:pl-11">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Para evitar ser detectado como SPAM, el sistema espera un tiempo aleatorio entre cada
          mensaje enviado. Configura los rangos de espera aquí.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="campaign-min-delay"
              className="text-sm font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Pausa mínima (segundos)
            </label>
            <div className="relative">
              <Timer className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
              <input
                type="number"
                min={30}
                max={600}
                id="campaign-min-delay"
                value={minDelaySec}
                onChange={(e) => setMinDelaySec(Number(e.target.value))}
                onBlur={() => setMinDelaySec(Math.max(30, minDelaySec))}
                className="w-full rounded-xl border border-slate-200 bg-transparent py-3 pl-9 pr-4 text-base text-slate-900 outline-none transition-[border-color,box-shadow] duration-200 focus:border-primary focus:ring-1 focus:ring-primary/50 dark:border-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="campaign-max-delay"
              className="text-sm font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Pausa máxima (segundos)
            </label>
            <div className="relative">
              <Timer className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
              <input
                type="number"
                min={30}
                max={600}
                id="campaign-max-delay"
                value={maxDelaySec}
                onChange={(e) => setMaxDelaySec(Number(e.target.value))}
                onBlur={() => setMaxDelaySec(Math.max(30, Math.max(minDelaySec, maxDelaySec)))}
                className="w-full rounded-xl border border-slate-200 bg-transparent py-3 pl-9 pr-4 text-base text-slate-900 outline-none transition-[border-color,box-shadow] duration-200 focus:border-primary focus:ring-1 focus:ring-primary/50 dark:border-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-1 rounded-xl bg-primary/5 p-4">
          <h4 className="text-sm font-semibold text-primary flex items-center gap-2">
            <Clock size={16} /> Tiempo Estimado de Ejecución
          </h4>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Tiempo activo aproximado:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatTime(estimatedSeconds)}
            </strong>{' '}
            para {targetMessageCount} mensajes. Los horarios, límites diarios y reintentos pueden
            alargar el envío.
          </p>
        </div>
      </div>
    </div>
  );
}
