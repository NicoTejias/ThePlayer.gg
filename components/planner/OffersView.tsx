import React, { useMemo } from 'react';
import { Check, Clock, Flame, Lock, MapPin, ShieldCheck, X } from 'lucide-react';
import { PlannerCounteroffer, PlannerPlayer, PlannerStore } from '../../types/planner';
import {
  DAY_NAMES,
  formatCLP,
  formatTimeRemaining,
  getComunaById,
  getGameLabel,
  haversineKm,
} from '../../utils/plannerEngine';

interface OffersViewProps {
  player: PlannerPlayer;
  offers: PlannerCounteroffer[];
  stores: PlannerStore[];
  onAcceptOffer: (offerId: string) => void;
  onDismissOffer: (offerId: string) => void;
}

export const OffersView: React.FC<OffersViewProps> = ({
  player,
  offers,
  stores,
  onAcceptOffer,
  onDismissOffer,
}) => {
  const origin = useMemo(() => getComunaById(player.comuna), [player.comuna]);
  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);

  const activeCounteroffers = useMemo(
    () => offers.filter((o) => o.tipo === 'contraoferta' && o.estado !== 'expirada'),
    [offers],
  );

  const flashOffers = useMemo(
    () => offers.filter((o) => o.tipo === 'relampago' && o.estado !== 'expirada'),
    [offers],
  );

  // Group competing counteroffers by intencionId so player compares side-by-side
  const groupedCounteroffers = useMemo(() => {
    const map = new Map<string, PlannerCounteroffer[]>();
    for (const offer of activeCounteroffers) {
      const list = map.get(offer.intencionId) || [];
      list.push(offer);
      map.set(offer.intencionId, list);
    }
    return Array.from(map.entries());
  }, [activeCounteroffers]);

  const renderOfferCard = (offer: PlannerCounteroffer) => {
    const store = storeMap.get(offer.tiendaId);
    const distance = store
      ? haversineKm(origin.lat, origin.lng, store.lat, store.lng)
      : null;
    const game = getGameLabel(offer.juego);
    const isAccepted = offer.estado === 'aceptada';
    const isRejected = offer.estado === 'rechazada';
    const isPending = offer.estado === 'pendiente';
    const savings = offer.precioOriginalClp - offer.precioFinalClp;

    return (
      <div
        key={offer.id}
        className="planner-card rounded-2xl p-4 transition-all"
        style={{
          borderColor: isAccepted
            ? 'var(--pp-emerald)'
            : offer.tipo === 'relampago' && isPending
            ? 'var(--pp-accent)'
            : 'var(--pp-border)',
          opacity: isRejected ? 0.55 : 1,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-bold"
                style={{
                  backgroundColor:
                    offer.tipo === 'relampago' ? 'var(--pp-accent-soft)' : 'var(--pp-surface-alt)',
                  color: offer.tipo === 'relampago' ? 'var(--pp-accent)' : 'var(--pp-ink)',
                }}
              >
                {offer.tipo === 'relampago' ? '⚡ Relámpago' : `${game.emoji} ${offer.formato}`}
              </span>
              <span className="text-xs font-bold planner-mono" style={{ color: 'var(--pp-muted)' }}>
                {DAY_NAMES[offer.dayOfWeek].short} {offer.hora}
              </span>
              {isPending && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold planner-mono"
                  style={{ color: 'var(--pp-amber)' }}
                >
                  <Clock className="w-3 h-3" />
                  {formatTimeRemaining(offer.expiraEn)}
                </span>
              )}
            </div>

            <h3 className="font-extrabold text-base mt-2">{store?.nombre || 'Tienda'}</h3>
            <div className="flex items-center gap-2 text-xs mt-0.5" style={{ color: 'var(--pp-muted)' }}>
              {distance !== null && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin className="w-3.5 h-3.5" />
                  {distance} km
                </span>
              )}
              <span>{store?.direccion}</span>
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            {savings > 0 && (
              <div className="text-xs line-through planner-mono" style={{ color: 'var(--pp-muted)' }}>
                {formatCLP(offer.precioOriginalClp)}
              </div>
            )}
            <div className="planner-mono text-2xl font-extrabold" style={{ color: 'var(--pp-emerald)' }}>
              {formatCLP(offer.precioFinalClp)}
            </div>
          </div>
        </div>

        <div
          className="mt-3 px-3 py-2 rounded-xl text-xs font-bold"
          style={{ backgroundColor: 'var(--pp-emerald-soft)', color: 'var(--pp-emerald)' }}
        >
          Beneficio: {offer.beneficio}
        </div>

        <p className="text-xs mt-2.5 leading-relaxed" style={{ color: 'var(--pp-muted)' }}>
          “{offer.texto}”
        </p>

        <div className="mt-3 pt-3 planner-ticket-divider flex items-center gap-2">
          {isAccepted ? (
            <div
              className="w-full py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--pp-emerald-soft)', color: 'var(--pp-emerald)' }}
            >
              <Check className="w-4 h-4" />
              Oferta elegida · Agregada a tu semana
            </div>
          ) : isRejected ? (
            <div className="w-full py-2 text-center text-xs font-semibold" style={{ color: 'var(--pp-muted)' }}>
              Se avisó “esta vez no” sin mostrar tus datos
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onAcceptOffer(offer.id)}
                className="flex-1 py-3 px-4 rounded-xl text-sm font-extrabold text-white flex items-center justify-center gap-1.5 planner-tap"
                style={{ backgroundColor: 'var(--pp-accent)' }}
              >
                <Check className="w-4 h-4" />
                Elegir esta oferta
              </button>
              <button
                type="button"
                onClick={() => onDismissOffer(offer.id)}
                aria-label="Descartar oferta"
                className="p-3 rounded-xl border planner-tap"
                style={{
                  backgroundColor: 'var(--pp-surface-alt)',
                  borderColor: 'var(--pp-border)',
                  color: 'var(--pp-muted)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 pt-3 pb-28 space-y-6 planner-animate-in">
      <div>
        <h1 className="text-2xl font-extrabold">¿Qué me ofertái esta semana?</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--pp-muted)' }}>
          Cuando dos o más tiendas empatan en tu zona, cada una puede enviarte 1 sola contraoferta con plazo fijo. Sin subastas ni spam.
        </p>
      </div>

      {/* Privacy Guarantee */}
      <div
        className="rounded-2xl p-3.5 border flex items-start gap-3"
        style={{ backgroundColor: 'var(--pp-surface)', borderColor: 'var(--pp-border)' }}
      >
        <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: 'var(--pp-emerald)' }} />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--pp-muted)' }}>
          <strong style={{ color: 'var(--pp-ink)' }}>Privacidad primero:</strong> Tus datos personales nunca se comparten. Si eliges una tienda, las demás reciben un “esta vez no” anónimo.
        </p>
      </div>

      {/* Competing Counteroffers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--pp-emerald)' }} />
            Contraofertas por empate
          </h2>
          <span className="text-xs font-semibold" style={{ color: 'var(--pp-muted)' }}>
            1 por tienda
          </span>
        </div>

        {groupedCounteroffers.length === 0 ? (
          <div className="planner-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--pp-muted)' }}>
            Confirma tu semana para publicar tu intención anónima y recibir contraofertas de tiendas que empaten.
          </div>
        ) : (
          groupedCounteroffers.map(([intentId, group]) => {
            const sample = group[0];
            const game = getGameLabel(sample.juego);
            return (
              <div key={intentId} className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--pp-muted)' }}>
                  Comparativa {game.nombreCorto} · {sample.formato} · {DAY_NAMES[sample.dayOfWeek].full}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.map(renderOfferCard)}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Flash Offers */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <Flame className="w-5 h-5" style={{ color: 'var(--pp-accent)' }} />
          Ofertas relámpago en tu zona
        </h2>
        <p className="text-xs" style={{ color: 'var(--pp-muted)' }}>
          Precios especiales enviados solo a jugadores que declararon interés en este juego y zona.
        </p>

        {flashOffers.length === 0 ? (
          <div className="planner-card rounded-2xl p-5 text-center text-xs" style={{ color: 'var(--pp-muted)' }}>
            No hay ofertas relámpago activas en este momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {flashOffers.map(renderOfferCard)}
          </div>
        )}
      </section>
    </div>
  );
};
