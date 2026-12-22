/** Oyunun tüm denge ayarları. İstemci ve sunucu aynı değerleri buradan okur. */
export const GAME = {
  maxHp: 100,
  /** Silah değiştirdikten sonra ateş edebilmek için geçen süre. */
  switchMs: 500,
  respawnMs: 5_000,
  /** Herkes hazır olunca açılan yerleşme ve alışveriş süresi. */
  prepMs: 30_000,
  /** Herkes yerleştiğini bildirince kalan süre buna iner. */
  prepRushMs: 3_000,
  matchMs: 5 * 60_000,
  /** Süre uzatma oylaması maçın son bu kadarında açılır. */
  extendWindowMs: 60_000,
  extendMs: 2 * 60_000,
  /** Ağ dalgalanması yüzünden erken görünen atışlara sunucunun tanıdığı pay. */
  latencySlackMs: 300,
} as const;

/** Süreyi uzatmak için gereken oy: bağlı oyuncuların yarısından fazlası. */
export const votesNeeded = (players: number): number => Math.floor(players / 2) + 1;

export const ECONOMY = {
  /** Oda sahibinin seçebildiği başlangıç paraları. */
  startMoney: [800, 2_400, 6_000],
  defaultStartMoney: 2_400,
  /** Ölüm parası elemeden az olmalı; yoksa bilerek ölmek kazandırır. */
  kill: 300,
  death: 150,
} as const;

/** Maç başına bir tane taşınır; canı `healTo` değerine çıkarır. */
export const MEDKIT = { label: 'Sağlık kiti', price: 300, healTo: 75, max: 1 } as const;

export const ROOM = {
  codeLength: 4,
  nameMaxLength: 14,
  /** Bağlantısı kopan oyuncunun yeri bu süre boyunca tutulur (telefon kilitlenmesi, Wi-Fi geçişi). */
  reconnectGraceMs: 30_000,
} as const;

export const MODES = {
  duel: { minPlayers: 2, maxPlayers: 2 },
  /** 1v1'den 4v4'e kadar iki takım. */
  teams: { minPlayers: 2, maxPlayers: 8 },
  /** Herkes tek. */
  multi: { minPlayers: 3, maxPlayers: 8 },
} as const;

export const TEAM_SIZE = 4;
export const TEAMS = ['a', 'b'] as const;
export type Team = (typeof TEAMS)[number];
export const TEAM_LABEL: Record<Team, string> = { a: 'Sol takım', b: 'Sağ takım' };

export type GameMode = keyof typeof MODES;
