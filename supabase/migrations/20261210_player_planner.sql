-- Player Planner MVP (Entrega 1) Schema
-- Santiago TCG weekly planner, anonymous aggregated intentions, 1-per-store counteroffers, and ingestion queue.

CREATE TABLE IF NOT EXISTS public.planner_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  alias TEXT NOT NULL DEFAULT 'Jugador',
  comuna TEXT NOT NULL,
  radio_km INTEGER NOT NULL DEFAULT 8 CHECK (radio_km BETWEEN 1 AND 50),
  juegos_favoritos TEXT[] NOT NULL DEFAULT ARRAY['mtg'],
  formatos_favoritos JSONB NOT NULL DEFAULT '{}'::jsonb,
  presupuesto_semanal_default INTEGER NOT NULL DEFAULT 25000 CHECK (presupuesto_semanal_default >= 0),
  bloques_semanales JSONB NOT NULL DEFAULT '[]'::jsonb,
  dias_bloqueados INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  canal_notificacion TEXT NOT NULL DEFAULT 'whatsapp' CHECK (canal_notificacion IN ('whatsapp', 'email', 'push')),
  destino_notificacion TEXT,
  consentimientos JSONB NOT NULL DEFAULT '{"dailyDigest": true, "scheduleChanges": true, "flashOffers": true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planner_stores (
  id TEXT PRIMARY KEY,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL,
  direccion TEXT NOT NULL,
  comuna TEXT NOT NULL,
  zona TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  web TEXT,
  instagram TEXT,
  juegos TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  activa BOOLEAN NOT NULL DEFAULT true,
  reclamada BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planner_events (
  id TEXT PRIMARY KEY,
  tienda_id TEXT NOT NULL REFERENCES public.planner_stores(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  juego TEXT NOT NULL,
  formato TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  fecha_hora TIMESTAMPTZ NOT NULL,
  hora TEXT NOT NULL,
  duracion_min INTEGER NOT NULL DEFAULT 180,
  precio_clp INTEGER NOT NULL DEFAULT 0 CHECK (precio_clp >= 0),
  cupos INTEGER NOT NULL DEFAULT 24 CHECK (cupos > 0),
  cupos_ocupados INTEGER NOT NULL DEFAULT 0,
  direccion TEXT NOT NULL,
  fuente TEXT NOT NULL CHECK (fuente IN ('store_manual', 'admin_manual', 'instagram_bot', 'web_bot')),
  url_original TEXT,
  verificado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  confianza NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  estado TEXT NOT NULL DEFAULT 'publicado' CHECK (estado IN ('publicado', 'pendiente_revision', 'cancelado')),
  cambio_reciente TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planner_intentions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id UUID NOT NULL REFERENCES public.planner_players(id) ON DELETE CASCADE,
  juego TEXT NOT NULL,
  formato TEXT NOT NULL,
  semana TEXT NOT NULL,
  dias_posibles INTEGER[] NOT NULL,
  presupuesto INTEGER NOT NULL CHECK (presupuesto >= 0),
  comuna TEXT NOT NULL,
  zona TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'aceptada', 'expirada')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planner_weekly_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id UUID NOT NULL REFERENCES public.planner_players(id) ON DELETE CASCADE,
  semana TEXT NOT NULL,
  evento_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  total_clp INTEGER NOT NULL DEFAULT 0,
  confirmado BOOLEAN NOT NULL DEFAULT false,
  confirmado_en TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (jugador_id, semana)
);

CREATE TABLE IF NOT EXISTS public.planner_counteroffers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tienda_id TEXT NOT NULL REFERENCES public.planner_stores(id) ON DELETE CASCADE,
  intencion_id UUID NOT NULL REFERENCES public.planner_intentions(id) ON DELETE CASCADE,
  evento_id TEXT REFERENCES public.planner_events(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL DEFAULT 'contraoferta' CHECK (tipo IN ('contraoferta', 'relampago')),
  juego TEXT NOT NULL,
  formato TEXT NOT NULL,
  precio_original_clp INTEGER NOT NULL,
  precio_final_clp INTEGER NOT NULL,
  beneficio TEXT NOT NULL,
  texto TEXT NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada', 'rechazada', 'expirada')),
  vistas INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce strictly max 1 active counteroffer per store per player intention (anti-auction rule)
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_counteroffer_per_store_intention
  ON public.planner_counteroffers (tienda_id, intencion_id)
  WHERE tipo = 'contraoferta' AND estado <> 'expirada';

CREATE TABLE IF NOT EXISTS public.planner_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id UUID NOT NULL REFERENCES public.planner_players(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('cambio_horario', 'nuevo_evento', 'oferta_especial', 'cancelacion')),
  evento_id TEXT REFERENCES public.planner_events(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  canal TEXT NOT NULL DEFAULT 'whatsapp',
  leida BOOLEAN NOT NULL DEFAULT false,
  enviada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_planner_events_status_day ON public.planner_events (estado, day_of_week);
CREATE INDEX IF NOT EXISTS idx_planner_intentions_zone_game ON public.planner_intentions (zona, juego, semana) WHERE estado = 'abierta';
CREATE INDEX IF NOT EXISTS idx_planner_alerts_player_unread ON public.planner_alerts (jugador_id, leida);

-- Row Level Security
ALTER TABLE public.planner_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_intentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_weekly_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_counteroffers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_alerts ENABLE ROW LEVEL SECURITY;

-- Public read for active stores and published events (allows zero-login first recommendation)
CREATE POLICY "Public read active stores"
  ON public.planner_stores FOR SELECT
  USING (activa = true);

CREATE POLICY "Public read published events"
  ON public.planner_events FOR SELECT
  USING (estado = 'publicado');

-- Player-scoped policies
CREATE POLICY "Players manage own profile"
  ON public.planner_players FOR ALL
  USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);

CREATE POLICY "Players manage own plans"
  ON public.planner_weekly_plans FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.planner_players p
    WHERE p.id = jugador_id AND p.auth_user_id = auth.uid()
  ));

CREATE POLICY "Players read own alerts"
  ON public.planner_alerts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.planner_players p
    WHERE p.id = jugador_id AND p.auth_user_id = auth.uid()
  ));

-- Aggregated anonymous demand view for stores (exposes zero PII)
CREATE OR REPLACE VIEW public.planner_aggregated_demand AS
SELECT
  zona,
  juego,
  formato,
  semana,
  COUNT(*)::INTEGER AS total_jugadores,
  COUNT(*) FILTER (WHERE presupuesto >= 10000)::INTEGER AS sobre_diez_mil,
  ROUND(AVG(presupuesto))::INTEGER AS presupuesto_promedio
FROM public.planner_intentions
WHERE estado = 'abierta'
GROUP BY zona, juego, formato, semana;
