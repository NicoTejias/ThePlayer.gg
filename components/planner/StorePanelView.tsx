import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Edit3,
  Flame,
  Plus,
  Send,
  Store as StoreIcon,
  Users,
} from 'lucide-react';
import {
  DayOfWeek,
  DemandBucket,
  GAME_CATALOG,
  PlannerCounteroffer,
  PlannerEvent,
  PlannerGameId,
  PlannerStore,
} from '../../types/planner';
import {
  canStoreSendCounteroffer,
  DAY_NAMES,
  formatCLP,
  formatTimeRemaining,
  getGameLabel,
} from '../../utils/plannerEngine';
import { getIsoDateForDayOfWeek } from '../../data/plannerSeed';

interface StorePanelViewProps {
  stores: PlannerStore[];
  activeStore: PlannerStore;
  onSelectStore: (storeId: string) => void;
  events: PlannerEvent[];
  demand: DemandBucket[];
  offers: PlannerCounteroffer[];
  onConfirmEvent: (eventId: string) => void;
  onUpsertEvent: (payload: {
    id?: string;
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
  onSendCounteroffer: (payload: {
    tiendaId: string;
    intencionId: string;
    eventoId?: string;
    tipo: 'contraoferta' | 'relampago';
    juego: PlannerGameId;
    formato: string;
    precioOriginalClp: number;
    precioFinalClp: number;
    beneficio: string;
    texto: string;
    hora: string;
    dayOfWeek: DayOfWeek;
    hoursValid: number;
  }) => boolean;
}

export const StorePanelView: React.FC<StorePanelViewProps> = ({
  stores,
  activeStore,
  onSelectStore,
  events,
  demand,
  offers,
  onConfirmEvent,
  onUpsertEvent,
  onSendCounteroffer,
}) => {
  const [tab, setTab] = useState<'calendario' | 'demanda' | 'ofertas'>('demanda');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [showEventForm, setShowEventForm] = useState(false);

  // Event quick-form state
  const [evTitle, setEvTitle] = useState('Modern Semanal');
  const [evGame, setEvGame] = useState<PlannerGameId>('mtg');
  const [evFormat, setEvFormat] = useState('Modern');
  const [evDay, setEvDay] = useState<DayOfWeek>(1);
  const [evHora, setEvHora] = useState('19:30');
  const [evPrice, setEvPrice] = useState(7000);
  const [evCupos, setEvCupos] = useState(24);

  // Counteroffer modal/drawer state
  const [offerModalDemand, setOfferModalDemand] = useState<DemandBucket | null>(null);
  const [offerType, setOfferType] = useState<'contraoferta' | 'relampago'>('contraoferta');
  const [offerOriginal, setOfferOriginal] = useState(7000);
  const [offerFinal, setOfferFinal] = useState(5000);
  const [offerBenefit, setOfferBenefit] = useState('Descuento $2.000 + 1 sobre promo');
  const [offerText, setOfferText] = useState('Ven a jugar con nosotros esta semana, cupos garantizados.');
  const [offerDay, setOfferDay] = useState<DayOfWeek>(1);
  const [offerHora, setOfferHora] = useState('19:30');
  const [offerHours, setOfferHours] = useState(24);

  const storeEvents = useMemo(
    () =>
      events
        .filter((e) => e.tiendaId === activeStore.id && e.estado !== 'cancelado')
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    [events, activeStore.id],
  );

  const storeOffers = useMemo(
    () => offers.filter((o) => o.tiendaId === activeStore.id),
    [offers, activeStore.id],
  );

  const metrics = useMemo(() => {
    const enviadas = storeOffers.length;
    const vistas = storeOffers.reduce((s, o) => s + o.vistas, 0);
    const aceptadas = storeOffers.filter((o) => o.estado === 'aceptada').length;
    return { enviadas, vistas, aceptadas };
  }, [storeOffers]);

  const startNewEvent = () => {
    setEditingEventId(null);
    setEvTitle(`${getGameLabel(activeStore.juegos[0] || 'mtg').nombreCorto} Semanal`);
    setEvGame(activeStore.juegos[0] || 'mtg');
    const catalog = GAME_CATALOG.find((g) => g.id === (activeStore.juegos[0] || 'mtg'));
    setEvFormat(catalog?.formatos[0] || 'Standard');
    setEvDay(1);
    setEvHora('19:30');
    setEvPrice(6000);
    setEvCupos(24);
    setShowEventForm(true);
  };

  const startEditEvent = (ev: PlannerEvent) => {
    setEditingEventId(ev.id);
    setEvTitle(ev.titulo);
    setEvGame(ev.juego);
    setEvFormat(ev.formato);
    setEvDay(ev.dayOfWeek);
    setEvHora(ev.hora);
    setEvPrice(ev.precioClp);
    setEvCupos(ev.cupos);
    setShowEventForm(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    onUpsertEvent({
      id: editingEventId || undefined,
      tiendaId: activeStore.id,
      titulo: evTitle.trim() || 'Torneo semanal',
      juego: evGame,
      formato: evFormat,
      dayOfWeek: evDay,
      fechaIso: getIsoDateForDayOfWeek(evDay),
      hora: evHora,
      precioClp: evPrice,
      cupos: evCupos,
      direccion: activeStore.direccion,
    });
    setShowEventForm(false);
    setEditingEventId(null);
  };

  const openOfferComposer = (bucket: DemandBucket, type: 'contraoferta' | 'relampago') => {
    setOfferModalDemand(bucket);
    setOfferType(type);
    setOfferDay(bucket.diasTop[0] ?? 1);
    setOfferOriginal(type === 'relampago' ? 6000 : 7000);
    setOfferFinal(type === 'relampago' ? 1000 : 5500);
    setOfferBenefit(
      type === 'relampago'
        ? 'Oferta relámpago: entrada a $1.000 (primeros 8 cupos)'
        : 'Descuento directo + sobre al pozo',
    );
    setOfferText(
      type === 'relampago'
        ? `¡Relámpago de ${bucket.formato} en ${activeStore.nombre}! Cupos limitados.`
        : `Tenemos mesa lista para ${bucket.formato} en ${activeStore.comuna}. ¡Te esperamos!`,
    );
    setOfferHours(type === 'relampago' ? 6 : 24);
  };

  const submitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerModalDemand) return;
    const primaryIntentionId = offerModalDemand.intencionIds[0] || `agg-${offerModalDemand.key}`;
    const matchingStoreEv = storeEvents.find(
      (ev) => ev.juego === offerModalDemand.juego && ev.formato === offerModalDemand.formato,
    );

    const ok = onSendCounteroffer({
      tiendaId: activeStore.id,
      intencionId: primaryIntentionId,
      eventoId: matchingStoreEv?.id,
      tipo: offerType,
      juego: offerModalDemand.juego,
      formato: offerModalDemand.formato,
      precioOriginalClp: offerOriginal,
      precioFinalClp: offerFinal,
      beneficio: offerBenefit,
      texto: offerText,
      hora: offerHora,
      dayOfWeek: offerDay,
      hoursValid: offerHours,
    });

    if (ok) {
      setOfferModalDemand(null);
      setTab('ofertas');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 pt-3 pb-24 space-y-5 planner-animate-in">
      {/* Store Switcher Header */}
      <div className="planner-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: 'var(--pp-accent-soft)', color: 'var(--pp-accent)' }}
          >
            <StoreIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
              Panel de Tienda (Vista demo)
            </div>
            <div className="font-extrabold text-base">{activeStore.nombre}</div>
          </div>
        </div>

        <select
          value={activeStore.id}
          onChange={(e) => onSelectStore(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs font-bold border outline-none"
          style={{
            backgroundColor: 'var(--pp-surface-alt)',
            borderColor: 'var(--pp-border-strong)',
            color: 'var(--pp-ink)',
          }}
        >
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre} ({s.zona})
            </option>
          ))}
        </select>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'demanda' as const, label: 'Demanda zona', icon: Users },
          { id: 'calendario' as const, label: `Calendario (${storeEvents.length})`, icon: Calendar },
          { id: 'ofertas' as const, label: `Ofertas (${storeOffers.length})`, icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="py-2.5 px-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 planner-tap"
              style={{
                backgroundColor: active ? 'var(--pp-ink)' : 'var(--pp-surface)',
                color: active ? 'var(--pp-surface)' : 'var(--pp-ink)',
                borderColor: active ? 'var(--pp-ink)' : 'var(--pp-border)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DEMANDA AGREGADA */}
      {tab === 'demanda' && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-extrabold">Demanda real en {activeStore.zona}</h2>
            <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
              Intenciones anónimas y agregadas antes de que anuncies tu evento. Cero datos personales.
            </p>
          </div>

          {demand.length === 0 ? (
            <div className="planner-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--pp-muted)' }}>
              Aún no hay intenciones agregadas para los juegos de esta tienda esta semana.
            </div>
          ) : (
            demand.map((bucket) => {
              const game = getGameLabel(bucket.juego);
              const primaryIntId = bucket.intencionIds[0] || `agg-${bucket.key}`;
              const canCounter = canStoreSendCounteroffer(activeStore.id, primaryIntId, offers);

              return (
                <div key={bucket.key} className="planner-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{game.emoji}</span>
                        <h3 className="font-extrabold text-base">
                          {game.nombreCorto} · {bucket.formato}
                        </h3>
                      </div>
                      <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                        {bucket.zona} · Días preferidos:{' '}
                        <strong style={{ color: 'var(--pp-ink)' }}>
                          {bucket.diasTop.map((d) => DAY_NAMES[d].short).join(', ')}
                        </strong>
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="planner-mono text-2xl font-extrabold" style={{ color: 'var(--pp-emerald)' }}>
                        {bucket.totalJugadores}
                      </div>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>
                        jugadores
                      </div>
                    </div>
                  </div>

                  <div
                    className="rounded-xl p-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--pp-surface-alt)' }}
                  >
                    <span>
                      <strong>{bucket.sobreDiezMil}</strong> tienen presupuesto sobre $10.000
                    </span>
                    <span className="planner-mono font-bold">
                      Prom: {formatCLP(bucket.presupuestoPromedio)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!canCounter}
                      onClick={() => openOfferComposer(bucket, 'contraoferta')}
                      className="flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 planner-tap disabled:opacity-45"
                      style={{ backgroundColor: 'var(--pp-ink)' }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {canCounter ? 'Enviar 1 contraoferta' : 'Contraoferta ya enviada'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openOfferComposer(bucket, 'relampago')}
                      className="py-2.5 px-3 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 planner-tap"
                      style={{ backgroundColor: 'var(--pp-accent)' }}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Oferta relámpago
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* TAB 2: CALENDARIO TIENDA */}
      {tab === 'calendario' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">Calendario de {activeStore.nombre}</h2>
              <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                Lo que editas manualmente tiene prioridad absoluta sobre el bot de ingesta.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewEvent}
              className="px-3.5 py-2.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center gap-1.5 planner-tap flex-shrink-0"
              style={{ backgroundColor: 'var(--pp-accent)' }}
            >
              <Plus className="w-4 h-4" />
              Crear evento
            </button>
          </div>

          {showEventForm && (
            <form onSubmit={handleSaveEvent} className="planner-card rounded-2xl p-4 space-y-3">
              <div className="font-extrabold text-sm">
                {editingEventId ? 'Editar evento (avisa a jugadores con este evento)' : 'Nuevo evento en 1 minuto'}
              </div>
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Nombre del torneo"
                className="w-full rounded-xl px-3 py-2.5 text-sm border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={evGame}
                  onChange={(e) => {
                    const g = e.target.value as PlannerGameId;
                    setEvGame(g);
                    const cat = GAME_CATALOG.find((x) => x.id === g);
                    if (cat) setEvFormat(cat.formatos[0]);
                  }}
                  className="rounded-xl px-3 py-2 text-xs font-bold border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                >
                  {GAME_CATALOG.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nombreCorto}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={evFormat}
                  onChange={(e) => setEvFormat(e.target.value)}
                  placeholder="Formato"
                  className="rounded-xl px-3 py-2 text-xs font-bold border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <select
                  value={evDay}
                  onChange={(e) => setEvDay(Number(e.target.value) as DayOfWeek)}
                  className="rounded-xl px-2 py-2 text-xs font-bold border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                >
                  {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                    <option key={d} value={d}>
                      {DAY_NAMES[d].full}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={evHora}
                  onChange={(e) => setEvHora(e.target.value)}
                  className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
                <input
                  type="number"
                  step={500}
                  min={0}
                  value={evPrice}
                  onChange={(e) => setEvPrice(Number(e.target.value))}
                  className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
                <input
                  type="number"
                  min={4}
                  value={evCupos}
                  onChange={(e) => setEvCupos(Number(e.target.value))}
                  className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold text-white planner-tap"
                  style={{ backgroundColor: 'var(--pp-emerald)' }}
                >
                  Guardar y publicar
                </button>
                <button
                  type="button"
                  onClick={() => setShowEventForm(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border"
                  style={{ borderColor: 'var(--pp-border)' }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {storeEvents.map((ev) => {
            const isBot = ev.fuente !== 'store_manual';
            const game = getGameLabel(ev.juego);
            return (
              <div key={ev.id} className="planner-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="planner-mono text-xs font-extrabold">
                        {DAY_NAMES[ev.dayOfWeek].short} {ev.hora}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{
                          backgroundColor: isBot ? 'var(--pp-amber-soft)' : 'var(--pp-emerald-soft)',
                          color: isBot ? 'var(--pp-amber)' : 'var(--pp-emerald)',
                        }}
                      >
                        {isBot ? 'Importado por bot (sin confirmar)' : 'Confirmado por tienda'}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm mt-1">{ev.titulo}</h3>
                    <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                      {game.emoji} {ev.formato} · {ev.cupos} cupos
                    </p>
                  </div>
                  <div className="planner-mono text-base font-extrabold">
                    {formatCLP(ev.precioClp)}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--pp-border)' }}>
                  {isBot && (
                    <button
                      type="button"
                      onClick={() => onConfirmEvent(ev.id)}
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 planner-tap"
                      style={{ backgroundColor: 'var(--pp-emerald)' }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirmar evento
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditEvent(ev)}
                    className="py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 planner-tap"
                    style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)' }}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 3: METRICAS Y CONTRAOFERTAS */}
      {tab === 'ofertas' && (
        <section className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: 'Enviadas', val: metrics.enviadas },
              { label: 'Vistas', val: metrics.vistas },
              { label: 'Aceptadas', val: metrics.aceptadas },
            ].map((m) => (
              <div key={m.label} className="planner-card rounded-2xl p-3.5 text-center">
                <div className="planner-mono text-2xl font-extrabold">{m.val}</div>
                <div className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>
                  {m.label}
                </div>
              </div>
            ))}
          </div>

          {storeOffers.length === 0 ? (
            <div className="planner-card rounded-2xl p-6 text-center text-xs" style={{ color: 'var(--pp-muted)' }}>
              Esta tienda no ha enviado contraofertas esta semana. Ve a “Demanda zona” para responder a jugadores activos.
            </div>
          ) : (
            <div className="space-y-2.5">
              {storeOffers.map((o) => (
                <div key={o.id} className="planner-card rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase">
                      {o.tipo === 'relampago' ? '⚡ Relámpago' : 'Contraoferta'} · {o.formato}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase"
                      style={{
                        backgroundColor:
                          o.estado === 'aceptada'
                            ? 'var(--pp-emerald-soft)'
                            : o.estado === 'rechazada'
                            ? 'var(--pp-danger-soft)'
                            : 'var(--pp-amber-soft)',
                        color:
                          o.estado === 'aceptada'
                            ? 'var(--pp-emerald)'
                            : o.estado === 'rechazada'
                            ? 'var(--pp-danger)'
                            : 'var(--pp-amber)',
                      }}
                    >
                      {o.estado}
                    </span>
                  </div>
                  <div className="mt-1 font-bold text-sm">
                    {formatCLP(o.precioFinalClp)} — {o.beneficio}
                  </div>
                  <div className="mt-1 text-xs flex justify-between" style={{ color: 'var(--pp-muted)' }}>
                    <span>{o.vistas} vistas</span>
                    <span className="planner-mono">{formatTimeRemaining(o.expiraEn)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Offer Composer Modal */}
      {offerModalDemand && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: 'rgba(15, 17, 21, 0.65)' }}
          onClick={() => setOfferModalDemand(null)}
        >
          <form
            onSubmit={submitOffer}
            onClick={(e) => e.stopPropagation()}
            className="planner-card w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-lg font-extrabold">
              {offerType === 'relampago' ? '⚡ Crear oferta relámpago' : 'Enviar contraoferta (máx. 1)'}
            </h3>
            <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
              Dirigida a {offerModalDemand.totalJugadores} jugadores de {offerModalDemand.formato} en {offerModalDemand.zona}.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>Precio normal (CLP)</label>
                <input
                  type="number"
                  step={500}
                  value={offerOriginal}
                  onChange={(e) => setOfferOriginal(Number(e.target.value))}
                  className="w-full rounded-xl px-3 py-2 text-sm font-bold planner-mono border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>Precio oferta (CLP)</label>
                <input
                  type="number"
                  step={500}
                  value={offerFinal}
                  onChange={(e) => setOfferFinal(Number(e.target.value))}
                  className="w-full rounded-xl px-3 py-2 text-sm font-bold planner-mono border"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={offerDay}
                onChange={(e) => setOfferDay(Number(e.target.value) as DayOfWeek)}
                className="rounded-xl px-2 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              >
                {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                  <option key={d} value={d}>{DAY_NAMES[d].short}</option>
                ))}
              </select>
              <input
                type="time"
                value={offerHora}
                onChange={(e) => setOfferHora(e.target.value)}
                className="rounded-xl px-2 py-2 text-xs font-bold planner-mono border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              />
              <select
                value={offerHours}
                onChange={(e) => setOfferHours(Number(e.target.value))}
                className="rounded-xl px-2 py-2 text-xs font-bold border"
                style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
              >
                <option value={6}>Expira 6h</option>
                <option value={12}>Expira 12h</option>
                <option value={24}>Expira 24h</option>
              </select>
            </div>

            <input
              type="text"
              required
              value={offerBenefit}
              onChange={(e) => setOfferBenefit(e.target.value)}
              placeholder="Beneficio (ej. 1 sobre gratis)"
              className="w-full rounded-xl px-3 py-2 text-sm border"
              style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
            />
            <textarea
              rows={2}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs border"
              style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
            />

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl text-sm font-extrabold text-white planner-tap"
                style={{ backgroundColor: 'var(--pp-accent)' }}
              >
                Publicar ahora
              </button>
              <button
                type="button"
                onClick={() => setOfferModalDemand(null)}
                className="px-4 py-3 rounded-xl text-xs font-bold border"
                style={{ borderColor: 'var(--pp-border)' }}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
