"""Procedural background-music beds, one per mood. Pure numpy, deterministic (fixed seeds).

Every track is a seamless loop: the song buffer is circular, so notes, echoes and reverb tails that
run past the end wrap around to the start, and all LFOs complete a whole number of cycles. The mix
is tuned to sit under a voiceover: soft attacks, low-passed pads, a gentle dip around 2.8 kHz where
speech intelligibility lives, about -20 LUFS integrated with peaks at or below -4 dBFS.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field

import numpy as np

from . import dsp
from .dsp import SR, db, midi_hz, note, notes, pan
from .instruments import boom, drum, pluck, swell

TARGET_LUFS = -20.0
CEILING_DB = -4.0


@dataclass(frozen=True)
class Pad:
    shape: str = "saw"
    fc_dark: float = 700.0
    fc_bright: float = 2200.0
    lfo_cycles: int = 2
    lfo_phase: float = 0.0
    attack: float = 1.2
    release: float = 1.8
    detune: float = 8.0  # cents, outermost voices
    voices: int = 3
    width: float = 0.7
    vibrato: float = 0.0  # cents
    slope: int = 2  # filter order baked into the wavetables: 1 = 6 dB/oct (open), 2 = 12 dB/oct (warm)


class Song:
    def __init__(self, bpm: float, bars: int, seed: int, max_seconds: float | None = None, beats_per_bar: int = 4):
        self.bpm = bpm
        self.bpb = beats_per_bar
        self.beat_s = 60.0 / bpm
        self.bar_s = self.beat_s * beats_per_bar
        if max_seconds is not None:
            bars = max(1, min(bars, math.ceil(max_seconds / self.bar_s)))
        self.bars = bars
        # Snap the loop to an FFT-friendly length (factors 2, 3, 5, 7, 11 only). The tempo moves by
        # well under 0.1%, which nobody can hear, and every circular FFT gets several times faster.
        self.n = fft_friendly(int(round(bars * self.bar_s * SR)))
        self.bar_s = self.n / (bars * SR)
        self.beat_s = self.bar_s / beats_per_bar
        self.seconds = self.n / SR
        self.rng = np.random.default_rng(seed)
        self.seed = seed
        self.buses: dict[str, np.ndarray] = {}
        self.params: dict[str, tuple[float, float]] = {}
        self.reverb = (2.6, 0.9)  # rt60 low / high seconds

    # ---------------------------------------------------------------- plumbing

    def bus(self, name: str, gain_db: float = 0.0, reverb: float = 0.2) -> None:
        self.buses[name] = np.zeros((2, self.n), dtype=np.float32)
        self.params[name] = (gain_db, reverb)

    def time(self, bar: float, beat: float = 0.0) -> float:
        return (bar * self.bpb + beat) * self.beat_s

    def add(self, name: str, t: float, sig: np.ndarray, gain: float = 1.0, pos: float = 0.0) -> None:
        """Mix a mono (panned) or stereo signal into a bus at time t, wrapping around the loop end."""
        if sig.ndim == 1:
            sig = pan(sig, pos)
        if gain != 1.0:
            sig = sig * np.float32(gain)
        buf = self.buses[name]
        if sig.shape[-1] > self.n:  # longer than the loop itself (short renders): fold it onto one period
            reps = -(-sig.shape[-1] // self.n)
            padded = np.zeros((2, reps * self.n), dtype=np.float32)
            padded[:, : sig.shape[-1]] = sig
            sig = padded.reshape(2, reps, self.n).sum(axis=1)
        length = sig.shape[-1]
        start = int(round(t * SR)) % self.n
        first = min(length, self.n - start)
        buf[:, start : start + first] += sig[:, :first]
        if first < length:
            buf[:, : length - first] += sig[:, first:length]

    def lfo(self, t: np.ndarray, cycles: int, phase: float = 0.0) -> np.ndarray:
        """0..1 cosine LFO that completes `cycles` whole cycles over the loop."""
        return (0.5 - 0.5 * np.cos(2 * np.pi * (cycles * t / self.seconds + phase))).astype(np.float32)

    def gate(self, start_bar: float, end_bar: float | None = None) -> np.ndarray:
        """Per-sample 0/1 mask (smoothed) that is 1 between two bar positions."""
        t = np.arange(self.n) / SR
        a, b = self.time(start_bar), self.time(end_bar if end_bar is not None else self.bars)
        return (dsp.smoothstep((t - a) / 0.05) * (1 - dsp.smoothstep((t - b) / 0.05))).astype(np.float32)

    def pump(self, name: str, depth: float, tau: float = 0.13, from_bar: float = 0.0) -> None:
        """Sidechain-style ducking on every beat (bars >= from_bar)."""
        t = np.arange(self.n) / SR
        ph = np.mod(t, self.beat_s)
        duck = depth * dsp.smoothstep(ph / 0.008) * np.exp(-ph / tau)
        if from_bar > 0:
            duck *= self.gate(from_bar)
        self.buses[name] *= (1.0 - duck).astype(np.float32)

    def echo(self, name: str, beats: float, feedback: float, taps: int, cutoff: float = 3500.0) -> None:
        x = self.buses[name]
        e = dsp.echo_circular(x, int(round(beats * self.beat_s * SR)), feedback, taps)
        self.buses[name] = x + dsp.spectral(e, lambda f: dsp.lp(f, cutoff, 2) * dsp.hp(f, 200.0, 1))

    def eq(self, name: str, curve: Callable[[np.ndarray], np.ndarray]) -> None:
        self.buses[name] = dsp.spectral(self.buses[name], curve)

    # ---------------------------------------------------------------- instruments

    def pad(self, name: str, t0: float, dur: float, midis: list[int], p: Pad, gain: float = 1.0) -> None:
        n = int((dur + p.release) * SR)
        t_global = t0 + np.arange(n) / SR
        bright = self.lfo(t_global, p.lfo_cycles, p.lfo_phase)
        env = dsp.ar_env(n, p.attack, max(dur - p.attack, 0.0), p.release)
        out = np.zeros((2, n), dtype=np.float32)
        tl = np.arange(n) / SR
        for midi in midis:
            f = midi_hz(midi)
            t_dark = dsp.wavetable(p.shape, round(f, 1), p.fc_dark, p.slope)
            t_bright = dsp.wavetable(p.shape, round(f, 1), p.fc_bright, p.slope)
            for v in range(p.voices):
                spread = (2 * v / (p.voices - 1) - 1) if p.voices > 1 else 0.0
                cents = spread * p.detune + self.rng.uniform(-1.5, 1.5)
                fv = f * 2 ** (cents / 1200)
                if p.vibrato:
                    rate = self.rng.uniform(0.15, 0.3)
                    freq = fv * 2 ** (p.vibrato * np.sin(2 * np.pi * rate * tl + self.rng.uniform(0, 6.28)) / 1200)
                else:
                    freq = fv
                ph = self.rng.random()
                dark = dsp.osc(t_dark, freq, n, ph)
                sig = dark + bright * (dsp.osc(t_bright, freq, n, ph) - dark)
                out += pan(sig, spread * p.width)
        out *= env * np.float32(gain / (len(midis) * math.sqrt(p.voices)))
        self.add(name, t0, out)

    def sub(self, name: str, t0: float, dur: float, midi: int, gain: float = 1.0, attack: float = 0.05, release: float = 0.3, drive: float = 1.8) -> None:
        n = int((dur + release) * SR)
        t = np.arange(n) / SR
        s = np.tanh(drive * np.sin(2 * np.pi * midi_hz(midi) * t)) / np.tanh(drive)
        env = dsp.ar_env(n, attack, max(dur - attack, 0.0), release)
        self.add(name, t0, (s * env).astype(np.float32), gain)

    def bass(self, name: str, t0: float, dur: float, midi: int, gain: float = 1.0, fc: float = 450.0, decay: float = 0.18, sustain: float = 0.45) -> None:
        """Short saw note (cello/synth ostinato)."""
        rel = 0.06
        n = int((dur + rel) * SR)
        t = np.arange(n) / SR
        f = midi_hz(midi)
        table = dsp.wavetable("saw", round(f, 1), round(fc / 25.0) * 25.0)
        sig = 0.5 * (dsp.osc(table, f * 2 ** (5 / 1200), n, 0.1) + dsp.osc(table, f * 2 ** (-5 / 1200), n, 0.6))
        env = dsp.smoothstep(t / 0.006) * (sustain + (1 - sustain) * np.exp(-t / decay))
        env *= 1 - dsp.smoothstep((t - dur) / rel)
        self.add(name, t0, (sig * env).astype(np.float32), gain)

    def hit(self, name: str, t: float, sample: np.ndarray, gain: float = 1.0, pos: float = 0.0, humanize: float = 0.003) -> None:
        jitter = self.rng.normal(0.0, humanize) if humanize else 0.0
        vary = db(self.rng.uniform(-1.2, 1.2))
        self.add(name, t + jitter, sample, gain * vary, pos)

    def arp(
        self,
        name: str,
        kind: str,
        bar: int,
        n_bars: int,
        tones: list[int],
        pattern: list[int | None],
        step: float = 0.5,
        gain: float = 1.0,
        density: float = 1.0,
        accents: list[float] | None = None,
        swing: float = 0.0,
        spread: float = 0.3,
        humanize: float = 0.004,
    ) -> None:
        steps = int(round(n_bars * self.bpb / step))
        for i in range(steps):
            roll = self.rng.random()
            idx = pattern[i % len(pattern)]
            if idx is None or roll > density:
                continue
            beat = i * step + (swing * step if i % 2 == 1 else 0.0)
            vel = accents[i % len(accents)] if accents else 1.0
            pos = spread * (1 if i % 2 else -1)
            self.hit(name, self.time(bar, beat), pluck(kind, tones[idx % len(tones)]), gain * vel, pos, humanize)

    def air(self, name: str, lo: float, hi: float, cycles: int = 3, gain: float = 1.0) -> None:
        t = np.arange(self.n) / SR
        chans = []
        for ch in range(2):
            noise = dsp.pink(self.rng, self.n)
            noise = dsp.spectral(noise, lambda f: dsp.bp_gain(f, lo, hi))
            chans.append(noise * (0.35 + 0.65 * self.lfo(t, cycles, 0.25 * ch)))
        self.buses[name] += np.stack(chans).astype(np.float32) * np.float32(gain * 0.2)

    # ---------------------------------------------------------------- mastering

    def master(self) -> np.ndarray:
        mix = np.zeros((2, self.n), dtype=np.float32)
        send = np.zeros((2, self.n), dtype=np.float32)
        for name, buf in self.buses.items():
            gain_db, rev = self.params[name]
            g = np.float32(db(gain_db))
            mix += buf * g
            if rev > 0:
                send += buf * (g * np.float32(rev))
        ir = dsp.reverb_ir(3.5, self.reverb[0], self.reverb[1], seed=self.seed + 1)
        mix += dsp.convolve_circular(send, ir)
        mix = dsp.spectral(
            mix,
            lambda f: dsp.hp(f, 32.0, 2) * dsp.bell(f, 320.0, -1.5, 1.2) * dsp.bell(f, 2800.0, -3.0, 1.0),
        )
        for _ in range(3):
            mix *= np.float32(db(TARGET_LUFS - dsp.integrated_loudness(mix)))
            mix = dsp.limit_circular(mix, CEILING_DB)
        return mix


def _is_smooth(n: int) -> bool:
    for p in (2, 3, 5, 7, 11):
        while n % p == 0:
            n //= p
    return n == 1


def fft_friendly(n: int) -> int:
    """Nearest 11-smooth integer to n (pocketfft's fast radices)."""
    for k in range(n):
        for c in (n + k, n - k):
            if c > 0 and _is_smooth(c) and c % 2 == 0:
                return c
    return n


def changes(song: Song, prog: list[tuple[list[int], int, int]]) -> Iterator[tuple[int, int, list[int], int]]:
    """Cycle a progression of (pad voicing, bass note, length in bars) over the whole song."""
    bar, i = 0, 0
    while bar < song.bars:
        chord, root, nb = prog[i % len(prog)]
        nb = min(nb, song.bars - bar)
        yield bar, nb, chord, root
        bar += nb
        i += 1


def ext(chord: list[int], octaves: int = 2) -> list[int]:
    base = sorted(chord)
    return [m + 12 * o for o in range(octaves) for m in base]


# ======================================================================== arrangements


def mysterious(s: Song) -> None:
    s.reverb = (3.4, 1.7)
    s.bus("pad", 0, 0.45)
    s.bus("sub", -11, 0.0)
    s.bus("bells", -8, 0.55)
    s.bus("air", -3, 0.4)
    s.bus("drums", -9, 0.7)
    s.bus("fx", -20, 0.5)
    pad = Pad(shape="warm", fc_dark=700, fc_bright=2400, lfo_cycles=3, attack=2.2, release=2.6, detune=9, vibrato=4, slope=1)
    prog = [
        (notes("D3 A3 E4 F4"), note("D2"), 2),
        (notes("Bb2 F3 A3 E4"), note("Bb1"), 2),
        (notes("G3 Bb3 D4 A4"), note("G1"), 2),
        (notes("E3 A3 D4 G4"), note("A1"), 1),
        (notes("C#3 E3 A3 E4"), note("A1"), 1),
    ]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.sub("sub", t0, dur, root, attack=0.8, release=1.0)
        density = 0.45 if bar < 8 else 0.7
        s.arp("bells", "bell", bar, nb, ext([m + 12 for m in chord]), [0, 3, 2, 5, 4, 2, 6, 3], step=0.5, density=density, spread=0.45)
    s.echo("bells", 0.75, 0.38, 5, cutoff=2800)
    for bar in sorted({0, *range(8, s.bars, 4)}):
        s.hit("drums", s.time(bar), drum("tom", 0, 55.0), 1.0 if bar else 0.7)
        if bar >= 8:
            s.hit("drums", s.time(bar, 2.5), drum("tom", 1, 62.0), 0.45, pos=0.3)
    for bar in (8, 16, s.bars):
        if bar <= s.bars and bar >= 2:
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 1, 800.0, 6000.0))
    s.air("air", 400.0, 4000.0, cycles=4)


