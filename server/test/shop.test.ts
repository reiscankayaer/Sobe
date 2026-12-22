import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ECONOMY, GAME, MEDKIT, WEAPONS } from '@lasertag/shared';
import { Room } from '../src/room.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const START = ECONOMY.defaultStartMoney;

function duel() {
  const room = new Room('1234', 'duel', { onChange: () => {}, onKill: () => {}, onEmpty: () => {} });
  const [ada, can] = [room.join('Ada', 's1'), room.join('Can', 's2')];
  for (const p of [ada, can]) room.setColor(p.id, { h: 0, s: 1, v: 1 });
  const prep = () => [ada, can].forEach((p) => room.setReady(p.id, true));
  return { room, ada, can, prep };
}

it('başlangıç parasını yalnızca oda sahibi değiştirir; hazır durumu sıfırlanır', () => {
  const { room, ada, can } = duel();
  expect(ada.money).toBe(START);
  expect(() => room.setStartMoney(can.id, 6_000)).toThrow('NOT_HOST');
  room.setReady(can.id, true);
  room.setStartMoney(ada.id, 800);
  expect(can).toMatchObject({ money: 800, ready: false });
});

it('mağaza hayattaki oyuncuya maçta kapalıdır', () => {
  const { room, ada, prep } = duel();
  expect(() => room.buy(ada.id, 'rifle')).toThrow('WRONG_PHASE');
  prep();
  room.buy(ada.id, 'rifle');
  vi.advanceTimersByTime(GAME.prepMs);
  expect(room.phase).toBe('playing');
  expect(() => room.buy(ada.id, 'medkit')).toThrow('WRONG_PHASE');
  expect(() => room.sell(ada.id, 'rifle')).toThrow('WRONG_PHASE');
});

it('elenen oyuncu beklerken alışveriş yapar; doğunca mağaza kapanır, harcanan kazanç taşınmaz', () => {
  const { room, ada, can, prep } = duel();
  prep();
  vi.advanceTimersByTime(GAME.prepMs);
  for (let i = 0; i < 3; i++) {
    vi.advanceTimersByTime(WEAPONS.pistol.fireCooldownMs);
    room.fire(ada.id, { targetId: can.id, zone: 'head' });
  }
  expect(() => room.buy(ada.id, 'rifle')).toThrow('WRONG_PHASE');
  room.buy(can.id, 'sniper');
  room.setWeapon(can.id, 'sniper');
  const left = START + ECONOMY.death - WEAPONS.sniper.price;
  expect(can).toMatchObject({ money: left, weapon: 'sniper' });
  vi.advanceTimersByTime(GAME.respawnMs);
  expect(can).toMatchObject({ hp: GAME.maxHp, weapon: 'sniper', owned: ['sniper', 'pistol'] });
  expect(() => room.buy(can.id, 'medkit')).toThrow('WRONG_PHASE');
  vi.advanceTimersByTime(GAME.matchMs);
  room.reset(ada.id);
  prep();
  expect(can.money).toBe(START + Math.min(left, ECONOMY.death));
});

it('yeni ana silah eskisini geri verir; parası yetmeyen alamaz', () => {
  const { room, ada, prep } = duel();
  prep();
  expect(() => room.buy(ada.id, 'heavy')).toThrow('NOT_ENOUGH_MONEY');
  room.buy(ada.id, 'rifle');
  room.setWeapon(ada.id, 'rifle');
  // Kalan para tek başına yetmez; geri verilen silahla yeter.
  room.buy(ada.id, 'sniper');
  expect(ada).toMatchObject({ money: START - WEAPONS.sniper.price, owned: ['sniper', 'pistol'], weapon: 'pistol' });
  expect(() => room.buy(ada.id, 'medkit')).toThrow('NOT_ENOUGH_MONEY');
  expect(() => room.sell(ada.id, 'pistol')).toThrow('NOT_OWNED');
  room.sell(ada.id, 'sniper');
  expect(ada).toMatchObject({ money: START, owned: ['pistol'] });
});

it('tek sağlık kiti alınır ve geri verilebilir', () => {
  const { room, ada, prep } = duel();
  prep();
  room.buy(ada.id, 'medkit');
  expect(ada).toMatchObject({ medkits: 1, money: START - MEDKIT.price });
  expect(() => room.buy(ada.id, 'medkit')).toThrow('INVALID_INPUT');
  room.sell(ada.id, 'medkit');
  expect(ada).toMatchObject({ medkits: 0, money: START });
});

it('vuran da ölen de para kazanır; kazanç sonraki maça taşınır, silahlar sıfırlanır', () => {
  const { room, ada, can, prep } = duel();
  prep();
  room.buy(can.id, 'rifle');
  vi.advanceTimersByTime(GAME.prepMs);
  for (let i = 0; i < 3; i++) {
    vi.advanceTimersByTime(WEAPONS.pistol.fireCooldownMs);
    room.fire(ada.id, { targetId: can.id, zone: 'head' });
  }
  expect(ada.money).toBe(START + ECONOMY.kill);
  expect(can.owned).toContain('rifle');
  vi.advanceTimersByTime(GAME.matchMs);
  room.reset(ada.id);
  prep();
  expect(ada).toMatchObject({ money: START + ECONOMY.kill, owned: ['pistol'] });
  expect(can).toMatchObject({ money: START + ECONOMY.death, owned: ['pistol'], weapon: 'pistol' });
});
