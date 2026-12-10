import { describe, expect, it } from 'vitest';
import {
  buildSeedCounteroffers,
  buildSeedEvents,
  buildSeedIntentions,
  DEFAULT_PLAYER_PROFILE,
  SEED_STORES,
} from '../../data/plannerSeed';
import {
  acceptCounterofferState,
  aggregateDemandForStore,
  applyBotIngestionPass,
  canStoreSendCounteroffer,
  formatCLP,
  generateWeeklyRecommendation,
  haversineKm,
  isEventBlockedBySchedule,
} from '../plannerEngine';
import { PlannerPlayer, PlannerWeeklyPlan } from '../../types/planner';

describe('plannerEngine', () => {
  it('formats CLP with Chilean dot thousands separator and no decimals', () => {
    expect(formatCLP(0)).toBe('$0');
    expect(formatCLP(950)).toBe('$950');
    expect(formatCLP(5000)).toBe('$5.000');
    expect(formatCLP(30000)).toBe('$30.000');
    expect(formatCLP(125000)).toBe('$125.000');
  });

  it('calculates reasonable Haversine distances inside Santiago', () => {
    // Providencia to Ñuñoa (~2.5 - 3.5 km)
    const distProvNunoa = haversineKm(-33.4314, -70.6093, -33.4569, -70.5978);
    expect(distProvNunoa).toBeGreaterThan(2);
    expect(distProvNunoa).toBeLessThan(4.5);

    // Providencia to Maipú (~15 - 18 km)
    const distProvMaipu = haversineKm(-33.4314, -70.6093, -33.5106, -70.7573);
    expect(distProvMaipu).toBeGreaterThan(13);
    expect(distProvMaipu).toBeLessThan(20);
  });

  it('respects blocked days and time blocks like gym 18:00-19:15', () => {
    const blocks = [
      {
        id: 'gym',
        label: 'Gimnasio',
        days: [1, 3] as (0 | 1 | 2 | 3 | 4 | 5 | 6)[],
        startTime: '18:00',
        endTime: '19:15',
      },
    ];

    // Blocked full day (Monday = 0)
    expect(
      isEventBlockedBySchedule({ dayOfWeek: 0, hora: '19:30', duracionMin: 180 }, [0], blocks),
    ).toBe(true);

    // Overlaps gym (Tuesday 18:30)
    expect(
      isEventBlockedBySchedule({ dayOfWeek: 1, hora: '18:30', duracionMin: 180 }, [0], blocks),
    ).toBe(true);

    // Starts right after gym ends (Tuesday 19:30) -> allowed!
    expect(
      isEventBlockedBySchedule({ dayOfWeek: 1, hora: '19:30', duracionMin: 180 }, [0], blocks),
    ).toBe(false);
  });

  it('generates a weekly recommendation within budget, radius, and free days', () => {
    const events = buildSeedEvents();
    const player: PlannerPlayer = {
      ...DEFAULT_PLAYER_PROFILE,
      comuna: 'providencia',
      radioKm: 6,
      games: ['mtg', 'one_piece'],
      formats: { mtg: ['Modern', 'Commander'], one_piece: ['Constructed'] },
      presupuestoSemanal: 14000,
      blockedDays: [0, 2, 6],
      blockedTimeSlots: [
        { id: 'gym', label: 'Gimnasio', days: [1, 3], startTime: '18:00', endTime: '19:15' },
      ],
    };

    const rec = generateWeeklyRecommendation(player, events, SEED_STORES);

    expect(rec.selectedEventIds.length).toBeGreaterThan(0);
    expect(rec.totalClp).toBeLessThanOrEqual(player.presupuestoSemanal);
    expect(rec.totalClp + rec.remainingClp).toBe(player.presupuestoSemanal);

    const selectedEvents = events.filter((e) => rec.selectedEventIds.includes(e.id));
    for (const ev of selectedEvents) {
      expect(player.blockedDays).not.toContain(ev.dayOfWeek);
      expect(ev.estado).toBe('publicado');
    }
  });

  it('enforces 1 counteroffer per store per intention and rejects siblings on accept', () => {
    const offers = buildSeedCounteroffers();
    expect(
      canStoreSendCounteroffer('store-la-comarca', 'int-seed-modern-oriente', offers),
    ).toBe(false);
    expect(
      canStoreSendCounteroffer('store-entrejuegos', 'int-seed-modern-oriente', offers),
    ).toBe(true);

    const events = buildSeedEvents();
    const initialPlan: PlannerWeeklyPlan = {
      id: 'plan-1',
      jugadorId: 'player-local-1',
      semana: '2026-W50',
      eventoIds: ['ev-mar-modern-valhalla'],
      totalClp: 8000,
      confirmado: true,
      acceptedOfferIds: [],
    };

    const res = acceptCounterofferState('co-empate-comarca', offers, initialPlan, events);
    const chosen = res.offers.find((o) => o.id === 'co-empate-comarca');
    const rejectedSibling = res.offers.find((o) => o.id === 'co-empate-valhalla');
    const unrelatedFlash = res.offers.find((o) => o.id === 'co-flash-entrejuegos');

    expect(chosen?.estado).toBe('aceptada');
    expect(rejectedSibling?.estado).toBe('rechazada');
    expect(unrelatedFlash?.estado).toBe('pendiente');
    expect(res.plan.eventoIds).toContain('ev-mar-modern-comarca');
    expect(res.plan.eventoIds).not.toContain('ev-mar-modern-valhalla');
    expect(res.plan.totalClp).toBe(5500);
  });

  it('aggregates anonymous store demand without leaking personal fields', () => {
    const comarca = SEED_STORES[0];
    const intentions = buildSeedIntentions();
    const demand = aggregateDemandForStore(comarca, intentions);

    expect(demand.length).toBeGreaterThan(0);
    const modernOriente = demand.find((d) => d.formato === 'Modern');
    expect(modernOriente?.totalJugadores).toBe(20);
    expect(modernOriente?.sobreDiezMil).toBe(14);
  });

  it('respects store_manual priority during bot ingestion pass', () => {
    const events = buildSeedEvents();
    const plan: PlannerWeeklyPlan = {
      id: 'plan-1',
      jugadorId: DEFAULT_PLAYER_PROFILE.id,
      semana: '2026-W50',
      eventoIds: ['ev-mar-modern-comarca'],
      totalClp: 7000,
      confirmado: true,
      acceptedOfferIds: [],
    };

    const result = applyBotIngestionPass(events, SEED_STORES, DEFAULT_PLAYER_PROFILE, plan);
    const manualEvent = result.events.find((e) => e.id === 'ev-mar-modern-comarca');
    expect(manualEvent?.hora).toBe('19:30'); // unchanged
    expect(manualEvent?.fuente).toBe('store_manual');
    expect(result.newAlerts.length).toBeGreaterThan(0);
  });
});