def epic_dark(s: Song) -> None:
    s.reverb = (2.8, 1.4)
    s.bus("pad", 0, 0.35)
    s.bus("choir", -7, 0.55)
    s.bus("ost", 0, 0.18)
    s.bus("sub", -11, 0.0)
    s.bus("drums", -4, 0.28)
    s.bus("fx", -12, 0.45)
    pad = Pad(shape="saw", fc_dark=750, fc_bright=2600, lfo_cycles=4, attack=0.7, release=1.2, detune=10, slope=1)
    choir = Pad(shape="tri", fc_dark=1800, fc_bright=3500, lfo_cycles=2, attack=1.4, release=1.6, detune=12, vibrato=7)
    prog = [
        (notes("C3 G3 C4 Eb4"), note("C2"), 2),
        (notes("Eb3 Ab3 C4 Eb4"), note("Ab1"), 2),
        (notes("F3 Ab3 C4 F4"), note("F1"), 2),
        (notes("D3 G3 B3 D4"), note("G1"), 2),
    ]
    ost_pattern = [0, 0, 12, 0, 0, 12, 0, 7]
    ost_acc = [1.0, 0.55, 0.7, 0.85, 0.55, 0.7, 0.9, 0.6]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.sub("sub", t0, dur, root, attack=0.1, release=0.6)
        if bar >= 16:
            s.pad("choir", t0, dur, [m + 12 for m in chord[1:]], choir)
        for i in range(int(nb * 8)):
            m = root + 12 + ost_pattern[i % 8]
            s.bass("ost", s.time(bar, i * 0.5), s.beat_s * 0.42, m, ost_acc[i % 8], fc=380 + 420 * ost_acc[i % 8])
    s.eq("choir", lambda f: dsp.bell(f, 700.0, 6.0, 0.5) * dsp.bell(f, 1150.0, 4.0, 0.5) * dsp.lp(f, 2800.0, 2))
    low, mid = drum("tom", 0, 58.0), drum("tom", 1, 82.0)
    for bar in range(s.bars):
        if bar < 8:
            if bar % 2 == 0:
                s.hit("drums", s.time(bar), low, 0.9)
            continue
        for beat, smp, vel, pos in ((0, low, 1.0, 0), (1.5, mid, 0.5, -0.25), (2, low, 0.8, 0), (3, mid, 0.6, 0.25), (3.5, mid, 0.45, -0.25)):
            s.hit("drums", s.time(bar, beat), smp, vel, pos)
        if bar % 8 == 7:
            for k in range(4):
                s.hit("drums", s.time(bar, 3 + k * 0.25), mid, 0.35 + 0.12 * k, 0.3 * (-1) ** k)
    for bar in (0, 16):
        if bar < s.bars:
            s.hit("drums", s.time(bar), boom(0), 0.9, humanize=0)
    for bar in (16, s.bars):
        if 2 <= bar <= s.bars:
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 2))


