import { beforeEach, describe, expect, it, vi } from 'vitest';

type FakeHowl = {
  options: { src: string[]; loop: boolean; html5: boolean; mute: boolean; volume: number };
  play: ReturnType<typeof vi.fn>;
  mute: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  volume: ReturnType<typeof vi.fn>;
  playing: ReturnType<typeof vi.fn>;
  unload: ReturnType<typeof vi.fn>;
};
const howls: FakeHowl[] = [];

vi.mock('howler', () => ({
  Howl: vi.fn(function (this: FakeHowl, options: FakeHowl['options']) {
    this.options = options;
    this.play = vi.fn();
    this.mute = vi.fn();
    this.pause = vi.fn();
    this.volume = vi.fn();
    this.playing = vi.fn(() => false);
    this.unload = vi.fn();
    howls.push(this);
  }),
}));

const { createSoundPlayer } = await import('./soundPlayer');

describe('createSoundPlayer', () => {
  beforeEach(() => {
    howls.length = 0;
  });

  it('loads a file on first use and reuses it', () => {
    const player = createSoundPlayer(() => 0);
    player.play('coins');
    player.play('coins');
    expect(howls).toHaveLength(1);
    expect(howls[0]?.options).toMatchObject({
      src: ['/assets/audio/world/coins.ogg'],
      loop: false,
    });
    expect(howls[0]?.play).toHaveBeenCalledTimes(2);
  });

  it('picks a random variant', () => {
    createSoundPlayer(() => 0.99).play('swordSwing');
    expect(howls[0]?.options.src).toEqual(['/assets/audio/combat/swing-03.ogg']);
  });

  it('streams the loops and does not start them twice', () => {
    const player = createSoundPlayer();
    player.playLoop('forestTheme');
    expect(howls[0]?.options).toMatchObject({ loop: true, html5: true });
    howls[0]?.playing.mockReturnValue(true);
    player.playLoop('forestTheme');
    expect(howls[0]?.play).toHaveBeenCalledTimes(1);
  });

  it('starts, turns and pauses a loop by its level', () => {
    const player = createSoundPlayer();
    player.setLevel('riverAmbient', 0);
    expect(howls).toHaveLength(0);
    player.setLevel('riverAmbient', 0.1);
    player.setLevel('riverAmbient', 0.5);
    // Short loops are kept in memory: a streamed one would have a gap.
    expect(howls[0]?.options).toMatchObject({ loop: true, html5: false });
    expect(howls[0]?.play).toHaveBeenCalledTimes(1);
    expect(howls[0]?.volume).toHaveBeenLastCalledWith(0.1);
    player.setLevel('riverAmbient', 0);
    expect(howls[0]?.pause).toHaveBeenCalledTimes(1);
    player.setLevel('riverAmbient', 0.2);
    expect(howls[0]?.play).toHaveBeenCalledTimes(2);
  });

  it('keeps the ambience quiet while the sounds are off', () => {
    const player = createSoundPlayer();
    player.setMuted('sfx', true);
    player.setLevel('nightAmbient', 1);
    expect(howls[0]?.options.mute).toBe(true);
    player.setMuted('sfx', false);
    expect(howls[0]?.mute).toHaveBeenLastCalledWith(false);
  });

  it('mutes a category, now and for later sounds', () => {
    const player = createSoundPlayer();
    player.playLoop('forestTheme');
    player.setMuted('music', true);
    expect(howls[0]?.mute).toHaveBeenCalledWith(true);
    player.setMuted('sfx', true);
    player.play('coins');
    expect(howls).toHaveLength(1);
  });
});
