import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CandidateEvent {
  id: string;
  tienda_id: string;
  titulo: string;
  juego: string;
  formato: string;
  day_of_week: number;
  fecha_hora: string;
  hora: string;
  precio_clp: number;
  cupos?: number;
  direccion: string;
  fuente: "instagram_bot" | "web_bot";
  url_original: string;
  confianza: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const systemApiKey = Deno.env.get("THEPLAYER_API_KEY");
    if (systemApiKey && authHeader !== `Bearer ${systemApiKey}`) {
      return new Response(
        JSON.stringify({ error: "No autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json().catch(() => ({}));
    const candidates: CandidateEvent[] = Array.isArray(body.candidates) ? body.candidates : [];

    // 1. Load active stores to validate source ownership
    const { data: stores, error: storeErr } = await supabase
      .from("planner_stores")
      .select("id, nombre, direccion, activa")
      .eq("activa", true);

    if (storeErr) throw storeErr;
    const validStoreIds = new Set((stores ?? []).map((s) => s.id));

    let insertedOrUpdated = 0;
    let queuedForReview = 0;
    let skippedManualPriority = 0;
    let alertsCreated = 0;

    for (const candidate of candidates) {
      if (!validStoreIds.has(candidate.tienda_id)) continue;

      const { data: existing } = await supabase
        .from("planner_events")
        .select("id, fuente, hora, precio_clp, estado")
        .eq("id", candidate.id)
        .maybeSingle();

      // Priority rule: store_manual is NEVER overwritten by bot ingestion
      if (existing && existing.fuente === "store_manual") {
        skippedManualPriority += 1;
        continue;
      }

      const lowConfidence = candidate.confianza < 0.75;
      const nextStatus = lowConfidence ? "pendiente_revision" : "publicado";
      if (lowConfidence) queuedForReview += 1;

      const scheduleChanged =
        existing &&
        (existing.hora !== candidate.hora || existing.precio_clp !== candidate.precio_clp);

      const { error: upsertErr } = await supabase.from("planner_events").upsert({
        id: candidate.id,
        tienda_id: candidate.tienda_id,
        titulo: candidate.titulo,
        juego: candidate.juego,
        formato: candidate.formato,
        day_of_week: candidate.day_of_week,
        fecha_hora: candidate.fecha_hora,
        hora: candidate.hora,
        precio_clp: candidate.precio_clp,
        cupos: candidate.cupos ?? 24,
        direccion: candidate.direccion,
        fuente: candidate.fuente,
        url_original: candidate.url_original,
        verificado_en: new Date().toISOString(),
        confianza: candidate.confianza,
        estado: nextStatus,
        cambio_reciente: scheduleChanged
          ? `Cambio detectado por bot (${existing.hora} → ${candidate.hora})`
          : null,
        updated_at: new Date().toISOString(),
      });

      if (upsertErr) throw upsertErr;
      insertedOrUpdated += 1;

      // 2. Notify players who saved this event if time/price changed
      if (scheduleChanged && nextStatus === "publicado") {
        const { data: affectedPlans } = await supabase
          .from("planner_weekly_plans")
          .select("jugador_id")
          .contains("evento_ids", [candidate.id]);

        for (const plan of affectedPlans ?? []) {
          await supabase.from("planner_alerts").insert({
            jugador_id: plan.jugador_id,
            tipo: "cambio_horario",
            evento_id: candidate.id,
            titulo: `Cambio detectado en ${candidate.titulo}`,
            mensaje: `Nuevo horario ${candidate.hora} · Inscripción $${candidate.precio_clp.toLocaleString("es-CL")}`,
          });
          alertsCreated += 1;
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        stores_monitored: validStoreIds.size,
        processed: insertedOrUpdated,
        queued_for_review: queuedForReview,
        skipped_manual_priority: skippedManualPriority,
        alerts_created: alertsCreated,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno de ingesta";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