def uplifting(s: Song) -> None:
    s.reverb = (2.0, 1.0)
    s.bus("pad", -1, 0.3)
    s.bus("pluck", -6, 0.3)
    s.bus("bell", -11, 0.4)
    s.bus("bass", -2, 0.02)
    s.bus("kick", -8, 0.05)
    s.bus("perc", -7, 0.12)
    s.bus("fx", -16, 0.3)
    pad = Pad(shape="saw", fc_dark=1300, fc_bright=3800, lfo_cycles=4, attack=0.25, release=0.7, detune=12)
    prog = [
        (notes("G3 B3 D4 A4"), note("G2"), 1),
        (notes("F#3 A3 D4 E4"), note("D2"), 1),
        (notes("E3 B3 D4 G4"), note("E2"), 1),
        (notes("E3 C4 D4 G4"), note("C2"), 1),
    ]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.arp("pluck", "harp", bar, nb, ext(chord), [0, 1, 2, 3, 4, 3, 2, 1], step=0.5, accents=[1, 0.7, 0.85, 0.7], spread=0.35)
        for i in range(int(nb * 8)):
            s.bass("bass", s.time(bar, i * 0.5), s.beat_s * 0.4, root, 1.0 if i % 2 == 0 else 0.75, fc=320, decay=0.12, sustain=0.35)
        if bar >= 16:
            s.arp("bell", "bell", bar, nb, ext(chord, 3)[4:], [3, 1, 2, 0], step=1.0, density=0.6, spread=0.5)
    s.pump("pad", 0.35, from_bar=8)
    s.pump("bass", 0.5, from_bar=8)
    kick, clap, shaker, hat = drum("kick"), drum("clap"), [drum("shaker", v) for v in range(3)], drum("hat")
    for bar in range(8, s.bars):
        for beat in range(4):
            s.hit("kick", s.time(bar, beat), kick, 1.0, humanize=0)
            if bar >= 16 and beat in (1, 3):
                s.hit("perc", s.time(bar, beat), clap, 0.6, 0.1)
            if bar >= 16:
                s.hit("perc", s.time(bar, beat + 0.5), hat, 0.35, 0.3)
        for i in range(16):
            s.hit("perc", s.time(bar, i * 0.25), shaker[i % 3], (0.5, 0.25, 0.8, 0.3)[i % 4], 0.4)
    for bar in (8, 16, s.bars):
        if 2 <= bar <= s.bars:
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 3))


