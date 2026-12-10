import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  Flame,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  User,
} from 'lucide-react';
import '../components/planner/planner.css';
import { usePlannerState } from '../hooks/usePlannerState';
import { OnboardingFlow } from '../components/planner/OnboardingFlow';
import { WeeklyPlanView } from '../components/planner/WeeklyPlanView';
import { OffersView } from '../components/planner/OffersView';
import { AlertsView } from '../components/planner/AlertsView';
import { StorePanelView } from '../components/planner/StorePanelView';
import { AdminPanelView } from '../components/planner/AdminPanelView';
import { DAY_NAMES, formatCLP, getComunaById, getGameLabel } from '../utils/plannerEngine';

const PlayerPlannerPage: React.FC = () => {
  const {
    state,
    persona,
    setPersona,
    playerTab,
    setPlayerTab,
    activeStore,
    setActiveStoreId,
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
  } = usePlannerState();

  const [editingOnboarding, setEditingOnboarding] = useState(false);

  const showOnboarding =
    persona === 'player' && (!state.player.onboardingCompleted || editingOnboarding);

  useEffect(() => {
    let sectionTitle = 'Player Planner';
    if (persona === 'store') {
      sectionTitle = 'Panel Tienda - Player Planner';
    } else if (persona === 'admin') {
      sectionTitle = 'Panel Admin - Player Planner';
    } else if (showOnboarding) {
      sectionTitle = 'Configurar Semana - Player Planner';
    } else if (playerTab === 'semana') {
      sectionTitle = 'Mi Semana - Player Planner';
    } else if (playerTab === 'ofertas') {
      sectionTitle = 'Ofertas - Player Planner';
    } else if (playerTab === 'alertas') {
      sectionTitle = 'Alertas - Player Planner';
    } else if (playerTab === 'perfil') {
      sectionTitle = 'Mi Perfil - Player Planner';
    }
    document.title = `${sectionTitle} | ThePlayer.cl`;
  }, [persona, playerTab, showOnboarding]);

  const comunaInfo = getComunaById(state.player.comuna);

  return (
    <div className={`planner-shell ${state.darkMode ? 'planner-dark' : ''}`}>
      {/* Sticky Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: state.darkMode
            ? 'rgba(15, 17, 21, 0.9)'
            : 'rgba(247, 245, 240, 0.92)',
          borderColor: 'var(--pp-border)',
        }}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/home"
              className="p-2 rounded-xl border planner-tap flex items-center gap-1 text-xs font-bold"
              style={{
                backgroundColor: 'var(--pp-surface)',
                borderColor: 'var(--pp-border)',
                color: 'var(--pp-muted)',
              }}
              title="Volver a ThePlayer.gg"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">ThePlayer.gg</span>
            </Link>
            <div className="min-w-0">
              <div className="planner-display font-extrabold text-base sm:text-lg leading-none truncate">
                Player Planner
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--pp-accent)' }}>
                Santiago · TCG
              </div>
            </div>
          </div>

          {/* Persona Switcher + Theme */}
          <div className="flex items-center gap-1.5">
            <div
              className="flex items-center p-0.5 rounded-xl border text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--pp-surface-alt)',
                borderColor: 'var(--pp-border)',
              }}
            >
              {(
                [
                  { id: 'player', label: 'Jugador' },
                  { id: 'store', label: 'Tienda' },
                  { id: 'admin', label: 'Admin' },
                ] as const
              ).map((p) => {
                const active = persona === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPersona(p.id);
                      setEditingOnboarding(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg transition-all planner-tap"
                    style={{
                      backgroundColor: active ? 'var(--pp-ink)' : 'transparent',
                      color: active ? 'var(--pp-surface)' : 'var(--pp-muted)',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Cambiar modo claro/oscuro"
              className="p-2 rounded-xl border planner-tap"
              style={{
                backgroundColor: 'var(--pp-surface)',
                borderColor: 'var(--pp-border)',
                color: 'var(--pp-ink)',
              }}
            >
              {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={resetDemo}
              aria-label="Reiniciar demo"
              title="Reiniciar datos demo"
              className="p-2 rounded-xl border planner-tap hidden sm:inline-flex"
              style={{
                backgroundColor: 'var(--pp-surface)',
                borderColor: 'var(--pp-border)',
                color: 'var(--pp-muted)',
              }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {persona === 'player' && showOnboarding && (
          <OnboardingFlow
            initialProfile={state.player}
            onComplete={(profile) => {
              completeOnboarding(profile);
              setEditingOnboarding(false);
            }}
            onCancel={
              state.player.onboardingCompleted
                ? () => setEditingOnboarding(false)
                : undefined
            }
          />
        )}

        {persona === 'player' && !showOnboarding && playerTab === 'semana' && (
          <WeeklyPlanView
            player={state.player}
            plan={state.plan}
            events={state.events}
            stores={state.stores}
            offers={state.offers}
            recommendation={recommendation}
            onAddEvent={addEventToPlan}
            onRemoveEvent={removeEventFromPlan}
            onSwapEvent={swapEventInPlan}
            onConfirmWeek={confirmWeeklyPlan}
            onRegenerate={regeneratePlan}
            onEditOnboarding={() => setEditingOnboarding(true)}
            onGoToOffers={() => setPlayerTab('ofertas')}
            pendingOffersCount={pendingOffersCount}
          />
        )}

        {persona === 'player' && !showOnboarding && playerTab === 'ofertas' && (
          <OffersView
            player={state.player}
            offers={state.offers}
            stores={state.stores}
            onAcceptOffer={acceptOffer}
            onDismissOffer={dismissOffer}
          />
        )}

        {persona === 'player' && !showOnboarding && playerTab === 'alertas' && (
          <AlertsView
            player={state.player}
            alerts={state.alerts}
            onMarkRead={markAlertRead}
            onMarkAllRead={markAllAlertsRead}
            onSavePrefs={updateNotificationPrefs}
            onOpenEventInPlan={(eventId) => {
              if (eventId && !state.plan.eventoIds.includes(eventId)) {
                addEventToPlan(eventId);
              }
              setPlayerTab('semana');
            }}
          />
        )}

        {persona === 'player' && !showOnboarding && playerTab === 'perfil' && (
          <div className="max-w-xl mx-auto px-4 pt-4 pb-28 space-y-4 planner-animate-in">
            <h1 className="text-2xl font-extrabold">Tu declaración semanal</h1>

            <div className="planner-card rounded-2xl p-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <span style={{ color: 'var(--pp-muted)' }}>Comuna y radio</span>
                <span className="font-bold">
                  {comunaInfo.nombre} ({state.player.radioKm} km)
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--pp-muted)' }}>Presupuesto semanal</span>
                <span className="planner-mono font-extrabold" style={{ color: 'var(--pp-emerald)' }}>
                  {formatCLP(state.player.presupuestoSemanal)}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--pp-muted)' }}>Juegos</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {state.player.games.map((g) => {
                    const info = getGameLabel(g);
                    const fmts = state.player.formats[g] || [];
                    return (
                      <span
                        key={g}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold"
                        style={{ backgroundColor: 'var(--pp-surface-alt)' }}
                      >
                        {info.emoji} {info.nombreCorto}
                        {fmts.length > 0 ? `: ${fmts.join(', ')}` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--pp-muted)' }}>Días bloqueados</span>
                <span className="font-bold">
                  {state.player.blockedDays.length > 0
                    ? state.player.blockedDays.map((d) => DAY_NAMES[d].short).join(', ')
                    : 'Ninguno'}
                </span>
              </div>
              {state.player.blockedTimeSlots.length > 0 && (
                <div>
                  <span style={{ color: 'var(--pp-muted)' }}>Bloques horarios</span>
                  <div className="mt-1 space-y-1">
                    {state.player.blockedTimeSlots.map((b) => (
                      <div key={b.id} className="text-xs font-semibold planner-mono">
                        • {b.label}: {b.days.map((d) => DAY_NAMES[d].short).join('/')} {b.startTime}–{b.endTime}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setEditingOnboarding(true)}
              className="w-full py-3.5 rounded-xl font-extrabold text-sm text-white flex items-center justify-center gap-2 planner-tap"
              style={{ backgroundColor: 'var(--pp-accent)' }}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Editar mis juegos, zona, plata u horarios
            </button>

            <button
              type="button"
              onClick={resetDemo}
              className="w-full py-3 rounded-xl font-bold text-xs border flex items-center justify-center gap-2 planner-tap"
              style={{ borderColor: 'var(--pp-border-strong)', color: 'var(--pp-muted)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar demo desde cero
            </button>
          </div>
        )}

        {persona === 'store' && (
          <StorePanelView
            stores={state.stores}
            activeStore={activeStore}
            onSelectStore={setActiveStoreId}
            events={state.events}
            demand={storeDemand}
            offers={state.offers}
            onConfirmEvent={storeConfirmEvent}
            onUpsertEvent={storeUpsertEvent}
            onSendCounteroffer={storeSendCounteroffer}
          />
        )}

        {persona === 'admin' && (
          <AdminPanelView
            stores={state.stores}
            events={state.events}
            offers={state.offers}
            lastBotRunAt={state.lastBotRunAt}
            onApproveEvent={adminApproveEvent}
            onRejectEvent={adminRejectEvent}
            onRunBot={adminRunIngestionBot}
            onModerateOffer={adminModerateOffer}
            onAdminCreateEvent={storeUpsertEvent}
          />
        )}
      </main>

      {/* Mobile One-Handed Bottom Navigation (Player mode after onboarding) */}
      {persona === 'player' && !showOnboarding && (
        <nav
          className="fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md"
          style={{
            backgroundColor: state.darkMode
              ? 'rgba(24, 27, 34, 0.94)'
              : 'rgba(255, 255, 255, 0.94)',
            borderColor: 'var(--pp-border)',
          }}
        >
          <div className="max-w-xl mx-auto grid grid-cols-4 h-16">
            {[
              { id: 'semana' as const, label: 'Mi Semana', icon: CalendarDays, badge: 0 },
              { id: 'ofertas' as const, label: 'Ofertas', icon: Flame, badge: pendingOffersCount },
              { id: 'alertas' as const, label: 'Alertas', icon: Bell, badge: unreadAlertsCount },
              { id: 'perfil' as const, label: 'Mi Perfil', icon: User, badge: 0 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = playerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlayerTab(tab.id)}
                  className="relative flex flex-col items-center justify-center gap-0.5 planner-tap"
                  style={{ color: active ? 'var(--pp-accent)' : 'var(--pp-muted)' }}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {tab.badge > 0 && (
                      <span
                        className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center planner-mono"
                        style={{ backgroundColor: 'var(--pp-accent)' }}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default PlayerPlannerPage;
