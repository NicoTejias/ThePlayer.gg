import {
  ComunaSantiago,
  DayOfWeek,
  DemandBucket,
  GAME_CATALOG,
  PlannerAlert,
  PlannerCounteroffer,
  PlannerEvent,
  PlannerGameId,
  PlannerIntention,
  PlannerPlayer,
  PlannerStore,
  PlannerWeeklyPlan,
  SANTIAGO_COMUNAS,
  TimeBlock,
} from '../types/planner';
import { getIsoDateForDayOfWeek } from '../data/plannerSeed';

export const DAY_NAMES: Record<DayOfWeek, { short: string; full: string }> = {
  0: { short: 'Lun', full: 'Lunes' },
  1: { short: 'Mar', full: 'Martes' },
  2: { short: 'Mié', full: 'Miércoles' },
  3: { short: 'Jue', full: 'Jueves' },
  4: { short: 'Vie', full: 'Viernes' },
  5: { short: 'Sáb', full: 'Sábado' },
  6: { short: 'Dom', full: 'Domingo' },
};

export function formatCLP(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${formatted}`;
}

export function getComunaById(comunaId: string): ComunaSantiago {
  return (
    SANTIAGO_COMUNAS.find((c) => c.id === comunaId) ||
    SANTIAGO_COMUNAS[0]
  );
}

export function getGameLabel(gameId: PlannerGameId): { nombre: string; nombreCorto: string; emoji: string } {
  const found = GAME_CATALOG.find((g) => g.id === gameId);
  return found
    ? { nombre: found.nombre, nombreCorto: found.nombreCorto, emoji: found.emoji }
    : { nombre: 'Otro TCG', nombreCorto: 'Otro', emoji: '🃏' };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function eventsOverlapInTime(a: PlannerEvent, b: PlannerEvent): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  const aStart = parseTimeToMinutes(a.hora);
  const aEnd = aStart + (a.duracionMin || 150);
  const bStart = parseTimeToMinutes(b.hora);
  const bEnd = bStart + (b.duracionMin || 150);
  return aStart < bEnd && bStart < aEnd;
}

export function isEventBlockedBySchedule(
  event: Pick<PlannerEvent, 'dayOfWeek' | 'hora' | 'duracionMin'>,
  blockedDays: DayOfWeek[],
  blockedTimeSlots: TimeBlock[],
): boolean {
  if (blockedDays.includes(event.dayOfWeek)) {
    return true;
  }

  const evStart = parseTimeToMinutes(event.hora);
  const evEnd = evStart + (event.duracionMin || 150);

  for (const block of blockedTimeSlots) {
    if (!block.days.includes(event.dayOfWeek)) continue;
    const bStart = parseTimeToMinutes(block.startTime);
    const bEnd = parseTimeToMinutes(block.endTime);
    if (evStart < bEnd && bStart < evEnd) {
      return true;
    }
  }
  return false;
}

export function getEffectiveEventPrice(
  event: PlannerEvent,
  acceptedOffers: PlannerCounteroffer[],
): number {
  const match = acceptedOffers.find(
    (offer) => offer.estado === 'aceptada' && offer.eventoId === event.id,
  );
  return match ? match.precioFinalClp : event.precioClp;
}

export function calculatePlanTotal(
  eventoIds: string[],
  events: PlannerEvent[],
  offers: PlannerCounteroffer[],
): number {
  const acceptedOffers = offers.filter((o) => o.estado === 'aceptada');
  const eventMap = new Map(events.map((e) => [e.id, e]));
  return eventoIds.reduce((sum, id) => {
    const ev = eventMap.get(id);
    if (!ev) return sum;
    return sum + getEffectiveEventPrice(ev, acceptedOffers);
  }, 0);
}

export interface ScoredEvent {
  event: PlannerEvent;
  store: PlannerStore;
  distanceKm: number;
  score: number;
  effectivePrice: number;
}

export interface RecommendationResult {
  selectedEventIds: string[];
  totalClp: number;
  remainingClp: number;
  alternativesByDay: Record<number, ScoredEvent[]>;
  allEligibleEvents: ScoredEvent[];
  outOfRadiusCount: number;
}

export function generateWeeklyRecommendation(
  player: PlannerPlayer,
  events: PlannerEvent[],
  stores: PlannerStore[],
  offers: PlannerCounteroffer[] = [],
): RecommendationResult {
  const origin = getComunaById(player.comuna);
  const storeMap = new Map(stores.map((s) => [s.id, s]));
  const acceptedOffers = offers.filter((o) => o.estado === 'aceptada');

  let outOfRadiusCount = 0;
  const eligible: ScoredEvent[] = [];

  for (const ev of events) {
    if (ev.estado !== 'publicado') continue;
    const store = storeMap.get(ev.tiendaId);
    if (!store || !store.activa) continue;

    if (player.games.length > 0 && !player.games.includes(ev.juego)) {
      continue;
    }

    const wantedFormats = player.formats[ev.juego];
    const formatMatch =
      !wantedFormats || wantedFormats.length === 0 || wantedFormats.includes(ev.formato);

    if (isEventBlockedBySchedule(ev, player.blockedDays, player.blockedTimeSlots)) {
      continue;
    }

    const distanceKm = haversineKm(origin.lat, origin.lng, store.lat, store.lng);
    if (distanceKm > player.radioKm) {
      outOfRadiusCount += 1;
      continue;
    }

    const effectivePrice = getEffectiveEventPrice(ev, acceptedOffers);
    if (effectivePrice > player.presupuestoSemanal) {
      continue;
    }

    // Score: proximity (max 45 pts) + exact format match (30 pts) + price efficiency (max 25 pts) + manual confirmation (5 pts)
    const proximityScore = Math.max(0, 45 * (1 - distanceKm / Math.max(player.radioKm, 1)));
    const formatScore = formatMatch ? 30 : 5;
    const priceRatio = player.presupuestoSemanal > 0 ? effectivePrice / player.presupuestoSemanal : 1;
    const priceScore = Math.max(0, 25 * (1 - priceRatio));
    const verifiedBonus = ev.fuente === 'store_manual' ? 5 : 0;

    eligible.push({
      event: ev,
      store,
      distanceKm,
      score: Math.round((proximityScore + formatScore + priceScore + verifiedBonus) * 10) / 10,
      effectivePrice,
    });
  }

  // Sort primarily by exact format match, then total score descending, then cheaper price
  eligible.sort((a, b) => {
    const aFmt = (player.formats[a.event.juego] || []).includes(a.event.formato) ? 1 : 0;
    const bFmt = (player.formats[b.event.juego] || []).includes(b.event.formato) ? 1 : 0;
    if (aFmt !== bFmt) return bFmt - aFmt;
    if (b.score !== a.score) return b.score - a.score;
    return a.effectivePrice - b.effectivePrice;
  });

  const selected: ScoredEvent[] = [];
  const usedDays = new Set<DayOfWeek>();
  let runningTotal = 0;

  // First pass: at most 1 event per free day while respecting total weekly budget
  for (const candidate of eligible) {
    if (usedDays.has(candidate.event.dayOfWeek)) continue;
    if (runningTotal + candidate.effectivePrice > player.presupuestoSemanal) continue;
    if (selected.some((s) => eventsOverlapInTime(s.event, candidate.event))) continue;

    selected.push(candidate);
    usedDays.add(candidate.event.dayOfWeek);
    runningTotal += candidate.effectivePrice;

    // Ideal weekly cadence: up to 3-4 events to leave balanced budget unless budget allows more
    if (selected.length >= 4) break;
  }

  // Sort selected chronologically by day & hour
  selected.sort((a, b) => {
    if (a.event.dayOfWeek !== b.event.dayOfWeek) {
      return a.event.dayOfWeek - b.event.dayOfWeek;
    }
    return a.event.hora.localeCompare(b.event.hora);
  });

  const alternativesByDay: Record<number, ScoredEvent[]> = {};
  for (const item of eligible) {
    const d = item.event.dayOfWeek;
    if (!alternativesByDay[d]) alternativesByDay[d] = [];
    alternativesByDay[d].push(item);
  }

  return {
    selectedEventIds: selected.map((s) => s.event.id),
    totalClp: runningTotal,
    remainingClp: Math.max(0, player.presupuestoSemanal - runningTotal),
    alternativesByDay,
    allEligibleEvents: eligible,
    outOfRadiusCount,
  };
}

export function aggregateDemandForStore(
  store: PlannerStore,
  intentions: PlannerIntention[],
): DemandBucket[] {
  const buckets = new Map<
    string,
    {
      juego: PlannerGameId;
      formato: string;
      zona: PlannerStore['zona'];
      totalJugadores: number;
      sobreDiezMil: number;
      budgetSum: number;
      dayCounts: Map<DayOfWeek, number>;
      intencionIds: string[];
    }
  >();

  for (const intent of intentions) {
    if (intent.estado !== 'abierta') continue;
    // Show intentions matching store's zone (or nearby Santiago Centro / Oriente overlap) and games
    const sameZoneOrCentro =
      intent.zona === store.zona ||
      (store.zona === 'Zona Oriente' && intent.zona === 'Santiago Centro') ||
      (store.zona === 'Santiago Centro' && intent.zona === 'Zona Oriente');
    if (!sameZoneOrCentro) continue;
    if (!store.juegos.includes(intent.juego)) continue;

    const count = intent.cantidadSimulada ?? 1;
    const key = `${intent.juego}::${intent.formato}::${intent.zona}`;
    const existing = buckets.get(key) || {
      juego: intent.juego,
      formato: intent.formato,
      zona: intent.zona,
      totalJugadores: 0,
      sobreDiezMil: 0,
      budgetSum: 0,
      dayCounts: new Map<DayOfWeek, number>(),
      intencionIds: [],
    };

    existing.totalJugadores += count;
    if (intent.presupuesto >= 10000) {
      existing.sobreDiezMil += count;
    }
    existing.budgetSum += intent.presupuesto * count;
    for (const d of intent.diasPosibles) {
      existing.dayCounts.set(d, (existing.dayCounts.get(d) || 0) + count);
    }
    existing.intencionIds.push(intent.id);
    buckets.set(key, existing);
  }

  return Array.from(buckets.entries())
    .map(([key, val]) => {
      const diasTop = Array.from(val.dayCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([d]) => d)
        .sort((a, b) => a - b);

      return {
        key,
        juego: val.juego,
        formato: val.formato,
        zona: val.zona,
        totalJugadores: val.totalJugadores,
        sobreDiezMil: val.sobreDiezMil,
        presupuestoPromedio: Math.round(val.budgetSum / Math.max(val.totalJugadores, 1)),
        diasTop,
        intencionIds: val.intencionIds,
      };
    })
    .sort((a, b) => b.totalJugadores - a.totalJugadores);
}

export function canStoreSendCounteroffer(
  tiendaId: string,
  intencionId: string,
  existingOffers: PlannerCounteroffer[],
): boolean {
  return !existingOffers.some(
    (o) =>
      o.tiendaId === tiendaId &&
      o.intencionId === intencionId &&
      o.tipo === 'contraoferta' &&
      o.estado !== 'expirada',
  );
}

export function acceptCounterofferState(
  offerId: string,
  offers: PlannerCounteroffer[],
  plan: PlannerWeeklyPlan,
  events: PlannerEvent[],
): {
  offers: PlannerCounteroffer[];
  plan: PlannerWeeklyPlan;
  acceptedOffer: PlannerCounteroffer | null;
} {
  const target = offers.find((o) => o.id === offerId);
  if (!target) {
    return { offers, plan, acceptedOffer: null };
  }

  const updatedOffers: PlannerCounteroffer[] = offers.map((offer) => {
    if (offer.id === offerId) {
      return { ...offer, estado: 'aceptada' };
    }
    // Reject competing offers for the same intention ("esta vez no")
    if (
      target.tipo === 'contraoferta' &&
      offer.intencionId === target.intencionId &&
      offer.estado === 'pendiente'
    ) {
      return { ...offer, estado: 'rechazada' };
    }
    return offer;
  });

  let nextEventIds = [...plan.eventoIds];
  if (target.eventoId) {
    // Replace any competing event on the same day if it belonged to a rejected offer, or add it if not present
    const targetEv = events.find((e) => e.id === target.eventoId);
    if (targetEv) {
      const siblingRejectedEventIds = new Set(
        updatedOffers
          .filter((o) => o.intencionId === target.intencionId && o.estado === 'rechazada' && o.eventoId)
          .map((o) => o.eventoId as string),
      );
      nextEventIds = nextEventIds.filter((id) => !siblingRejectedEventIds.has(id));
      if (!nextEventIds.includes(target.eventoId)) {
        nextEventIds.push(target.eventoId);
      }
    }
  }

  const nextTotal = calculatePlanTotal(nextEventIds, events, updatedOffers);
  const nextPlan: PlannerWeeklyPlan = {
    ...plan,
    eventoIds: nextEventIds,
    totalClp: nextTotal,
    acceptedOfferIds: Array.from(new Set([...plan.acceptedOfferIds, offerId])),
  };

  return {
    offers: updatedOffers,
    plan: nextPlan,
    acceptedOffer: { ...target, estado: 'aceptada' },
  };
}

export function applyBotIngestionPass(
  existingEvents: PlannerEvent[],
  stores: PlannerStore[],
  player: PlannerPlayer,
  plan: PlannerWeeklyPlan,
): {
  events: PlannerEvent[];
  newAlerts: PlannerAlert[];
  summary: string;
} {
  const nowIso = new Date().toISOString();
  const nextEvents = existingEvents.map((ev) => ({ ...ev }));
  const newAlerts: PlannerAlert[] = [];

  // 1. Respect manual store priority: only update bot-sourced events, never overwrite store_manual
  const targetBotEvent = nextEvents.find(
    (ev) => ev.fuente !== 'store_manual' && ev.estado === 'publicado',
  );

  if (targetBotEvent && targetBotEvent.hora !== '20:00') {
    const oldHora = targetBotEvent.hora;
    targetBotEvent.hora = '20:00';
    targetBotEvent.verificadoEn = nowIso;
    targetBotEvent.cambioReciente = `Bot detectó cambio de horario (${oldHora} → 20:00) en fuente pública`;

    const store = stores.find((s) => s.id === targetBotEvent.tiendaId);
    if (plan.eventoIds.includes(targetBotEvent.id) || player.games.includes(targetBotEvent.juego)) {
      newAlerts.push({
        id: `al-bot-chg-${Date.now()}`,
        jugadorId: player.id,
        tipo: 'cambio_horario',
        eventoId: targetBotEvent.id,
        titulo: `Cambio de horario: ${targetBotEvent.titulo}`,
        mensaje: `${store?.nombre || 'La tienda'} movió el inicio de ${oldHora} a 20:00 según su calendario público.`,
        enviadaEn: nowIso,
        leida: false,
        canal: player.notificationChannel,
      });
    }
  }

  // 2. Add a freshly scraped event matching Santiago stores if not already added
  const botCreatedId = 'ev-bot-sábado-commander';
  const alreadyExists = nextEvents.some((e) => e.id === botCreatedId);
  if (!alreadyExists) {
    const comarca = stores.find((s) => s.id === 'store-la-comarca') || stores[0];
    const newEv: PlannerEvent = {
      id: botCreatedId,
      tiendaId: comarca.id,
      titulo: 'Commander Pod Especial (Detectado en IG)',
      juego: 'mtg',
      formato: 'Commander',
      dayOfWeek: 5,
      fechaIso: getIsoDateForDayOfWeek(5),
      hora: '17:00',
      duracionMin: 180,
      precioClp: 4500,
      cupos: 24,
      cuposOcupados: 6,
      direccion: comarca.direccion,
      fuente: 'instagram_bot',
      urlOriginal: `${comarca.instagram}/p/nuevo-commander-sab`,
      verificadoEn: nowIso,
      confianza: 0.93,
      estado: 'publicado',
      cambioReciente: 'Recién importado desde Instagram de la tienda',
    };
    nextEvents.push(newEv);

    if (player.games.includes('mtg')) {
      newAlerts.push({
        id: `al-bot-new-${Date.now() + 1}`,
        jugadorId: player.id,
        tipo: 'nuevo_evento',
        eventoId: newEv.id,
        titulo: `Nuevo evento calza contigo: ${newEv.titulo}`,
        mensaje: `${comarca.nombre} publicó Commander este sábado a las 17:00 por ${formatCLP(newEv.precioClp)}.`,
        enviadaEn: nowIso,
        leida: false,
        canal: player.notificationChannel,
      });
    }
  }

  return {
    events: nextEvents,
    newAlerts,
    summary: `Bot revisó ${stores.filter((s) => s.activa).length} fuentes públicas · ${newAlerts.length} alertas generadas · Prioridad manual respetada`,
  };
}

export function formatTimeRemaining(expiraEnIso: string): string {
  const diffMs = new Date(expiraEnIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Expirada';
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 1) return `Vence en ${hours}h ${mins}m`;
  return `Vence en ${mins}m`;
}
