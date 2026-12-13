"""Transition sound effects: whoosh, pop, hit, riser, click. 44.1 kHz stereo, peak -6 dBFS.

`align_end` marks effects whose *end* is the musical moment (the riser): the engine places the
end of the file at the scene start instead of its beginning.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np

from . import dsp
from .dsp import SR, smoothstep
from .instruments import seed_of

PEAK_DB = -6.0


def _normalize(x: np.ndarray, peak_db: float = PEAK_DB) -> np.ndarray:
    return (x * (dsp.db(peak_db) / (np.max(np.abs(x)) + 1e-12))).astype(np.float32)


def whoosh() -> np.ndarray:
    """~0.6 s: pink noise through a band-pass that sweeps up then settles, panning left to right."""
    length, peak_at = 0.6, 0.55
    n = int(length * SR)
    rng = np.random.default_rng(seed_of("sfx", "whoosh"))
    t = np.arange(n) / SR
    rise = smoothstep(t / (peak_at * length)) ** 1.5
    fall = np.exp(-np.maximum(t - peak_at * length, 0) / 0.07)
    env = rise * fall

    def center(tt: float) -> float:
        x = min(max(tt / length, 0.0), 1.0)
        if x < peak_at:
            return 350.0 * (2600.0 / 350.0) ** (x / peak_at)
        return 2600.0 * (900.0 / 2600.0) ** ((x - peak_at) / (1 - peak_at))

    def mask(tt: float, f: np.ndarray) -> np.ndarray:
        c = center(tt)
        octs = np.log2(np.maximum(f, 20.0) / c)
        return np.exp(-0.5 * (octs / 0.9) ** 2) + 0.15 * dsp.lp(f, 400.0, 2)

    chans = []
    for ch in range(2):
        noise = dsp.pink(rng, n)
        body = dsp.stft_filter(noise, mask)
        chans.append(body * env)
    x = np.stack(chans)
    p = np.clip(t / length, 0, 1) * 1.6 - 0.8  # -0.8 .. 0.8
    theta = (p + 1) * np.pi / 4
    x[0] *= np.cos(theta) * np.sqrt(2)
    x[1] *= np.sin(theta) * np.sqrt(2)
    x = dsp.fade(x, fade_in=0.01, fade_out=0.03)
    return _normalize(x)


def pop() -> np.ndarray:
    """~0.12 s: a soft bubble pop (fast upward chirp with a quick decay)."""
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 320.0 + 780.0 * (1 - np.exp(-t / 0.012))
    tone = dsp.sine_sweep(f) + 0.18 * dsp.sine_sweep(2 * f)
    env = smoothstep(t / 0.0015) * np.exp(-t / 0.028)
    x = dsp.fade(tone * env, fade_out=0.02)
    return _normalize(np.stack([x, x]))


def hit() -> np.ndarray:
    """~1.2 s: cinematic boom with a short dark room tail."""
    length = 1.2
    n = int(length * SR)
    rng = np.random.default_rng(seed_of("sfx", "hit"))
    t = np.arange(n) / SR
    sub = dsp.sine_sweep(36.0 + 75.0 * np.exp(-t / 0.06)) * np.exp(-t / 0.38)
    punch = dsp.sine_sweep(58.0 + 110.0 * np.exp(-t / 0.018)) * np.exp(-t / 0.07)
    crack = dsp.spectral(rng.standard_normal(n), lambda f: dsp.lp(f, 3000.0, 2) * dsp.hp(f, 120.0, 1), pad=4096)
    crack = crack / (np.std(crack[: int(0.02 * SR)]) + 1e-9) * np.exp(-t / 0.012)
    rumble = dsp.spectral(rng.standard_normal(n), lambda f: dsp.lp(f, 200.0, 3), pad=4096)
    rumble = rumble / (np.std(rumble) + 1e-9) * smoothstep(t / 0.01) * np.exp(-t / 0.3)
    dry = np.tanh(1.5 * (sub + 0.55 * punch + 0.1 * crack + 0.16 * rumble))
    ir = dsp.reverb_ir(1.0, 1.1, 0.35, seed=seed_of("sfx", "hit-ir") & 0xFFFF, predelay=0.012)
    wet = dsp.convolve(dry[None, :].repeat(2, axis=0), ir)[:, :n]
    x = np.stack([dry, dry]) + 0.35 * wet / (np.max(np.abs(wet)) + 1e-9) * np.max(np.abs(dry))
    x = dsp.fade(x, fade_in=0.0005, fade_out=0.25)
    return _normalize(x)


def riser() -> np.ndarray:
    """~1.5 s: noise + tone sweeping up with accelerating tremolo; it ends at its loudest point."""
    length = 1.5
    n = int(length * SR)
    rng = np.random.default_rng(seed_of("sfx", "riser"))
    t = np.arange(n) / SR
    x01 = t / length
    env = dsp.db(-30.0 * (1 - x01) ** 1.6)  # -30 dB -> 0 dB, steepest at the end

    def mask(tt: float, f: np.ndarray) -> np.ndarray:
        c = 300.0 * (7000.0 / 300.0) ** min(max(tt / length, 0.0), 1.0)
        return np.exp(-0.5 * (np.log2(np.maximum(f, 20.0) / c) / 1.1) ** 2)

    chans = []
    tone_f = 140.0 * (1100.0 / 140.0) ** (x01**1.3)
    rate = 4.0 + 14.0 * x01**1.5
    trem = 0.75 + 0.25 * np.sin(2 * np.pi * np.cumsum(rate) / SR)
    for ch in range(2):
        noise = dsp.stft_filter(dsp.pink(rng, n), mask)
        detune = 1.0 + (0.004 if ch else -0.004)
        table = dsp.wavetable("saw", 220.0, 3000.0)
        tone = dsp.osc(table, tone_f * detune, n, 0.3 * ch)
        tone = dsp.spectral(tone, lambda f: dsp.lp(f, 2500.0, 2), pad=4096)
        chans.append((0.8 * noise / (np.std(noise) + 1e-9) + 0.5 * tone / (np.std(tone) + 1e-9)) * trem)
    x = np.stack(chans) * env
    x = dsp.fade(x, fade_in=0.05, fade_out=0.004)
    return _normalize(x)


def click() -> np.ndarray:
    """~0.05 s: a crisp UI click."""
    n = int(0.05 * SR)
    rng = np.random.default_rng(seed_of("sfx", "click"))
    t = np.arange(n) / SR
    tick = np.sin(2 * np.pi * 3200.0 * t) * np.exp(-t / 0.004)
    body = np.sin(2 * np.pi * 1100.0 * t) * np.exp(-t / 0.008) * 0.6
    noise = dsp.spectral(rng.standard_normal(n), lambda f: dsp.hp(f, 2000.0, 2), pad=1024)
    noise = noise / (np.std(noise) + 1e-9) * np.exp(-t / 0.0012) * 0.25
    x = (tick + body + noise) * smoothstep(t / 0.0004)
    x = dsp.fade(x, fade_out=0.01)
    return _normalize(np.stack([x, x]))


@dataclass(frozen=True)
class SfxDef:
    name: str
    make: Callable[[], np.ndarray]
    align_end: bool = False

    @property
    def file(self) -> str:
        return f"{self.name}.wav"


SFX: list[SfxDef] = [
    SfxDef("whoosh", whoosh),
    SfxDef("pop", pop),
    SfxDef("hit", hit),
    SfxDef("riser", riser, align_end=True),
    SfxDef("click", click),
]