def calm(s: Song) -> None:
    s.reverb = (3.0, 1.5)
    s.bus("pad", 0, 0.4)
    s.bus("piano", -3, 0.38)
    s.bus("sub", -15, 0.0)
    s.bus("bell", -9, 0.5)
    s.bus("air", -6, 0.3)
    pad = Pad(shape="warm", fc_dark=800, fc_bright=2000, lfo_cycles=2, attack=2.0, release=2.6, detune=6, vibrato=3, slope=1)
    prog = [
        (notes("F3 C4 E4 G4"), note("F2"), 1),
        (notes("E3 C4 D4 G4"), note("C2"), 1),
        (notes("D3 A3 C4 E4"), note("D2"), 1),
        (notes("Bb2 F3 A3 D4"), note("Bb1"), 1),
    ]
    sparse = [(0.0, 0), (2.0, 2)]
    full = [(0.0, 0), (1.0, 2), (1.5, 3), (2.5, 4), (3.0, 3)]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.sub("sub", t0, dur, root, attack=0.6, release=1.2)
        tones = [root + 12] + ext(chord)
        for beat, idx in sparse if bar < 4 else full:
            vel = 1.0 if beat == 0 else s.rng.uniform(0.55, 0.8)
            s.hit("piano", s.time(bar, beat), pluck("piano", tones[idx]), vel, pos=-0.2 + 0.1 * idx, humanize=0.008)
        if bar >= 10:
            s.arp("bell", "bell", bar, nb, ext(chord, 3)[4:], [2, None, 3, None], step=1.0, density=0.45, spread=0.5)
    s.echo("bell", 1.5, 0.35, 4, cutoff=2500)
    s.air("air", 600.0, 5000.0, cycles=2)


