import React, { useState } from 'react';
import {
  CalendarX2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  DayOfWeek,
  GAME_CATALOG,
  PlannerGameId,
  PlannerPlayer,
  SANTIAGO_COMUNAS,
  TimeBlock,
} from '../../types/planner';
import { DAY_NAMES, formatCLP, getComunaById } from '../../utils/plannerEngine';

interface OnboardingFlowProps {
  initialProfile: PlannerPlayer;
  onComplete: (profile: PlannerPlayer) => void;
  onCancel?: () => void;
}

const BUDGET_PRESETS = [10000, 20000, 30000, 45000];
const RADIUS_PRESETS = [3, 5, 8, 12, 18];

const QUICK_BLOCKS: Array<{ label: string; startTime: string; endTime: string; days: DayOfWeek[] }> = [
  { label: 'Gimnasio', startTime: '18:00', endTime: '19:15', days: [1, 3] },
  { label: 'Clases / U', startTime: '18:30', endTime: '21:00', days: [0, 2] },
  { label: 'Pegado en la pega', startTime: '09:00', endTime: '18:30', days: [0, 1, 2, 3, 4] },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialProfile,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [games, setGames] = useState<PlannerGameId[]>(initialProfile.games);
  const [formats, setFormats] = useState<Record<string, string[]>>(initialProfile.formats);
  const [comuna, setComuna] = useState<string>(initialProfile.comuna);
  const [radioKm, setRadioKm] = useState<number>(initialProfile.radioKm);
  const [presupuesto, setPresupuesto] = useState<number>(initialProfile.presupuestoSemanal);
  const [blockedDays, setBlockedDays] = useState<DayOfWeek[]>(initialProfile.blockedDays);
  const [blockedTimeSlots, setBlockedTimeSlots] = useState<TimeBlock[]>(
    initialProfile.blockedTimeSlots,
  );

  // Custom time block inputs
  const [customLabel, setCustomLabel] = useState('Gimnasio');
  const [customStart, setCustomStart] = useState('18:00');
  const [customEnd, setCustomEnd] = useState('19:30');
  const [customDays, setCustomDays] = useState<DayOfWeek[]>([1, 3]);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const selectedComuna = getComunaById(comuna);

  const toggleGame = (gameId: PlannerGameId) => {
    setGames((prev) => {
      if (prev.includes(gameId)) {
        if (prev.length === 1) return prev; // Keep at least 1 game
        return prev.filter((g) => g !== gameId);
      }
      const catalog = GAME_CATALOG.find((g) => g.id === gameId);
      if (catalog && (!formats[gameId] || formats[gameId].length === 0)) {
        setFormats((f) => ({ ...f, [gameId]: [catalog.formatos[0]] }));
      }
      return [...prev, gameId];
    });
  };

  const toggleFormat = (gameId: PlannerGameId, fmt: string) => {
    setFormats((prev) => {
      const current = prev[gameId] || [];
      const next = current.includes(fmt)
        ? current.filter((item) => item !== fmt)
        : [...current, fmt];
      return { ...prev, [gameId]: next };
    });
  };

  const toggleBlockedDay = (day: DayOfWeek) => {
    setBlockedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  };

  const addQuickBlock = (preset: typeof QUICK_BLOCKS[number]) => {
    const newBlock: TimeBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: preset.label,
      days: preset.days,
      startTime: preset.startTime,
      endTime: preset.endTime,
    };
    setBlockedTimeSlots((prev) => [...prev, newBlock]);
  };

  const addCustomBlock = () => {
    if (!customLabel.trim() || customDays.length === 0) return;
    setBlockedTimeSlots((prev) => [
      ...prev,
      {
        id: `blk-${Date.now()}`,
        label: customLabel.trim(),
        days: customDays,
        startTime: customStart,
        endTime: customEnd,
      },
    ]);
    setShowCustomForm(false);
  };

  const handleFinish = () => {
    onComplete({
      ...initialProfile,
      games,
      formats,
      comuna,
      radioKm,
      presupuestoSemanal: presupuesto,
      blockedDays,
      blockedTimeSlots,
      onboardingCompleted: true,
    });
  };

  return (
    <div className="max-w-xl mx-auto px-4 pt-4 pb-12 planner-animate-in">
      {/* Intro Promise Banner */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--pp-accent-soft)', color: 'var(--pp-accent)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Sin registro · Listo en 2 minutos
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-semibold underline"
              style={{ color: 'var(--pp-muted)' }}
            >
              Volver al plan
            </button>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
          Arma tu semana de cartas en Santiago
        </h1>
        <p className="text-sm mt-1.5" style={{ color: 'var(--pp-muted)' }}>
          Dinos qué juegas, dónde vives y cuánta plata tienes. Nosotros cruzamos las tiendas por ti.
        </p>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-4 gap-2 mb-5">
        {[
          { num: 1, label: 'Juegos' },
          { num: 2, label: 'Zona' },
          { num: 3, label: 'Plata' },
          { num: 4, label: 'Horarios' },
        ].map((item) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num as 1 | 2 | 3 | 4)}
              className="text-left group planner-tap"
            >
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  backgroundColor:
                    active || done ? 'var(--pp-accent)' : 'var(--pp-border-strong)',
                  opacity: done ? 0.65 : 1,
                }}
              />
              <div
                className="mt-1.5 text-[11px] font-bold flex items-center gap-1"
                style={{ color: active ? 'var(--pp-ink)' : 'var(--pp-muted)' }}
              >
                <span className="planner-mono">{item.num}.</span> {item.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Step Card */}
      <div className="planner-card rounded-2xl p-5 sm:p-6">
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold">¿Qué juegos y formatos quieres jugar?</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                Toca uno o más juegos. Puedes elegir tus formatos favoritos abajo.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {GAME_CATALOG.map((game) => {
                const selected = games.includes(game.id);
                const selectedFmts = formats[game.id] || [];
                return (
                  <div
                    key={game.id}
                    className="rounded-xl border p-3.5 transition-all"
                    style={{
                      borderColor: selected ? 'var(--pp-accent)' : 'var(--pp-border)',
                      backgroundColor: selected ? 'var(--pp-accent-soft)' : 'var(--pp-surface-alt)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleGame(game.id)}
                      className="w-full flex items-center justify-between gap-3 text-left planner-tap"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{game.emoji}</span>
                        <div>
                          <div className="font-bold text-sm sm:text-base">{game.nombre}</div>
                          <div className="text-xs" style={{ color: 'var(--pp-muted)' }}>
                            {selected
                              ? `${selectedFmts.length || 'Todos los'} formato(s)`
                              : 'Toca para incluir'}
                          </div>
                        </div>
                      </div>
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center border"
                        style={{
                          backgroundColor: selected ? 'var(--pp-accent)' : 'transparent',
                          borderColor: selected ? 'var(--pp-accent)' : 'var(--pp-border-strong)',
                          color: '#fff',
                        }}
                      >
                        {selected && <Check className="w-4 h-4" />}
                      </div>
                    </button>

                    {selected && (
                      <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t" style={{ borderColor: 'var(--pp-border)' }}>
                        {game.formatos.map((fmt) => {
                          const fmtActive = selectedFmts.includes(fmt);
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => toggleFormat(game.id, fmt)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold planner-tap border"
                              style={{
                                backgroundColor: fmtActive ? 'var(--pp-ink)' : 'var(--pp-surface)',
                                color: fmtActive ? 'var(--pp-surface)' : 'var(--pp-ink)',
                                borderColor: fmtActive ? 'var(--pp-ink)' : 'var(--pp-border)',
                              }}
                            >
                              {fmt}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <MapPin className="w-5 h-5" style={{ color: 'var(--pp-accent)' }} />
                ¿En qué comuna vives y qué radio aceptas?
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                Priorizamos tiendas cerca tuyo para que no cruces todo Santiago después de la pega.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--pp-muted)' }}>
                Tu comuna en Santiago
              </label>
              <select
                value={comuna}
                onChange={(e) => setComuna(e.target.value)}
                className="w-full rounded-xl px-4 py-3.5 text-base font-semibold border outline-none"
                style={{
                  backgroundColor: 'var(--pp-surface-alt)',
                  borderColor: 'var(--pp-border-strong)',
                  color: 'var(--pp-ink)',
                }}
              >
                {SANTIAGO_COMUNAS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.zona})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
                  Radio máximo desde {selectedComuna.nombre}
                </label>
                <span className="planner-mono text-lg font-bold" style={{ color: 'var(--pp-accent)' }}>
                  {radioKm} km
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={radioKm}
                onChange={(e) => setRadioKm(Number(e.target.value))}
                className="w-full accent-[#e84c22] h-2.5 cursor-pointer"
              />
              <div className="flex flex-wrap gap-2 mt-3">
                {RADIUS_PRESETS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setRadioKm(km)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold planner-mono planner-tap border"
                    style={{
                      backgroundColor: radioKm === km ? 'var(--pp-accent)' : 'var(--pp-surface-alt)',
                      color: radioKm === km ? '#fff' : 'var(--pp-ink)',
                      borderColor: radioKm === km ? 'var(--pp-accent)' : 'var(--pp-border)',
                    }}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Wallet className="w-5 h-5" style={{ color: 'var(--pp-accent)' }} />
                ¿Cuánta plata tienes para jugar ESTA semana?
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                La suma de tu plan nunca se va a pasar de este monto.
              </p>
            </div>

            <div
              className="rounded-2xl p-4 text-center border"
              style={{
                backgroundColor: 'var(--pp-surface-alt)',
                borderColor: 'var(--pp-border)',
              }}
            >
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
                Presupuesto semanal (CLP)
              </div>
              <div className="planner-mono text-4xl font-extrabold mt-1" style={{ color: 'var(--pp-emerald)' }}>
                {formatCLP(presupuesto)}
              </div>
            </div>

            <div>
              <input
                type="range"
                min={0}
                max={60000}
                step={1000}
                value={presupuesto}
                onChange={(e) => setPresupuesto(Number(e.target.value))}
                className="w-full accent-[#12805c] h-3 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] planner-mono mt-1" style={{ color: 'var(--pp-muted)' }}>
                <span>$0</span>
                <span>$30.000</span>
                <span>$60.000</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--pp-muted)' }}>
                O escríbelo directo en pesos:
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={presupuesto}
                onChange={(e) => setPresupuesto(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl px-4 py-3 text-base font-bold planner-mono border outline-none"
                style={{
                  backgroundColor: 'var(--pp-surface-alt)',
                  borderColor: 'var(--pp-border-strong)',
                  color: 'var(--pp-ink)',
                }}
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              {BUDGET_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPresupuesto(val)}
                  className="py-2.5 rounded-xl text-xs font-bold planner-mono planner-tap border"
                  style={{
                    backgroundColor: presupuesto === val ? 'var(--pp-emerald)' : 'var(--pp-surface-alt)',
                    color: presupuesto === val ? '#fff' : 'var(--pp-ink)',
                    borderColor: presupuesto === val ? 'var(--pp-emerald)' : 'var(--pp-border)',
                  }}
                >
                  {formatCLP(val)}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <CalendarX2 className="w-5 h-5" style={{ color: 'var(--pp-accent)' }} />
                ¿Qué días u horarios tienes bloqueados?
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--pp-muted)' }}>
                Marca los días en que NO puedes jugar, y agrega bloques como el gimnasio.
              </p>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--pp-muted)' }}>
                Días que NO puedes (toca para bloquear)
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((day) => {
                  const isBlocked = blockedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleBlockedDay(day)}
                      className="py-3 rounded-xl text-xs font-bold border planner-tap flex flex-col items-center gap-1"
                      style={{
                        backgroundColor: isBlocked ? 'var(--pp-danger-soft)' : 'var(--pp-emerald-soft)',
                        borderColor: isBlocked ? 'var(--pp-danger)' : 'var(--pp-emerald)',
                        color: isBlocked ? 'var(--pp-danger)' : 'var(--pp-emerald)',
                      }}
                    >
                      <span>{DAY_NAMES[day].short}</span>
                      <span className="text-[10px] font-semibold">{isBlocked ? 'No' : 'Libre'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
                  Bloques por horario
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold"
                  style={{ color: 'var(--pp-accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar horario
                </button>
              </div>

              {blockedTimeSlots.length === 0 ? (
                <div
                  className="rounded-xl p-3 text-xs border border-dashed"
                  style={{ borderColor: 'var(--pp-border-strong)', color: 'var(--pp-muted)' }}
                >
                  Sin bloques por horario. Puedes agregar tu gimnasio o clases abajo.
                </div>
              ) : (
                <div className="space-y-2">
                  {blockedTimeSlots.map((blk) => (
                    <div
                      key={blk.id}
                      className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 border"
                      style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border)' }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--pp-accent)' }} />
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{blk.label}</div>
                          <div className="text-xs planner-mono" style={{ color: 'var(--pp-muted)' }}>
                            {blk.days.map((d) => DAY_NAMES[d].short).join(', ')} · {blk.startTime}–{blk.endTime}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setBlockedTimeSlots((prev) => prev.filter((item) => item.id !== blk.id))
                        }
                        aria-label="Eliminar bloque"
                        className="p-2 rounded-lg planner-tap"
                        style={{ color: 'var(--pp-danger)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick preset pills */}
              <div className="flex flex-wrap gap-1.5 mt-3">
                {QUICK_BLOCKS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => addQuickBlock(preset)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border planner-tap"
                    style={{
                      backgroundColor: 'var(--pp-surface)',
                      borderColor: 'var(--pp-border-strong)',
                      color: 'var(--pp-ink)',
                    }}
                  >
                    + {preset.label} ({preset.startTime})
                  </button>
                ))}
              </div>

              {showCustomForm && (
                <div
                  className="mt-3 p-3.5 rounded-xl border space-y-3"
                  style={{ backgroundColor: 'var(--pp-surface-alt)', borderColor: 'var(--pp-border-strong)' }}
                >
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Ej: Gimnasio, Clases, Cena familiar"
                    className="w-full rounded-lg px-3 py-2 text-sm border"
                    style={{
                      backgroundColor: 'var(--pp-surface)',
                      borderColor: 'var(--pp-border)',
                      color: 'var(--pp-ink)',
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>Desde</label>
                      <input
                        type="time"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="w-full rounded-lg px-2.5 py-1.5 text-sm border planner-mono"
                        style={{ backgroundColor: 'var(--pp-surface)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold" style={{ color: 'var(--pp-muted)' }}>Hasta</label>
                      <input
                        type="time"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="w-full rounded-lg px-2.5 py-1.5 text-sm border planner-mono"
                        style={{ backgroundColor: 'var(--pp-surface)', borderColor: 'var(--pp-border)', color: 'var(--pp-ink)' }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => {
                      const on = customDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setCustomDays((prev) =>
                              on ? prev.filter((x) => x !== d) : [...prev, d],
                            )
                          }
                          className="px-2.5 py-1 rounded-lg text-xs font-bold border"
                          style={{
                            backgroundColor: on ? 'var(--pp-accent)' : 'var(--pp-surface)',
                            color: on ? '#fff' : 'var(--pp-ink)',
                            borderColor: on ? 'var(--pp-accent)' : 'var(--pp-border)',
                          }}
                        >
                          {DAY_NAMES[d].short}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={addCustomBlock}
                    className="w-full py-2.5 rounded-xl text-sm font-bold text-white planner-tap"
                    style={{ backgroundColor: 'var(--pp-ink)' }}
                  >
                    Guardar bloque
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Footer inside card */}
        <div className="flex items-center gap-3 mt-6 pt-4 border-t" style={{ borderColor: 'var(--pp-border)' }}>
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="px-4 py-3.5 rounded-xl font-bold text-sm border flex items-center gap-1 planner-tap"
              style={{
                backgroundColor: 'var(--pp-surface-alt)',
                borderColor: 'var(--pp-border-strong)',
                color: 'var(--pp-ink)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              Atrás
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="flex-1 py-3.5 px-5 rounded-xl font-bold text-base text-white flex items-center justify-center gap-2 planner-tap"
              style={{ backgroundColor: 'var(--pp-accent)' }}
            >
              Siguiente
              <ChevronRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 py-3.5 px-5 rounded-xl font-extrabold text-base text-white flex items-center justify-center gap-2 planner-tap"
              style={{ backgroundColor: 'var(--pp-emerald)' }}
            >
              <Sparkles className="w-5 h-5" />
              Armar mi semana
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
