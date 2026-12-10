import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  buildSeedAlerts,
  buildSeedCounteroffers,
  buildSeedEvents,
  buildSeedIntentions,
  DEFAULT_PLAYER_PROFILE,
  getCurrentWeekCode,
  hoursFromNowIso,
  SEED_STORES,
} from '../data/plannerSeed';
import {
  DayOfWeek,
  NotificationChannel,
  PlannerAlert,
  PlannerConsents,
  PlannerCounteroffer,
  PlannerEvent,
  PlannerGameId,
  PlannerIntention,
  PlannerPlayer,
  PlannerStore,
  PlannerWeeklyPlan,
} from '../types/planner';
import {
  acceptCounterofferState,
  aggregateDemandForStore,
  applyBotIngestionPass,
  calculatePlanTotal,
  canStoreSendCounteroffer,
  formatCLP,
  generateWeeklyRecommendation,
  getComunaById,
} from '../utils/plannerEngine';

const STORAGE_KEY = 'theplayer_planner_v1';

export type PlannerPersona = 'player' | 'store' | 'admin';
export type PlayerTab = 'semana' | 'ofertas' | 'alertas' | 'perfil';

interface PersistedPlannerState {
  player: PlannerPlayer;
  stores: PlannerStore[];
  events: PlannerEvent[];
  intentions: PlannerIntention[];
  plan: PlannerWeeklyPlan;
  offers: PlannerCounteroffer[];
  alerts: PlannerAlert[];
  darkMode: boolean;
  lastBotRunAt: string | null;
}

function createInitialState(): PersistedPlannerState {
  const events = buildSeedEvents();
  const stores = SEED_STORES;
  const offers = buildSeedCounteroffers();
  const rec = generateWeeklyRecommendation(DEFAULT_PLAYER_PROFILE, events, stores, offers);

  return {
    player: DEFAULT_PLAYER_PROFILE,
    stores,
    events,
    intentions: buildSeedIntentions(),
    plan: {
      id: 'plan-local-1',
      jugadorId: DEFAULT_PLAYER_PROFILE.id,
      semana: getCurrentWeekCode(),
      eventoIds: rec.selectedEventIds,
      totalClp: rec.totalClp,
      confirmado: false,
      acceptedOfferIds: [],
    },
    offers,
    alerts: buildSeedAlerts(),
    darkMode: false,
    lastBotRunAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
  };
}

function loadState(): PersistedPlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedPlannerState>;
    const fallback = createInitialState();
    return {
      player: parsed.player ?? fallback.player,
      stores: parsed.stores?.length ? parsed.stores : fallback.stores,
      events: parsed.events?.length ? parsed.events : fallback.events,
      intentions: parsed.intentions?.length ? parsed.intentions : fallback.intentions,
      plan: parsed.plan ?? fallback.plan,
      offers: parsed.offers ?? fallback.offers,
      alerts: parsed.alerts ?? fallback.alerts,
      darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : fallback.darkMode,
      lastBotRunAt: parsed.lastBotRunAt ?? fallback.lastBotRunAt,
    };
  } catch {
    return createInitialState();
  }
}

