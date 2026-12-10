import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarCheck2,
  CheckCircle2,
  ExternalLink,
  GripVertical,
  MapPin,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DayOfWeek,
  PlannerCounteroffer,
  PlannerEvent,
  PlannerPlayer,
  PlannerStore,
  PlannerWeeklyPlan,
} from '../../types/planner';
import {
  DAY_NAMES,
  formatCLP,
  getEffectiveEventPrice,
  getGameLabel,
  RecommendationResult,
  ScoredEvent,
} from '../../utils/plannerEngine';

interface WeeklyPlanViewProps {
  player: PlannerPlayer;
  plan: PlannerWeeklyPlan;
  events: PlannerEvent[];
  stores: PlannerStore[];
  offers: PlannerCounteroffer[];
  recommendation: RecommendationResult;
  onAddEvent: (eventId: string) => void;
  onRemoveEvent: (eventId: string) => void;
  onSwapEvent: (oldEventId: string, newEventId: string) => void;
  onConfirmWeek: () => void;
  onRegenerate: () => void;
  onEditOnboarding: () => void;
  onGoToOffers: () => void;
  pendingOffersCount: number;
}

export const WeeklyPlanView: React.FC<WeeklyPlanViewProps> = ({
  player,
  plan,
  events,
  stores,
  offers,
  recommendation,
  onAddEvent,
  onRemoveEvent,
  onSwapEvent,
  onConfirmWeek,
  onRegenerate,
  onEditOnboarding,
  onGoToOffers,
  pendingOffersCount,
}) => {
  const [draggedEventId, setDraggedEventId] = useState<string | null>(null);
  const [dropZoneTarget, setDropZoneTarget] = useState<'plan' | 'pool' | null>(null);
  const [swapTargetEvent, setSwapTargetEvent] = useState<PlannerEvent | null>(null);
  const [showAllPool, setShowAllPool] = useState(false);

  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);
  const scoredMap = useMemo(
    () => new Map(recommendation.allEligibleEvents.map((s) => [s.event.id, s])),
    [recommendation.allEligibleEvents],
  );
  const acceptedOffers = useMemo(
    () => offers.filter((o) => o.estado === 'aceptada'),
    [offers],
  );

  const plannedItems = useMemo(() => {
    const evMap = new Map(events.map((e) => [e.id, e]));
    return plan.eventoIds
      .map((id) => evMap.get(id))
      .filter((e): e is PlannerEvent => Boolean(e))
      .sort((a, b) => (a.dayOfWeek !== b.dayOfWeek ? a.dayOfWeek - b.dayOfWeek : a.hora.localeCompare(b.hora)));
  }, [plan.eventoIds, events]);

  const poolItems = useMemo(() => {
    const inPlan = new Set(plan.eventoIds);
    return recommendation.allEligibleEvents.filter((item) => !inPlan.has(item.event.id));
  }, [recommendation.allEligibleEvents, plan.eventoIds]);

  const remainingBudget = player.presupuestoSemanal - plan.totalClp;
  const overBudget = remainingBudget < 0;
  const budgetPct =
    player.presupuestoSemanal > 0
      ? Math.min(100, Math.round((plan.totalClp / player.presupuestoSemanal) * 100))
      : 100;

  const handleDropToPlan = (e: React.DragEvent) => {
    e.preventDefault();
    setDropZoneTarget(null);
    const id = e.dataTransfer.getData('text/plain') || draggedEventId;
    if (id) onAddEvent(id);
    setDraggedEventId(null);
  };

  const handleDropToPool = (e: React.DragEvent) => {
    e.preventDefault();
    setDropZoneTarget(null);
    const id = e.dataTransfer.getData('text/plain') || draggedEventId;
    if (id) onRemoveEvent(id);
    setDraggedEventId(null);
  };

  const alternativesForSwap = useMemo(() => {
    if (!swapTargetEvent) return [];
    const sameDay = recommendation.alternativesByDay[swapTargetEvent.dayOfWeek] || [];
    const others = sameDay.filter((item) => item.event.id !== swapTargetEvent.id);
    if (others.length > 0) return others;
    // If no same-day alternative, offer nearby free-day options
    return poolItems.slice(0, 5);
  }, [swapTargetEvent, recommendation.alternativesByDay, poolItems]);

  return (
    <div className="max-w-3xl mx-auto px-4 pt-3 pb-28 space-y-5 planner-animate-in">
      {/* Live Budget Ticket Strip */}
      <div className="planner-card rounded-2xl p-4 sticky top-14 z-20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
              Tu semana {plan.semana} · {plannedItems.length} {plannedItems.length === 1 ? 'torneo' : 'torneos'}
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="planner-mono text-2xl sm:text-3xl font-extrabold">
                {formatCLP(plan.totalClp)}
              </span>
              <span className="text-xs font-semibold" style={{ color: 'var(--pp-muted)' }}>
                de {formatCLP(player.presupuestoSemanal)}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold planner-mono"
              style={{
                backgroundColor: overBudget ? 'var(--pp-danger-soft)' : 'var(--pp-emerald-soft)',
                color: overBudget ? 'var(--pp-danger)' : 'var(--pp-emerald)',
              }}
            >
              {overBudget
                ? `Te pasaste ${formatCLP(Math.abs(remainingBudget))}`
                : `Te sobran ${formatCLP(remainingBudget)}`}
            </div>
            <div className="mt-1.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onEditOnboarding}
                className="inline-flex items-center gap-1 text-[11px] font-bold underline"
                style={{ color: 'var(--pp-muted)' }}
              >
                <SlidersHorizontal className="w-3 h-3" />
                Ajustar perfil
              </button>
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 text-[11px] font-bold"
                style={{ color: 'var(--pp-accent)' }}
              >
                <RefreshCw className="w-3 h-3" />
                Recalcular
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--pp-surface-alt)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${budgetPct}%`,
              backgroundColor: overBudget ? 'var(--pp-danger)' : 'var(--pp-emerald)',
            }}
          />
        </div>
      </div>

      {/* Counteroffers nudge banner if pending */}
      {pendingOffersCount > 0 && (
        <button
          type="button"
          onClick={onGoToOffers}
          className="w-full planner-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left planner-tap"
          style={{ borderColor: 'var(--pp-accent)', backgroundColor: 'var(--pp-accent-soft)' }}
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">🔥</span>
            <div>
              <div className="font-bold text-sm" style={{ color: 'var(--pp-accent)' }}>
                Tienes {pendingOffersCount} {pendingOffersCount === 1 ? 'oferta' : 'ofertas'} de tiendas compitiendo por ti
              </div>
              <div className="text-xs" style={{ color: 'var(--pp-ink)' }}>
                ¿Qué me ofertái esta semana? Compara precios y beneficios con 1 toque.
              </div>
            </div>
          </div>
          <span
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white flex-shrink-0"
            style={{ backgroundColor: 'var(--pp-accent)' }}
          >
            Ver
          </span>
        </button>
      )}

      {/* Weekly Calendar Drop Zone ("En tu semana") */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDropZoneTarget('plan');
        }}
        onDragLeave={() => setDropZoneTarget(null)}
        onDrop={handleDropToPlan}
        className="space-y-3 rounded-2xl transition-all"
        style={{
          outline: dropZoneTarget === 'plan' ? '2px dashed var(--pp-emerald)' : 'none',
          padding: dropZoneTarget === 'plan' ? '8px' : '0px',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5" style={{ color: 'var(--pp-emerald)' }} />
            Tu plan de la semana
          </h2>
          <span className="text-[11px] font-semibold hidden sm:inline" style={{ color: 'var(--pp-muted)' }}>
            Arrastra tarjetas o usa los botones
          </span>
        </div>

        {/* 7-day mini strip */}
        <div className="grid grid-cols-7 gap-1.5">
          {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((day) => {
            const blocked = player.blockedDays.includes(day);
            const hasPlan = plannedItems.some((e) => e.dayOfWeek === day);
            return (
              <div
                key={day}
                className="rounded-xl py-2 px-1 text-center border text-[11px] font-bold"
                style={{
                  backgroundColor: hasPlan
                    ? 'var(--pp-emerald-soft)'
                    : blocked
                    ? 'var(--pp-surface-alt)'
                    : 'var(--pp-surface)',
                  borderColor: hasPlan ? 'var(--pp-emerald)' : 'var(--pp-border)',
                  color: hasPlan
                    ? 'var(--pp-emerald)'
                    : blocked
                    ? 'var(--pp-muted)'
                    : 'var(--pp-ink)',
                  opacity: blocked && !hasPlan ? 0.65 : 1,
                }}
              >
                <div>{DAY_NAMES[day].short}</div>
                <div className="text-[10px] mt-0.5">
                  {hasPlan ? '● Juegas' : blocked ? 'Bloq.' : 'Libre'}
                </div>
              </div>
            );
          })}
        </div>

        {plannedItems.length === 0 ? (
          <div
            className="planner-card rounded-2xl p-6 text-center border-dashed"
            style={{ borderColor: 'var(--pp-border-strong)' }}
          >
            <p className="font-bold text-base">Tu semana está vacía</p>
            <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
              Arrastra un evento desde abajo o toca "+ Agregar" para armar tu plan, o ajusta tu radio/presupuesto.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {plannedItems.map((ev) => {
              const store = storeMap.get(ev.tiendaId);
              const scored = scoredMap.get(ev.id);
              const game = getGameLabel(ev.juego);
              const effectivePrice = getEffectiveEventPrice(ev, acceptedOffers);
              const hasDiscount = effectivePrice < ev.precioClp;
              const sameDayCount = (recommendation.alternativesByDay[ev.dayOfWeek] || []).length;

              return (
                <div
                  key={ev.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggedEventId(ev.id);
                    e.dataTransfer.setData('text/plain', ev.id);
                  }}
                  onDragEnd={() => {
                    setDraggedEventId(null);
                    setDropZoneTarget(null);
                  }}
                  className="planner-card rounded-2xl p-4 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start gap-3">
                    <div className="pt-1 hidden sm:block" style={{ color: 'var(--pp-muted)' }}>
                      <GripVertical className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase planner-mono"
                            style={{ backgroundColor: 'var(--pp-ink)', color: 'var(--pp-surface)' }}
                          >
                            {DAY_NAMES[ev.dayOfWeek].short} {ev.hora}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-md text-[11px] font-bold"
                            style={{ backgroundColor: 'var(--pp-surface-alt)', color: 'var(--pp-ink)' }}
                          >
                            {game.emoji} {game.nombreCorto} · {ev.formato}
                          </span>
                        </div>

                        <div className="text-right">
                          {hasDiscount && (
                            <span className="text-xs line-through mr-1.5 planner-mono" style={{ color: 'var(--pp-muted)' }}>
                              {formatCLP(ev.precioClp)}
                            </span>
                          )}
                          <span
                            className="planner-mono text-base font-extrabold"
                            style={{ color: hasDiscount ? 'var(--pp-emerald)' : 'var(--pp-ink)' }}
                          >
                            {formatCLP(effectivePrice)}
                          </span>
                        </div>
                      </div>

                      <h3 className="font-bold text-base mt-2 leading-snug">{ev.titulo}</h3>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--pp-muted)' }}>
                        <span className="font-semibold" style={{ color: 'var(--pp-ink)' }}>
                          {store?.nombre || 'Tienda'}
                        </span>
                        {scored && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {scored.distanceKm} km
                          </span>
                        )}
                        <span>{ev.direccion}</span>
                      </div>

                      {ev.cambioReciente && (
                        <div
                          className="mt-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                          style={{ backgroundColor: 'var(--pp-amber-soft)', color: 'var(--pp-amber)' }}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                          {ev.cambioReciente}
                        </div>
                      )}

                      <div className="mt-3 pt-3 planner-ticket-divider flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSwapTargetEvent(ev)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border planner-tap"
                            style={{
                              backgroundColor: 'var(--pp-surface-alt)',
                              borderColor: 'var(--pp-border)',
                              color: 'var(--pp-ink)',
                            }}
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            {sameDayCount > 1 ? `Ver otra opción (${sameDayCount - 1})` : 'Cambiar día'}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveEvent(ev.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold planner-tap"
                            style={{
                              backgroundColor: 'var(--pp-danger-soft)',
                              color: 'var(--pp-danger)',
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Sacar
                          </button>
                        </div>

                        <a
                          href={ev.urlOriginal}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold"
                          style={{ color: 'var(--pp-accent)' }}
                        >
                          Ir a tienda
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirm Week Primary CTA */}
      <div className="planner-card rounded-2xl p-4">
        {plan.confirmado ? (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 flex-shrink-0" style={{ color: 'var(--pp-emerald)' }} />
              <div>
                <div className="font-extrabold text-base">¡Semana confirmada!</div>
                <div className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                  Publicamos tu intención anónima en tu zona. Si tiendas empatan, te llegarán contraofertas.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onConfirmWeek}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border planner-tap"
              style={{ borderColor: 'var(--pp-border-strong)' }}
            >
              Actualizar confirmación
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={plannedItems.length === 0 || overBudget}
            onClick={onConfirmWeek}
            className="w-full py-4 px-5 rounded-xl font-extrabold text-base text-white flex items-center justify-center gap-2 planner-tap disabled:opacity-50"
            style={{ backgroundColor: 'var(--pp-emerald)' }}
          >
            <Sparkles className="w-5 h-5" />
            Confirmar mi semana ({formatCLP(plan.totalClp)})
          </button>
        )}
      </div>

      {/* Pool / Drag-out Zone ("Otras opciones disponibles") */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDropZoneTarget('pool');
        }}
        onDragLeave={() => setDropZoneTarget(null)}
        onDrop={handleDropToPool}
        className="space-y-3 rounded-2xl transition-all"
        style={{
          outline: dropZoneTarget === 'pool' ? '2px dashed var(--pp-accent)' : 'none',
          padding: dropZoneTarget === 'pool' ? '8px' : '0px',
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold">Otras opciones que calzan contigo</h3>
            <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
              {poolItems.length} torneos dentro de {player.radioKm} km y tus horarios libres
              {recommendation.outOfRadiusCount > 0
                ? ` (${recommendation.outOfRadiusCount} más fuera de tu radio)`
                : ''}
            </p>
          </div>
          {poolItems.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllPool((v) => !v)}
              className="text-xs font-bold"
              style={{ color: 'var(--pp-accent)' }}
            >
              {showAllPool ? 'Ver menos' : `Ver todas (${poolItems.length})`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(showAllPool ? poolItems : poolItems.slice(0, 4)).map((item: ScoredEvent) => {
            const game = getGameLabel(item.event.juego);
            return (
              <div
                key={item.event.id}
                draggable
                onDragStart={(e) => {
                  setDraggedEventId(item.event.id);
                  e.dataTransfer.setData('text/plain', item.event.id);
                }}
                className="planner-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5 cursor-grab"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold planner-mono">
                      {DAY_NAMES[item.event.dayOfWeek].short} {item.event.hora}
                    </span>
                    <span className="font-extrabold planner-mono" style={{ color: 'var(--pp-emerald)' }}>
                      {formatCLP(item.effectivePrice)}
                    </span>
                  </div>
                  <div className="font-bold text-sm mt-1 leading-tight">{item.event.titulo}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                    {game.emoji} {item.event.formato} · {item.store.nombre} ({item.distanceKm} km)
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAddEvent(item.event.id)}
                  className="w-full py-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 planner-tap"
                  style={{
                    backgroundColor: 'var(--pp-surface-alt)',
                    borderColor: 'var(--pp-border-strong)',
                    color: 'var(--pp-ink)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar a mi semana
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Swap Modal / Bottom Sheet */}
      {swapTargetEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: 'rgba(15, 17, 21, 0.65)' }}
          onClick={() => setSwapTargetEvent(null)}
        >
          <div
            className="planner-card w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-lg font-extrabold">Elegir otra opción</h3>
                <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                  Reemplaza: {swapTargetEvent.titulo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTargetEvent(null)}
                className="p-2 rounded-xl"
                style={{ backgroundColor: 'var(--pp-surface-alt)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {alternativesForSwap.length === 0 ? (
              <p className="text-sm py-4" style={{ color: 'var(--pp-muted)' }}>
                No hay otras alternativas compatibles disponibles en tu radio y presupuesto.
              </p>
            ) : (
              <div className="space-y-2.5">
                {alternativesForSwap.map((alt) => (
                  <button
                    key={alt.event.id}
                    type="button"
                    onClick={() => {
                      onSwapEvent(swapTargetEvent.id, alt.event.id);
                      setSwapTargetEvent(null);
                    }}
                    className="w-full text-left p-3.5 rounded-xl border planner-tap"
                    style={{
                      backgroundColor: 'var(--pp-surface-alt)',
                      borderColor: 'var(--pp-border)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="planner-mono">
                        {DAY_NAMES[alt.event.dayOfWeek].full} {alt.event.hora}
                      </span>
                      <span className="planner-mono" style={{ color: 'var(--pp-emerald)' }}>
                        {formatCLP(alt.effectivePrice)}
                      </span>
                    </div>
                    <div className="font-bold text-sm mt-1">{alt.event.titulo}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--pp-muted)' }}>
                      {alt.store.nombre} · {alt.distanceKm} km · {alt.event.formato}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