def tense(s: Song) -> None:
    s.reverb = (2.4, 1.2)
    s.bus("pad", 0, 0.35)
    s.bus("bass", -1, 0.05)
    s.bus("sub", -14, 0.0)
    s.bus("ticks", -4, 0.15)
    s.bus("drums", -6, 0.25)
    s.bus("high", -16, 0.5)
    s.bus("fx", -13, 0.4)
    pad = Pad(shape="saw", fc_dark=650, fc_bright=2200, lfo_cycles=4, attack=1.5, release=2.0, detune=14)
    high = Pad(shape="tri", fc_dark=3000, fc_bright=4000, lfo_cycles=1, attack=2.5, release=2.0, detune=4, voices=2, vibrato=6)
    prog = [
        (notes("E3 B3 E4 F#4"), note("E1"), 2),
        (notes("F3 A3 C4 E4"), note("E1"), 2),
        (notes("E3 B3 C4 E4"), note("E1"), 2),
        (notes("D3 A3 D4 F#4"), note("E1"), 2),
    ]
    tops = [note("B5"), note("C6"), note("B5"), note("A5")]
    for k, (bar, nb, chord, root) in enumerate(changes(s, prog)):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.sub("sub", t0, dur, root, attack=0.5, release=0.8)
        if bar >= 16:
            s.pad("high", t0, dur, [tops[k % 4]], high)
    t = np.arange(16) * 0.25
    for bar in range(s.bars):
        for i, beat in enumerate(t):
            acc = (1.0, 0.45, 0.65, 0.45)[i % 4]
            cutoff = 300 + 900 * float(s.lfo(np.array([s.time(bar, beat)]), 2)[0])
            s.bass("bass", s.time(bar, beat), s.beat_s * 0.2, note("E2"), acc, fc=cutoff, decay=0.06, sustain=0.2)
        for i in range(8):
            s.hit("ticks", s.time(bar, i * 0.5), drum("tick", 0, 2200.0 if i % 2 == 0 else 1700.0), 0.9 if i % 2 == 0 else 0.6, 0.35)
    lub, dub = drum("tom", 0, 52.0), drum("kick")
    for bar in range(8, s.bars):
        s.hit("drums", s.time(bar), lub, 1.0)
        s.hit("drums", s.time(bar, 0.4), dub, 0.55)
    for bar in (8, 16, 24, s.bars):
        if 2 <= bar <= s.bars:
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 4, 1200.0, 9000.0))