export function usePlannerState() {
  const [state, setState] = useState<PersistedPlannerState>(() => loadState());
  const [persona, setPersona] = useState<PlannerPersona>('player');
  const [playerTab, setPlayerTab] = useState<PlayerTab>('semana');
  const [activeStoreId, setActiveStoreId] = useState<string>(SEED_STORES[0].id);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const recommendation = useMemo(
    () => generateWeeklyRecommendation(state.player, state.events, state.stores, state.offers),
    [state.player, state.events, state.stores, state.offers],
  );

  const activeStore = useMemo(
    () => state.stores.find((s) => s.id === activeStoreId) || state.stores[0],
    [state.stores, activeStoreId],
  );

  const storeDemand = useMemo(
    () => aggregateDemandForStore(activeStore, state.intentions),
    [activeStore, state.intentions],
  );

  const unreadAlertsCount = useMemo(
    () => state.alerts.filter((a) => !a.leida).length,
    [state.alerts],
  );

  const pendingOffersCount = useMemo(
    () =>
      state.offers.filter(
        (o) => o.estado === 'pendiente' && new Date(o.expiraEn).getTime() > Date.now(),
      ).length,
    [state.offers],
  );

  const toggleDarkMode = useCallback(() => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setPlayerTab('semana');
    toast.success('Demo reiniciada a estado inicial');
  }, []);

  const completeOnboarding = useCallback((updatedProfile: PlannerPlayer) => {
    setState((prev) => {
      const profile: PlannerPlayer = { ...updatedProfile, onboardingCompleted: true };
      const rec = generateWeeklyRecommendation(profile, prev.events, prev.stores, prev.offers);
      return {
        ...prev,
        player: profile,
        plan: {
          ...prev.plan,
          semana: getCurrentWeekCode(),
          eventoIds: rec.selectedEventIds,
          totalClp: rec.totalClp,
          confirmado: false,
        },
      };
    });
    setPlayerTab('semana');
    toast.success('¡Listo! Armamos tu semana según tu presupuesto y horarios.');
  }, []);

  const regeneratePlan = useCallback(() => {
    setState((prev) => {
      const rec = generateWeeklyRecommendation(prev.player, prev.events, prev.stores, prev.offers);
      return {
        ...prev,
        plan: {
          ...prev.plan,
          eventoIds: rec.selectedEventIds,
          totalClp: rec.totalClp,
          confirmado: false,
        },
      };
    });
    toast.success('Plan recalculado con tus preferencias actuales');
  }, []);

  const addEventToPlan = useCallback((eventId: string) => {
    setState((prev) => {
      if (prev.plan.eventoIds.includes(eventId)) return prev;
      const nextIds = [...prev.plan.eventoIds, eventId];
      const nextTotal = calculatePlanTotal(nextIds, prev.events, prev.offers);
      return {
        ...prev,
        plan: {
          ...prev.plan,
          eventoIds: nextIds,
          totalClp: nextTotal,
          confirmado: false,
        },
      };
    });
  }, []);

  const removeEventFromPlan = useCallback((eventId: string) => {
    setState((prev) => {
      const nextIds = prev.plan.eventoIds.filter((id) => id !== eventId);
      const nextTotal = calculatePlanTotal(nextIds, prev.events, prev.offers);
      return {
        ...prev,
        plan: {
          ...prev.plan,
          eventoIds: nextIds,
          totalClp: nextTotal,
          confirmado: false,
        },
      };
    });
  }, []);

  const swapEventInPlan = useCallback((oldEventId: string, newEventId: string) => {
    setState((prev) => {
      const filtered = prev.plan.eventoIds.filter((id) => id !== oldEventId && id !== newEventId);
      const nextIds = [...filtered, newEventId];
      const nextTotal = calculatePlanTotal(nextIds, prev.events, prev.offers);
      return {
        ...prev,
        plan: {
          ...prev.plan,
          eventoIds: nextIds,
          totalClp: nextTotal,
          confirmado: false,
        },
      };
    });
    toast.success('Evento actualizado en tu semana');
  }, []);

  const confirmWeeklyPlan = useCallback(() => {
    setState((prev) => {
      const comunaObj = getComunaById(prev.player.comuna);
      const freeDays = ([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).filter(
        (d) => !prev.player.blockedDays.includes(d),
      );
      const primaryGame = prev.player.games[0] || 'mtg';
      const primaryFormat = (prev.player.formats[primaryGame] || [])[0] || 'Modern';
      const playerIntentionId = `int-player-${prev.player.id}`;

      const newIntention: PlannerIntention = {
        id: playerIntentionId,
        jugadorId: prev.player.id,
        juego: primaryGame,
        formato: primaryFormat,
        semana: prev.plan.semana,
        diasPosibles: freeDays.length ? freeDays : [1, 3, 5],
        presupuesto: prev.player.presupuestoSemanal,
        comuna: prev.player.comuna,
        zona: comunaObj.zona,
        estado: 'abierta',
        esDemoAgregada: false,
        cantidadSimulada: 1,
      };

      const filteredIntentions = prev.intentions.filter((i) => i.id !== playerIntentionId);
      return {
        ...prev,
        intentions: [...filteredIntentions, newIntention],
        plan: {
          ...prev.plan,
          confirmado: true,
          confirmadoEn: new Date().toISOString(),
        },
      };
    });
    toast.success('¡Semana confirmada! Tu intención anónima ya está visible para tiendas de tu zona.');
  }, []);

  const acceptOffer = useCallback((offerId: string) => {
    setState((prev) => {
      const result = acceptCounterofferState(offerId, prev.offers, prev.plan, prev.events);
      if (!result.acceptedOffer) return prev;
      return {
        ...prev,
        offers: result.offers,
        plan: result.plan,
      };
    });
    toast.success('¡Contraoferta aceptada! Las demás tiendas recibieron "esta vez no" sin ver tus datos.');
  }, []);

  const dismissOffer = useCallback((offerId: string) => {
    setState((prev) => ({
      ...prev,
      offers: prev.offers.map((o) => (o.id === offerId ? { ...o, estado: 'rechazada' } : o)),
    }));
    toast('Oferta descartada');
  }, []);

  const markAlertRead = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, leida: true } : a)),
    }));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, leida: true })),
    }));
  }, []);

  const updateNotificationPrefs = useCallback(
    (channel: NotificationChannel, target: string, consents: PlannerConsents) => {
      setState((prev) => ({
        ...prev,
        player: {
          ...prev.player,
          notificationChannel: channel,
          notificationTarget: target,
          consents,
        },
      }));
      toast.success('Preferencias de alertas guardadas');
    },
    [],
  );

  // STORE ACTIONS
  const storeConfirmEvent = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              fuente: 'store_manual',
              confianza: 1,
              estado: 'publicado',
              verificadoEn: new Date().toISOString(),
            }
          : ev,
      ),
    }));
    toast.success('Evento confirmado por la tienda (prioridad manual activa)');
  }, []);

  const storeUpsertEvent = useCallback(
    (payload: {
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
    }) => {
      setState((prev) => {
        const nowIso = new Date().toISOString();
        const existing = payload.id ? prev.events.find((e) => e.id === payload.id) : null;
        const nextAlerts = [...prev.alerts];
        let nextEvents: PlannerEvent[];

        if (existing) {
          const scheduleChanged = existing.hora !== payload.hora || existing.dayOfWeek !== payload.dayOfWeek;
          const priceChanged = existing.precioClp !== payload.precioClp;

          nextEvents = prev.events.map((ev) =>
            ev.id === existing.id
              ? {
                  ...ev,
                  ...payload,
                  fuente: 'store_manual',
                  confianza: 1,
                  estado: 'publicado',
                  verificadoEn: nowIso,
                  cambioReciente: scheduleChanged
                    ? `Tienda actualizó horario (${existing.hora} → ${payload.hora})`
                    : priceChanged
                    ? `Precio actualizado a ${formatCLP(payload.precioClp)}`
                    : ev.cambioReciente,
                }
              : ev,
          );

          if (scheduleChanged || priceChanged) {
            nextAlerts.unshift({
              id: `al-store-${Date.now()}`,
              jugadorId: prev.player.id,
              tipo: 'cambio_horario',
              eventoId: existing.id,
              titulo: `Actualización en ${payload.titulo}`,
              mensaje: scheduleChanged
                ? `Cambio de horario: ahora parte a las ${payload.hora}.`
                : `Nuevo precio confirmado: ${formatCLP(payload.precioClp)}.`,
              enviadaEn: nowIso,
              leida: false,
              canal: prev.player.notificationChannel,
            });
          }
        } else {
          const newEvent: PlannerEvent = {
            id: `ev-manual-${Date.now()}`,
            tiendaId: payload.tiendaId,
            titulo: payload.titulo,
            juego: payload.juego,
            formato: payload.formato,
            dayOfWeek: payload.dayOfWeek,
            fechaIso: payload.fechaIso,
            hora: payload.hora,
            duracionMin: 180,
            precioClp: payload.precioClp,
            cupos: payload.cupos,
            cuposOcupados: 0,
            direccion: payload.direccion,
            fuente: 'store_manual',
            urlOriginal: 'https://theplayer.gg/planner',
            verificadoEn: nowIso,
            confianza: 1,
            estado: 'publicado',
          };
          nextEvents = [newEvent, ...prev.events];

          if (prev.player.games.includes(newEvent.juego)) {
            nextAlerts.unshift({
              id: `al-new-${Date.now()}`,
              jugadorId: prev.player.id,
              tipo: 'nuevo_evento',
              eventoId: newEvent.id,
              titulo: `Nuevo evento calza contigo: ${newEvent.titulo}`,
              mensaje: `Publicado por tienda a las ${newEvent.hora} por ${formatCLP(newEvent.precioClp)}.`,
              enviadaEn: nowIso,
              leida: false,
              canal: prev.player.notificationChannel,
            });
          }
        }

        return {
          ...prev,
          events: nextEvents,
          alerts: nextAlerts,
          plan: {
            ...prev.plan,
            totalClp: calculatePlanTotal(prev.plan.eventoIds, nextEvents, prev.offers),
          },
        };
      });
      toast.success(payload.id ? 'Evento actualizado y alertas enviadas' : 'Evento publicado en el calendario');
    },
    [],
  );

  const storeSendCounteroffer = useCallback(
    (payload: {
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
    }): boolean => {
      let sent = false;
      setState((prev) => {
        if (
          payload.tipo === 'contraoferta' &&
          !canStoreSendCounteroffer(payload.tiendaId, payload.intencionId, prev.offers)
        ) {
          return prev;
        }
        sent = true;
        const newOffer: PlannerCounteroffer = {
          id: `co-${Date.now()}`,
          tiendaId: payload.tiendaId,
          intencionId: payload.intencionId,
          eventoId: payload.eventoId,
          tipo: payload.tipo,
          juego: payload.juego,
          formato: payload.formato,
          precioOriginalClp: payload.precioOriginalClp,
          precioFinalClp: payload.precioFinalClp,
          beneficio: payload.beneficio,
          texto: payload.texto,
          hora: payload.hora,
          dayOfWeek: payload.dayOfWeek,
          expiraEn: hoursFromNowIso(payload.hoursValid),
          estado: 'pendiente',
          vistas: 1,
        };
        const store = prev.stores.find((s) => s.id === payload.tiendaId);
        const nextAlerts = [...prev.alerts];
        if (payload.tipo === 'relampago') {
          nextAlerts.unshift({
            id: `al-flash-${Date.now()}`,
            jugadorId: prev.player.id,
            tipo: 'oferta_especial',
            eventoId: payload.eventoId,
            titulo: `Oferta relámpago de ${store?.nombre || 'tienda'}: ${formatCLP(payload.precioFinalClp)}`,
            mensaje: `${payload.beneficio} · ${payload.texto}`,
            enviadaEn: new Date().toISOString(),
            leida: false,
            canal: prev.player.notificationChannel,
          });
        }
        return {
          ...prev,
          offers: [newOffer, ...prev.offers],
          alerts: nextAlerts,
        };
      });

      if (!sent) {
        toast.error('Tu tienda ya envió su única contraoferta para esta intención (regla anti-subasta).');
      } else {
        toast.success(
          payload.tipo === 'relampago'
            ? 'Oferta relámpago enviada a jugadores de tu zona'
            : 'Contraoferta enviada con expiración visible',
        );
      }
      return sent;
    },
    [],
  );

  // ADMIN ACTIONS
  const adminApproveEvent = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              estado: 'publicado',
              confianza: 0.98,
              verificadoEn: new Date().toISOString(),
            }
          : ev,
      ),
    }));
    toast.success('Evento aprobado y publicado');
  }, []);

  const adminRejectEvent = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === eventId ? { ...ev, estado: 'cancelado' } : ev)),
    }));
    toast('Evento descartado de la cola');
  }, []);

  const adminRunIngestionBot = useCallback(() => {
    let summaryText = '';
    setState((prev) => {
      const result = applyBotIngestionPass(prev.events, prev.stores, prev.player, prev.plan);
      summaryText = result.summary;
      return {
        ...prev,
        events: result.events,
        alerts: [...result.newAlerts, ...prev.alerts],
        lastBotRunAt: new Date().toISOString(),
      };
    });
    toast.success(summaryText || 'Bot de ingesta ejecutado');
  }, []);

  const adminModerateOffer = useCallback((offerId: string, action: 'expirada' | 'pendiente') => {
    setState((prev) => ({
      ...prev,
      offers: prev.offers.map((o) => (o.id === offerId ? { ...o, estado: action } : o)),
    }));
    toast(action === 'expirada' ? 'Contraoferta bajada por moderación' : 'Contraoferta reactivada');
  }, []);

  return {
    state,
    persona,
    setPersona,
    playerTab,
    setPlayerTab,
    activeStoreId,
    setActiveStoreId,
    activeStore,
    storeDemand,
    recommendation,
    unreadAlertsCount,
    pendingOffersCount,
    toggleDarkMode,
    resetDemo,
    completeOnboarding,
    regeneratePlan,
    addEventToPlan,
    removeEventFromPlan,
    swapEventInPlan,
    confirmWeeklyPlan,
    acceptOffer,
    dismissOffer,
    markAlertRead,
    markAllAlertsRead,
    updateNotificationPrefs,
    storeConfirmEvent,
    storeUpsertEvent,
    storeSendCounteroffer,
    adminApproveEvent,
    adminRejectEvent,
    adminRunIngestionBot,
    adminModerateOffer,
  };
}
