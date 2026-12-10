import React, { useState } from 'react';
import {
  Bell,
  CalendarPlus,
  CheckCheck,
  Clock,
  Flame,
  Mail,
  MessageCircle,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  NotificationChannel,
  PlannerAlert,
  PlannerConsents,
  PlannerPlayer,
} from '../../types/planner';

interface AlertsViewProps {
  player: PlannerPlayer;
  alerts: PlannerAlert[];
  onMarkRead: (alertId: string) => void;
  onMarkAllRead: () => void;
  onSavePrefs: (
    channel: NotificationChannel,
    target: string,
    consents: PlannerConsents,
  ) => void;
  onOpenEventInPlan: (eventId?: string) => void;
}

const ALERT_BADGES: Record<
  PlannerAlert['tipo'],
  { label: string; colorVar: string; bgVar: string }
> = {
  cambio_horario: {
    label: 'Cambio de horario',
    colorVar: 'var(--pp-amber)',
    bgVar: 'var(--pp-amber-soft)',
  },
  nuevo_evento: {
    label: 'Nuevo torneo compatible',
    colorVar: 'var(--pp-emerald)',
    bgVar: 'var(--pp-emerald-soft)',
  },
  oferta_especial: {
    label: 'Oferta relámpago',
    colorVar: 'var(--pp-accent)',
    bgVar: 'var(--pp-accent-soft)',
  },
  cancelacion: {
    label: 'Cancelación',
    colorVar: 'var(--pp-danger)',
    bgVar: 'var(--pp-danger-soft)',
  },
};

export const AlertsView: React.FC<AlertsViewProps> = ({
  player,
  alerts,
  onMarkRead,
  onMarkAllRead,
  onSavePrefs,
  onOpenEventInPlan,
}) => {
  const [channel, setChannel] = useState<NotificationChannel>(player.notificationChannel);
  const [target, setTarget] = useState<string>(player.notificationTarget);
  const [consents, setConsents] = useState<PlannerConsents>(player.consents);

  const unreadCount = alerts.filter((a) => !a.leida).length;

  return (
    <div className="max-w-3xl mx-auto px-4 pt-3 pb-28 space-y-6 planner-animate-in">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Bell className="w-6 h-6" style={{ color: 'var(--pp-accent)' }} />
            Alertas inteligentes
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
            Cero spam: máximo 1 resumen diario + avisos al instante si cambia un evento guardado.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border planner-tap flex-shrink-0"
            style={{ backgroundColor: 'var(--pp-surface)', borderColor: 'var(--pp-border)' }}
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Marcar leídas
          </button>
        )}
      </div>

      {/* Alert Feed */}
      <section className="space-y-2.5">
        {alerts.length === 0 ? (
          <div className="planner-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--pp-muted)' }}>
            No tienes alertas todavía. Cuando una tienda cambie un horario o aparezca un torneo que calce contigo, aparecerá aquí.
          </div>
        ) : (
          alerts.map((al) => {
            const badge = ALERT_BADGES[al.tipo];
            const dateLabel = new Date(al.enviadaEn).toLocaleTimeString('es-CL', {
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={al.id}
                onClick={() => onMarkRead(al.id)}
                className="planner-card rounded-2xl p-4 cursor-pointer transition-all"
                style={{
                  borderColor: !al.leida ? 'var(--pp-accent)' : 'var(--pp-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold"
                    style={{ backgroundColor: badge.bgVar, color: badge.colorVar }}
                  >
                    {al.tipo === 'cambio_horario' && <Clock className="w-3 h-3" />}
                    {al.tipo === 'oferta_especial' && <Flame className="w-3 h-3" />}
                    {al.tipo === 'nuevo_evento' && <CalendarPlus className="w-3 h-3" />}
                    {badge.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] planner-mono" style={{ color: 'var(--pp-muted)' }}>
                      {dateLabel}
                    </span>
                    {!al.leida && (
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--pp-accent)' }}
                      />
                    )}
                  </div>
                </div>

                <h3 className="font-bold text-sm">{al.titulo}</h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--pp-muted)' }}>
                  {al.mensaje}
                </p>

                {al.eventoId && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(al.id);
                        onOpenEventInPlan(al.eventoId);
                      }}
                      className="text-xs font-bold underline"
                      style={{ color: 'var(--pp-accent)' }}
                    >
                      Ver en mi semana →
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Channel Configuration */}
      <section className="planner-card rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--pp-emerald)' }} />
            ¿Por dónde quieres recibir alertas?
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
            Elige un canal y controla qué avisos aceptas. Baja en un clic en cualquier momento.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
              { id: 'email', label: 'Correo', icon: Mail },
              { id: 'push', label: 'Push web', icon: Smartphone },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = channel === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChannel(opt.id)}
                className="p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold planner-tap"
                style={{
                  backgroundColor: active ? 'var(--pp-accent-soft)' : 'var(--pp-surface-alt)',
                  borderColor: active ? 'var(--pp-accent)' : 'var(--pp-border)',
                  color: active ? 'var(--pp-accent)' : 'var(--pp-ink)',
                }}
              >
                <Icon className="w-4 h-4" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {channel !== 'push' && (
          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--pp-muted)' }}>
              {channel === 'whatsapp' ? 'Número WhatsApp (+56 9 ...)' : 'Tu correo electrónico'}
            </label>
            <input
              type={channel === 'email' ? 'email' : 'tel'}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={channel === 'whatsapp' ? '+56 9 8765 4321' : 'jugador@correo.cl'}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none"
              style={{
                backgroundColor: 'var(--pp-surface-alt)',
                borderColor: 'var(--pp-border-strong)',
                color: 'var(--pp-ink)',
              }}
            />
          </div>
        )}

        <div className="space-y-2 pt-1">
          {[
            {
              key: 'scheduleChanges' as const,
              label: 'Cambios de horario o cancelaciones en eventos guardados',
            },
            {
              key: 'dailyDigest' as const,
              label: 'Resumen diario (máx. 1 al día) cuando aparece un torneo compatible',
            },
            {
              key: 'flashOffers' as const,
              label: 'Ofertas relámpago de tiendas en mi zona y juegos',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer"
              style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)' }}
            >
              <span className="text-xs font-semibold">{item.label}</span>
              <input
                type="checkbox"
                checked={consents[item.key]}
                onChange={(e) =>
                  setConsents((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="w-4 h-4 accent-[#e84c22]"
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onSavePrefs(channel, target, consents)}
          className="w-full py-3 rounded-xl text-sm font-extrabold text-white planner-tap"
          style={{ backgroundColor: 'var(--pp-ink)' }}
        >
          Guardar preferencias de alertas
        </button>
      </section>
    </div>
  );
};