def playful(s: Song) -> None:
    s.reverb = (1.6, 0.8)
    s.bus("mallet", -3, 0.22)
    s.bus("pizz", -4, 0.12)
    s.bus("pad", -10, 0.3)
    s.bus("kick", -11, 0.05)
    s.bus("perc", -6, 0.12)
    s.bus("bell", -11, 0.35)
    pad = Pad(shape="tri", fc_dark=1500, fc_bright=3500, lfo_cycles=3, attack=0.2, release=0.5, detune=8)
    prog = [
        (notes("C4 E4 G4 C5"), note("C2"), 1),
        (notes("C4 E4 A4 C5"), note("A1"), 1),
        (notes("D4 F4 A4 D5"), note("D2"), 1),
        (notes("D4 F4 G4 B4"), note("G1"), 1),
    ]
    motif_a = [(0.0, 4), (0.5, 2), (1.5, 3), (2.0, 5), (3.0, 4), (3.5, 2)]
    motif_b = [(0.0, 5), (1.0, 3), (1.5, 4), (2.5, 6), (3.0, 5)]
    swing = 0.08
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, [m - 12 for m in chord], pad)
        tones = ext(chord)
        for beat, idx in motif_a if bar % 2 == 0 else motif_b:
            b = beat + (swing if beat % 1 == 0.5 else 0.0)
            s.hit("mallet", s.time(bar, b), pluck("mallet", tones[idx]), s.rng.uniform(0.75, 1.0), pos=-0.3 + 0.1 * idx)
        for beat, interval, vel in ((0, 0, 1.0), (2, 7, 0.8), (3.5 + swing, 12, 0.55)):
            s.hit("pizz", s.time(bar, beat), pluck("pizz", root + 12 + interval), vel)
        if bar >= 16 and bar % 2 == 1:
            s.hit("bell", s.time(bar, 3.5 + swing), pluck("bell", tones[-1] + 12), 0.8, 0.5)
    kick, snap, shaker = drum("kick"), drum("snap"), [drum("shaker", v) for v in range(3)]
    for bar in range(s.bars):
        if bar >= 4:
            for i in range(8):
                s.hit("perc", s.time(bar, i * 0.5 + (swing if i % 2 else 0.0)), shaker[i % 3], 0.7 if i % 2 else 0.45, 0.4)
        if bar >= 8:
            s.hit("kick", s.time(bar, 0), kick, 1.0, humanize=0)
            s.hit("kick", s.time(bar, 2), kick, 0.8, humanize=0)
            s.hit("perc", s.time(bar, 1), snap, 0.8, -0.15)
            s.hit("perc", s.time(bar, 3), snap, 0.8, -0.15)


