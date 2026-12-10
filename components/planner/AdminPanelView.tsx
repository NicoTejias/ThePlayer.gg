import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  ExternalLink,
  PlusCircle,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  DayOfWeek,
  GAME_CATALOG,
  PlannerCounteroffer,
  PlannerEvent,
  PlannerGameId,
  PlannerStore,
} from '../../types/planner';
import { DAY_NAMES, formatCLP, getGameLabel } from '../../utils/plannerEngine';
import { getIsoDateForDayOfWeek } from '../../data/plannerSeed';

interface AdminPanelViewProps {
  stores: PlannerStore[];
  events: PlannerEvent[];
  offers: PlannerCounteroffer[];
  lastBotRunAt: string | null;
  onApproveEvent: (eventId: string) => void;
  onRejectEvent: (eventId: string) => void;
  onRunBot: () => void;
  onModerateOffer: (offerId: string, action: 'expirada' | 'pendiente') => void;
  onAdminCreateEvent: (payload: {
    tiendaId: string;
    titulo: string;
    juego: PlannerGameId;
    formato: string;
    dayOfWeek: DayOfWeek;
    fechaIso: string;
    hora: string;
    precioClp: number;
    cupos: number;
    direccion: string;
  }) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  stores,
  events,
  offers,
  lastBotRunAt,
  onApproveEvent,
  onRejectEvent,
  onRunBot,
  onModerateOffer,
  onAdminCreateEvent,
}) => {
  const [showManualForm, setShowManualForm] = useState(false);
  const [storeId, setStoreId] = useState(stores[0]?.id || '');
  const [titulo, setTitulo] = useState('Torneo Especial Curado por Admin');
  const [juego, setJuego] = useState<PlannerGameId>('mtg');
  const [formato, setFormato] = useState('Modern');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>(5);
  const [hora, setHora] = useState('16:00');
  const [precioClp, setPrecioClp] = useState(6500);

  const reviewQueue = useMemo(
    () => events.filter((e) => e.estado === 'pendiente_revision'),
    [events],
  );

  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const store = storeMap.get(storeId) || stores[0];
    if (!store) return;
    onAdminCreateEvent({
      tiendaId: store.id,
      titulo,
      juego,
      formato,
      dayOfWeek,
      fechaIso: getIsoDateForDayOfWeek(dayOfWeek),
      hora,
      precioClp,
      cupos: 24,
      direccion: store.direccion,
    });
    setShowManualForm(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 pt-3 pb-24 space-y-6 planner-animate-in">
      <div>
        <h1 className="text-2xl font-extrabold">Admin Player — Curaduría y Bot</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
          Los eventos dudosos del bot van a cola de revisión (nunca se publican a ciegas).
        </p>
      </div>

      {/* Bot Ingestion Control */}
      <section className="planner-card rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--pp-emerald-soft)', color: 'var(--pp-emerald)' }}
            >
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">Bot de ingesta automática (Santiago)</h2>
              <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                Monitoreando {stores.filter((s) => s.activa).length} tiendas · Última corrida:{' '}
                {lastBotRunAt
                  ? new Date(lastBotRunAt).toLocaleTimeString('es-CL', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Nunca'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRunBot}
            className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white planner-tap"
            style={{ backgroundColor: 'var(--pp-ink)' }}
          >
            Ejecutar bot ahora
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--pp-border)' }}>
          {stores.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
              style={{ backgroundColor: 'var(--pp-surface-alt)' }}
            >
              <div className="min-w-0">
                <div className="font-bold truncate">{s.nombre}</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--pp-muted)' }}>
                  {s.comuna} · {s.reclamada ? 'Perfil reclamado' : 'Perfil público auto-importado'}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a href={s.web} target="_blank" rel="noopener noreferrer" className="underline">
                  Web
                </a>
                <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="underline">
                  IG
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Review Queue */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" style={{ color: 'var(--pp-amber)' }} />
            Cola de revisión ({reviewQueue.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold"
            style={{ color: 'var(--pp-accent)' }}
          >
            <PlusCircle className="w-4 h-4" />
            Carga manual
          </button>
        </div>

        {showManualForm && (
          <form onSubmit={handleManualSubmit} className="planner-card rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm">Cargar evento verificado manualmente</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              />
            </div>
            <div className="grid grid-cols-4 gap-2">
              <select
                value={juego}
                onChange={(e) => {
                  const g = e.target.value as PlannerGameId;
                  setJuego(g);
                  const cat = GAME_CATALOG.find((x) => x.id === g);
                  if (cat) setFormato(cat.formatos[0]);
                }}
                className="rounded-xl px-2 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              >
                {GAME_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>{g.nombreCorto}</option>
                ))}
              </select>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value) as DayOfWeek)}
                className="rounded-xl px-2 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              >
                {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                  <option key={d} value={d}>{DAY_NAMES[d].short}</option>
                ))}
              </select>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              />
              <input
                type="number"
                step={500}
                value={precioClp}
                onChange={(e) => setPrecioClp(Number(e.target.value))}
                className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl text-xs font-extrabold text-white"
              style={{ backgroundColor: 'var(--pp-emerald)' }}
            >
              Publicar evento
            </button>
          </form>
        )}

        {reviewQueue.length === 0 ? (
          <div className="planner-card rounded-2xl p-5 text-center text-xs" style={{ color: 'var(--pp-muted)' }}>
            Cola vacía. Todos los eventos importados están revisados.
          </div>
        ) : (
          reviewQueue.map((ev) => {
            const store = storeMap.get(ev.tiendaId);
            const game = getGameLabel(ev.juego);
            return (
              <div key={ev.id} className="planner-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className="px-2 py-0.5 rounded-md font-bold planner-mono"
                        style={{ backgroundColor: 'var(--pp-amber-soft)', color: 'var(--pp-amber)' }}
                      >
                        Confianza {Math.round(ev.confianza * 100)}%
                      </span>
                      <span className="font-semibold" style={{ color: 'var(--pp-muted)' }}>
                        Fuente: {ev.fuente}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm mt-1">{ev.titulo}</h3>
                    <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                      {store?.nombre} · {DAY_NAMES[ev.dayOfWeek].short} {ev.hora} · {game.emoji} {ev.formato} · {formatCLP(ev.precioClp)}
                    </p>
                  </div>
                  <a
                    href={ev.urlOriginal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg"
                    style={{ color: 'var(--pp-accent)' }}
                    title="Ver fuente original"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                {ev.cambioReciente && (
                  <div
                    className="p-2 rounded-xl text-xs font-semibold"
                    style={{ backgroundColor: 'var(--pp-surface-alt)', color: 'var(--pp-amber)' }}
                  >
                    Motivo de revisión: {ev.cambioReciente}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveEvent(ev.id)}
                    className="flex-1 py-2.5 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 planner-tap"
                    style={{ backgroundColor: 'var(--pp-emerald)' }}
                  >
                    <Check className="w-4 h-4" />
                    Aprobar y publicar
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectEvent(ev.id)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 planner-tap"
                    style={{ backgroundColor: 'var(--pp-danger-soft)', color: 'var(--pp-danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                    Descartar
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Moderation of active offers */}
      <section className="space-y-2.5">
        <h2 className="text-lg font-extrabold">Moderación de contraofertas ({offers.length})</h2>
        {offers.map((offer) => {
          const store = storeMap.get(offer.tiendaId);
          return (
            <div key={offer.id} className="planner-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-xs truncate">
                  {store?.nombre} · {offer.formato} ({formatCLP(offer.precioFinalClp)})
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--pp-muted)' }}>
                  {offer.beneficio} · Estado: {offer.estado}
                </div>
              </div>
              {offer.estado !== 'expirada' ? (
                <button
                  type="button"
                  onClick={() => onModerateOffer(offer.id, 'expirada')}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold flex-shrink-0"
                  style={{ backgroundColor: 'var(--pp-danger-soft)', color: 'var(--pp-danger)' }}
                >
                  Bajar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onModerateOffer(offer.id, 'pendiente')}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold flex-shrink-0"
                  style={{ backgroundColor: 'var(--pp-surface-alt)' }}
                >
                  Restaurar
                </button>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
};
