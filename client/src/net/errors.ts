import { ROOM, TEAM_SIZE, type ErrorCode } from '@lasertag/shared';

export type ClientError = ErrorCode | 'TIMEOUT';

export const ERROR_TEXT: Record<ClientError, string> = {
  INVALID_INPUT: `İsim 1–${ROOM.nameMaxLength} karakter, oda kodu 4 rakam olmalı.`,
  NAME_TAKEN: 'Bu isim odada kullanılıyor. Başka bir isim yaz.',
  ROOM_NOT_FOUND: 'Bu kodla açık oda yok. Kodu oda sahibinden kontrol et.',
  ROOM_FULL: 'Oda dolu. Oda sahibi takım moduna geçerse katılabilirsin.',
  MATCH_RUNNING: 'Maç başlamış. Bitince tekrar dene.',
  SESSION_EXPIRED: 'Bağlantın uzun süre koptuğu için odadan çıkarıldın. Kodla yeniden katıl.',
  NOT_IN_ROOM: 'Artık bu odada değilsin. Kodla yeniden katıl.',
  NOT_HOST: 'Bunu yalnızca oda sahibi yapabilir.',
  WRONG_PHASE: 'Maçın bu aşamasında yapılamaz.',
  TOO_MANY_PLAYERS: '1v1 için odada en fazla iki kişi olmalı.',
  TEAM_FULL: `Bu takım dolu. Bir takımda en fazla ${TEAM_SIZE} kişi olur.`,
  NO_AMMO: 'Mermi bitti. Şarjör değiştir.',
  NOT_OWNED: 'Bu sende yok. Maç başında marketten alınır.',
  NOT_ENOUGH_MONEY: 'Paran buna yetmiyor.',
  SERVER_FULL: 'Boş oda kodu kalmadı. Birazdan tekrar dene.',
  INTERNAL: 'Sunucuda hata oluştu. Tekrar dene.',
  TIMEOUT: 'Sunucu yanıt vermedi. İnternet bağlantını kontrol edip tekrar dene.',
};