def inspiring(s: Song) -> None:
    s.reverb = (2.8, 1.4)
    s.bus("piano", -2, 0.35)
    s.bus("pad", -3, 0.4)
    s.bus("strings", -9, 0.45)
    s.bus("sub", -13, 0.0)
    s.bus("kick", -9, 0.1)
    s.bus("perc", -9, 0.12)
    s.bus("bell", -11, 0.45)
    s.bus("fx", -16, 0.35)
    pad = Pad(shape="warm", fc_dark=1000, fc_bright=2800, lfo_cycles=2, attack=1.0, release=1.5, detune=8, slope=1)
    strings = Pad(shape="saw", fc_dark=1600, fc_bright=3800, lfo_cycles=2, lfo_phase=0.25, attack=0.9, release=1.1, detune=12, vibrato=6)
    prog = [
        (notes("D3 A3 D4 F#4"), note("D2"), 1),
        (notes("C#3 A3 C#4 E4"), note("A1"), 1),
        (notes("F#3 B3 D4 F#4"), note("B1"), 1),
        (notes("G3 B3 D4 F#4"), note("G1"), 1),
    ]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("pad", t0, dur, chord, pad)
        s.sub("sub", t0, dur, root, attack=0.2, release=0.6)
        tones = [root + 12] + sorted(chord) + [sorted(chord)[1] + 12, sorted(chord)[2] + 12]
        s.arp("piano", "piano", bar, nb, tones, [0, 2, 3, 4, 5, 4, 3, 2], step=0.5, accents=[1, 0.6, 0.75, 0.6, 0.85, 0.6, 0.75, 0.6], spread=0.25, humanize=0.006)
        if bar >= 16:
            s.pad("strings", t0, dur, [m + 12 for m in chord[1:]], strings)
        if bar >= 24:
            s.arp("bell", "bell", bar, nb, ext(chord, 3)[4:], [3, 1, 2, 0], step=1.0, density=0.6, spread=0.5)
    kick, shaker = drum("kick"), [drum("shaker", v) for v in range(3)]
    for bar in range(8, s.bars):
        s.hit("kick", s.time(bar, 0), kick, 1.0, humanize=0)
        s.hit("kick", s.time(bar, 2), kick, 0.75, humanize=0)
        if bar >= 16:
            for i in range(8):
                s.hit("perc", s.time(bar, i * 0.5), shaker[i % 3], 0.75 if i % 2 else 0.45, 0.35)
    for bar in (16, 24):
        if 2 <= bar <= s.bars:
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 5))


def dramatic(s: Song) -> None:
    s.reverb = (3.0, 1.5)
    s.bus("strings", 0, 0.45)
    s.bus("high", -8, 0.5)
    s.bus("ost", -1, 0.15)
    s.bus("piano", -4, 0.45)
    s.bus("sub", -12, 0.0)
    s.bus("drums", -5, 0.32)
    s.bus("fx", -12, 0.45)
    strings = Pad(shape="saw", fc_dark=1000, fc_bright=3000, lfo_cycles=3, attack=1.0, release=1.4, detune=12, vibrato=5, slope=1)
    high = Pad(shape="saw", fc_dark=2000, fc_bright=4000, lfo_cycles=2, attack=1.2, release=1.4, detune=14, vibrato=7)
    prog = [
        (notes("E3 A3 C4 E4"), note("A1"), 1),
        (notes("F3 A3 C4 F4"), note("F1"), 1),
        (notes("F3 A3 D4 F4"), note("D1"), 1),
        (notes("E3 G#3 B3 E4"), note("E1"), 1),
    ]
    ost_pattern = [0, 0, 12, 0, 0, 12, 0, 12]
    for bar, nb, chord, root in changes(s, prog):
        t0, dur = s.time(bar), nb * s.bar_s
        s.pad("strings", t0, dur, chord, strings)
        s.sub("sub", t0, dur, root, attack=0.15, release=0.6)
        s.hit("piano", t0, pluck("piano", root + 24), 1.0, -0.1)
        s.hit("piano", t0, pluck("piano", root + 36), 0.6, 0.1)
        s.hit("piano", s.time(bar, 2.5), pluck("piano", max(chord) + 12), 0.4, 0.3, humanize=0.01)
        if bar >= 4:
            for i in range(int(nb * 8)):
                acc = 1.0 if i % 4 == 0 else 0.6
                s.bass("ost", s.time(bar, i * 0.5), s.beat_s * 0.4, root + 12 + ost_pattern[i % 8], acc, fc=350 + 400 * acc)
        if bar >= 12:
            s.pad("high", t0, dur, [m + 12 for m in chord[1:]], high)
    low, mid = drum("tom", 2, 60.0), drum("tom", 3, 88.0)
    for bar in range(8, s.bars):
        s.hit("drums", s.time(bar, 0), low, 1.0)
        s.hit("drums", s.time(bar, 2), low, 0.7)
        s.hit("drums", s.time(bar, 3.5), mid, 0.45, 0.2)
        if bar % 4 == 3:
            for k in range(2):
                s.hit("drums", s.time(bar, 3 + k * 0.5), mid, 0.5 + 0.15 * k, -0.2)
    for bar in (8, 16):
        if bar < s.bars:
            s.hit("drums", s.time(bar), boom(1), 0.85, humanize=0)
            s.add("fx", s.time(bar) - s.bar_s, swell(round(s.bar_s, 3), 6))


