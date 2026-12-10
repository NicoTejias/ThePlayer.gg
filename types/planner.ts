export type PlannerGameId = 'mtg' | 'one_piece' | 'pokemon' | 'myl' | 'otros';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Lunes ... 6 = Domingo

export type NotificationChannel = 'whatsapp' | 'email' | 'push';

export interface GameCatalogEntry {
  id: PlannerGameId;
  nombre: string;
  nombreCorto: string;
  emoji: string;
  formatos: string[];
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'mtg',
    nombre: 'Magic: The Gathering',
    nombreCorto: 'Magic',
    emoji: '🎴',
    formatos: ['Modern', 'Commander', 'Pauper', 'Standard', 'Draft'],
  },
  {
    id: 'one_piece',
    nombre: 'One Piece Card Game',
    nombreCorto: 'One Piece',
    emoji: '🏴‍☠️',
    formatos: ['Constructed', 'Sealed', 'Local Tournament'],
  },
  {
    id: 'pokemon',
    nombre: 'Pokémon TCG',
    nombreCorto: 'Pokémon',
    emoji: '⚡',
    formatos: ['Standard', 'League Challenge', 'GLC'],
  },
  {
    id: 'myl',
    nombre: 'Mitos y Leyendas',
    nombreCorto: 'MyL',
    emoji: '🛡️',
    formatos: ['Furia Extendido', 'Primer Bloque', 'Imperio'],
  },
  {
    id: 'otros',
    nombre: 'Otros (Yu-Gi-Oh! / Lorcana / Digimon)',
    nombreCorto: 'Otros',
    emoji: '🃏',
    formatos: ['Yu-Gi-Oh! Advanced', 'Disney Lorcana', 'Digimon TCG'],
  },
];

export type SantiagoZone =
  | 'Zona Oriente'
  | 'Santiago Centro'
  | 'Zona Sur'
  | 'Zona Poniente'
  | 'Zona Norte';

export interface ComunaSantiago {
  id: string;
  nombre: string;
  zona: SantiagoZone;
  lat: number;
  lng: number;
}

export const SANTIAGO_COMUNAS: ComunaSantiago[] = [
  { id: 'providencia', nombre: 'Providencia', zona: 'Zona Oriente', lat: -33.4314, lng: -70.6093 },
  { id: 'nunoa', nombre: 'Ñuñoa', zona: 'Zona Oriente', lat: -33.4569, lng: -70.5978 },
  { id: 'las_condes', nombre: 'Las Condes', zona: 'Zona Oriente', lat: -33.4117, lng: -70.5673 },
  { id: 'la_reina', nombre: 'La Reina', zona: 'Zona Oriente', lat: -33.4486, lng: -70.5431 },
  { id: 'vitacura', nombre: 'Vitacura', zona: 'Zona Oriente', lat: -33.3941, lng: -70.5855 },
  { id: 'santiago', nombre: 'Santiago Centro', zona: 'Santiago Centro', lat: -33.4489, lng: -70.6693 },
  { id: 'macul', nombre: 'Macul', zona: 'Zona Sur', lat: -33.4883, lng: -70.6022 },
  { id: 'la_florida', nombre: 'La Florida', zona: 'Zona Sur', lat: -33.5227, lng: -70.5983 },
  { id: 'san_miguel', nombre: 'San Miguel', zona: 'Zona Sur', lat: -33.4969, lng: -70.6522 },
  { id: 'puente_alto', nombre: 'Puente Alto', zona: 'Zona Sur', lat: -33.6117, lng: -70.5758 },
  { id: 'maipu', nombre: 'Maipú', zona: 'Zona Poniente', lat: -33.5106, lng: -70.7573 },
  { id: 'estacion_central', nombre: 'Estación Central', zona: 'Zona Poniente', lat: -33.4578, lng: -70.6922 },
  { id: 'pudahuel', nombre: 'Pudahuel', zona: 'Zona Poniente', lat: -33.4444, lng: -70.7503 },
  { id: 'independencia', nombre: 'Independencia', zona: 'Zona Norte', lat: -33.4167, lng: -70.6667 },
];

export interface TimeBlock {
  id: string;
  label: string;
  days: DayOfWeek[];
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export interface PlannerConsents {
  dailyDigest: boolean;
  scheduleChanges: boolean;
  flashOffers: boolean;
}

export interface PlannerPlayer {
  id: string;
  alias: string;
  comuna: string;
  radioKm: number;
  games: PlannerGameId[];
  formats: Record<string, string[]>;
  presupuestoSemanal: number;
  blockedDays: DayOfWeek[];
  blockedTimeSlots: TimeBlock[];
  notificationChannel: NotificationChannel;
  notificationTarget: string;
  consents: PlannerConsents;
  onboardingCompleted: boolean;
}

export interface PlannerStore {
  id: string;
  nombre: string;
  direccion: string;
  comuna: string;
  zona: SantiagoZone;
  lat: number;
  lng: number;
  web: string;
  instagram: string;
  juegos: PlannerGameId[];
  activa: boolean;
  reclamada: boolean;
}

export type EventSource = 'store_manual' | 'admin_manual' | 'instagram_bot' | 'web_bot';
export type EventStatus = 'publicado' | 'pendiente_revision' | 'cancelado';

export interface PlannerEvent {
  id: string;
  tiendaId: string;
  titulo: string;
  juego: PlannerGameId;
  formato: string;
  dayOfWeek: DayOfWeek;
  fechaIso: string; // YYYY-MM-DD
  hora: string;     // HH:mm
  duracionMin: number;
  precioClp: number;
  cupos: number;
  cuposOcupados: number;
  direccion: string;
  fuente: EventSource;
  urlOriginal: string;
  verificadoEn: string; // ISO
  confianza: number;    // 0..1
  estado: EventStatus;
  cambioReciente?: string;
}

export interface PlannerIntention {
  id: string;
  jugadorId: string;
  juego: PlannerGameId;
  formato: string;
  semana: string;
  diasPosibles: DayOfWeek[];
  presupuesto: number;
  comuna: string;
  zona: SantiagoZone;
  estado: 'abierta' | 'aceptada' | 'expirada';
  esDemoAgregada?: boolean;
  cantidadSimulada?: number;
}

export interface PlannerWeeklyPlan {
  id: string;
  jugadorId: string;
  semana: string;
  eventoIds: string[];
  totalClp: number;
  confirmado: boolean;
  confirmadoEn?: string;
  acceptedOfferIds: string[];
}

export interface PlannerCounteroffer {
  id: string;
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
  expiraEn: string; // ISO
  estado: 'pendiente' | 'aceptada' | 'rechazada' | 'expirada';
  vistas: number;
}

export type AlertType = 'cambio_horario' | 'nuevo_evento' | 'oferta_especial' | 'cancelacion';

export interface PlannerAlert {
  id: string;
  jugadorId: string;
  tipo: AlertType;
  eventoId?: string;
  titulo: string;
  mensaje: string;
  enviadaEn: string;
  leida: boolean;
  canal: NotificationChannel;
}

export interface DemandBucket {
  key: string;
  juego: PlannerGameId;
  formato: string;
  zona: SantiagoZone;
  totalJugadores: number;
  sobreDiezMil: number;
  presupuestoPromedio: number;
  diasTop: DayOfWeek[];
  intencionIds: string[];
}