# ======================================================================== registry


@dataclass(frozen=True)
class TrackDef:
    slug: str
    title: str
    bpm: float
    bars: int
    seed: int
    moods: list[str]
    arrange: Callable[[Song], None] = field(repr=False)

    @property
    def file(self) -> str:
        return f"{self.slug}.mp3"

    def duration(self) -> float:
        return round(Song(self.bpm, self.bars, self.seed).seconds, 3)


TRACKS: list[TrackDef] = [
    TrackDef("mysterious", "Hidden Chambers", 72, 24, 1101, [
        "mysterious", "mystery", "curious", "enigmatic", "intrigue", "secret", "unknown", "eerie",
        "suspense", "ambient", "documentary", "investigation", "dark", "space", "science",
    ], mysterious),
    TrackDef("epic-dark", "Iron Requiem", 90, 32, 2202, [
        "epic-dark", "epic", "dark", "dramatic", "intense", "powerful", "cinematic", "war", "battle",
        "ominous", "heavy", "history", "empire", "trailer", "action",
    ], epic_dark),
    TrackDef("uplifting", "Bright Horizon", 110, 32, 3303, [
        "uplifting", "happy", "positive", "bright", "optimistic", "upbeat", "hopeful", "motivational",
        "cheerful", "energetic", "corporate", "tech", "summer", "success",
    ], uplifting),
    TrackDef("calm", "Still Water", 64, 20, 4404, [
        "calm", "relaxing", "peaceful", "chill", "soft", "gentle", "meditative", "serene", "dreamy",
        "ambient", "minimal", "neutral", "lofi", "nature", "reflective", "sleep",
    ], calm),
    TrackDef("tense", "Countdown", 100, 32, 5505, [
        "tense", "suspense", "suspenseful", "thriller", "anxious", "urgent", "crime", "danger",
        "nervous", "countdown", "investigation", "mystery", "dark", "horror", "true-crime",
    ], tense),
    TrackDef("playful", "Paper Kites", 120, 36, 6606, [
        "playful", "fun", "quirky", "whimsical", "light", "lighthearted", "cute", "funny", "kids",
        "bouncy", "cheerful", "happy", "comedy", "facts", "cartoon",
    ], playful),
    TrackDef("inspiring", "First Light", 96, 32, 7707, [
        "inspiring", "inspirational", "hopeful", "emotional", "motivational", "heartfelt", "warm",
        "cinematic", "achievement", "success", "uplifting", "piano", "story", "biography",
    ], inspiring),
    TrackDef("dramatic", "Fallen Empire", 80, 24, 8808, [
        "dramatic", "emotional", "serious", "sad", "tragic", "intense", "cinematic", "epic",
        "melancholic", "somber", "history", "dark", "storytelling", "news",
    ], dramatic),
]

TRACKS_BY_SLUG = {t.slug: t for t in TRACKS}


def render(slug: str, max_seconds: float | None = None) -> np.ndarray:
    """Render one mood's loop as float32 (2, n) at 44.1 kHz. max_seconds renders a short excerpt."""
    track = TRACKS_BY_SLUG[slug]
    song = Song(track.bpm, track.bars, track.seed, max_seconds=max_seconds)
    track.arrange(song)
    return song.master()
