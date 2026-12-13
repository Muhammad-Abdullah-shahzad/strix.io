"""Synthesized instruments: decaying-partial plucks (felt piano, bell, mallet, harp pluck, pizzicato),
drums (kick, toms, shaker, hat, clap, tick) and cinematic one-shots. Everything is deterministic:
random generators are seeded from the instrument name and pitch (never Python's salted hash())."""

from __future__ import annotations

import zlib
from functools import lru_cache

import numpy as np

from .dsp import SR, bp_gain, fade, hp, lp, midi_hz, smoothstep, spectral


def seed_of(*parts: object) -> int:
    return zlib.crc32(repr(parts).encode())


def _partials(
    t: np.ndarray,
    freqs: np.ndarray,
    amps: np.ndarray,
    taus: np.ndarray,
    phases: np.ndarray,
    fast: float = 0.0,
    fast_ratio: float = 0.22,
) -> np.ndarray:
    """Sum of exponentially decaying sines. With fast > 0 each partial has a two-stage decay:
    fast * exp(-t / (fast_ratio * tau)) + (1 - fast) * exp(-t / tau). Each partial is only computed
    until it has decayed by 80 dB, which keeps the cost low for bright, short partials."""
    keep = freqs < 0.45 * SR
    freqs, amps, taus, phases = freqs[keep], amps[keep], taus[keep], phases[keep]
    out = np.zeros_like(t)
    for f, a, tau, ph in zip(freqs, amps, taus, phases):
        m = min(t.size, int(9.2 * tau * SR) + 1)
        tt = t[:m]
        env = np.exp(-tt / tau)
        if fast > 0:
            env = (1 - fast) * env + fast * np.exp(-tt / (tau * fast_ratio))
        out[:m] += a * env * np.sin(2 * np.pi * f * tt + ph)
    return out


def _finish(x: np.ndarray, attack: float = 0.002, tail: float = 0.03) -> np.ndarray:
    t = np.arange(x.size) / SR
    x = x * smoothstep(t / attack)
    x = fade(x, fade_out=tail)
    return (x / (np.max(np.abs(x)) + 1e-12)).astype(np.float32)


@lru_cache(maxsize=2048)
def pluck(kind: str, midi: int) -> np.ndarray:
    """Mono one-shot normalized to peak 1. kind: piano | bell | mallet | harp | pizz."""
    f0 = midi_hz(midi)
    rng = np.random.default_rng(seed_of("pluck", kind, midi))
    if kind == "piano":  # soft felt piano: stretched partials, two detuned strings, two-stage decay
        tau1 = float(np.clip(2.6 * (220.0 / f0) ** 0.55, 0.6, 5.0))
        n = int(min(tau1 * 3.2, 6.0) * SR)
        t = np.arange(n) / SR
        k = np.arange(1, 25, dtype=np.float64)
        stretch = np.sqrt(1 + 0.00035 * k * k)
        amps = np.exp(-0.4 * (k - 1)) * (0.25 + np.abs(np.sin(np.pi * k / 7.3)))
        taus = tau1 / (1 + 0.45 * (k - 1))
        out = np.zeros(n)
        for detune in (-0.00045, 0.00045):
            freqs = k * f0 * stretch * (1 + detune)
            ph = rng.uniform(0, 2 * np.pi, k.size)
            out += _partials(t, freqs, amps, taus, ph, fast=0.6)
        thump = spectral(rng.standard_normal(n), lambda f: lp(f, 900.0, 2), pad=2048) * np.exp(-t / 0.006)
        out += 0.05 * thump / (np.std(thump[: int(0.01 * SR)]) + 1e-9)
        return _finish(out, attack=0.003, tail=0.08)
    if kind == "bell":  # soft celesta / music-box bell
        ratios = np.array([1.0, 2.0, 3.0, 4.07, 5.19, 6.8])
        amps = np.array([1.0, 0.42, 0.22, 0.12, 0.07, 0.035])
        base = 1.5 * (523.0 / f0) ** 0.35
        taus = base * np.array([1.0, 0.6, 0.42, 0.3, 0.2, 0.14])
        n = int(min(base * 4.0, 5.0) * SR)
        t = np.arange(n) / SR
        out = _partials(t, f0 * ratios, amps, taus, rng.uniform(0, 2 * np.pi, ratios.size))
        return _finish(out, attack=0.002, tail=0.1)
    if kind == "mallet":  # marimba-like: tuned bar partials 1 : 3.93 : 9.2
        ratios = np.array([1.0, 3.93, 9.2])
        amps = np.array([1.0, 0.28, 0.05])
        taus = np.array([0.5 * (440.0 / f0) ** 0.45, 0.07, 0.025])
        n = int(1.6 * SR)
        t = np.arange(n) / SR
        out = _partials(t, f0 * ratios, amps, taus, rng.uniform(0, 2 * np.pi, 3))
        click = spectral(rng.standard_normal(n), lambda f: bp_gain(f, 1500.0, 6000.0), pad=2048)
        out += 0.04 * click * np.exp(-t / 0.002) / (np.std(click) + 1e-9)
        return _finish(out, attack=0.001, tail=0.05)
    if kind == "harp":  # plucked string with brightness falling over time
        k = np.arange(1, 31, dtype=np.float64)
        amps = (1.0 / k) * np.exp(-k / 8.0) * (0.3 + np.abs(np.sin(np.pi * k * 0.17)))
        tau1 = 1.2 * (330.0 / f0) ** 0.35
        taus = tau1 / (1 + 0.3 * (k - 1) ** 1.2)
        n = int(min(tau1 * 4.0, 4.0) * SR)
        t = np.arange(n) / SR
        out = _partials(t, k * f0, amps, taus, rng.uniform(0, 2 * np.pi, k.size))
        return _finish(out, attack=0.0015, tail=0.08)
    if kind == "pizz":  # pizzicato / plucked bass
        k = np.arange(1, 16, dtype=np.float64)
        amps = 1.0 / k**1.4
        tau1 = 0.45 * (110.0 / f0) ** 0.2
        taus = tau1 / (1 + 0.7 * (k - 1))
        n = int(1.4 * SR)
        t = np.arange(n) / SR
        out = _partials(t, k * f0, amps, taus, rng.uniform(0, 2 * np.pi, k.size))
        return _finish(out, attack=0.003, tail=0.1)
    raise ValueError(kind)


# ---------------------------------------------------------------- drums


@lru_cache(maxsize=64)
def drum(kind: str, variant: int = 0, pitch: float = 0.0) -> np.ndarray:
    """Mono one-shot normalized to peak 1."""
    rng = np.random.default_rng(seed_of("drum", kind, variant, pitch))
    if kind == "kick":  # soft, round kick
        n = int(0.5 * SR)
        t = np.arange(n) / SR
        f = 47.0 + 90.0 * np.exp(-t / 0.03)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
        click = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, 1500.0, 6000.0), pad=2048) * np.exp(-t / 0.002)
        out = np.tanh(1.3 * (body + 0.02 * click / (np.std(click) + 1e-9)))
        return _finish(out, attack=0.001, tail=0.05)
    if kind == "tom":  # pitched floor tom / taiko-ish when pitch is low
        base = pitch or 80.0
        decay = 0.55 if base < 90 else 0.35
        n = int(decay * 4.0 * SR)
        t = np.arange(n) / SR
        f = base * (1 + 0.5 * np.exp(-t / 0.04))
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay)
        mode2 = np.sin(2 * np.pi * np.cumsum(f * 1.59) / SR) * np.exp(-t / (decay * 0.3))
        skin = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, 200.0, 2500.0), pad=2048)
        skin = skin / (np.std(skin) + 1e-9) * np.exp(-t / 0.025)
        out = np.tanh(1.6 * (body + 0.25 * mode2 + 0.08 * skin))
        return _finish(out, attack=0.001, tail=0.1)
    if kind == "shaker":
        n = int(0.14 * SR)
        t = np.arange(n) / SR
        noise = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, 4500.0, 11000.0), pad=2048)
        env = smoothstep(t / 0.008) * np.exp(-np.maximum(t - 0.008, 0) / 0.035)
        return _finish(noise * env, attack=0.004, tail=0.02)
    if kind == "hat":
        n = int(0.09 * SR)
        t = np.arange(n) / SR
        noise = spectral(rng.standard_normal(n), lambda fr: hp(fr, 7500.0, 3) * lp(fr, 15000.0, 2), pad=2048)
        return _finish(noise * np.exp(-t / 0.02), attack=0.0005, tail=0.02)
    if kind == "clap":
        n = int(0.3 * SR)
        t = np.arange(n) / SR
        noise = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, 900.0, 3500.0), pad=2048)
        env = np.zeros(n)
        for d in (0.0, 0.009, 0.019):
            env += (t >= d) * np.exp(-np.maximum(t - d, 0) / 0.004)
        env += 0.6 * (t >= 0.026) * np.exp(-np.maximum(t - 0.026, 0) / 0.06)
        return _finish(noise * env, attack=0.0005, tail=0.03)
    if kind == "snap":
        n = int(0.1 * SR)
        t = np.arange(n) / SR
        noise = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, 2000.0, 7000.0), pad=2048)
        tone = np.sin(2 * np.pi * 1800.0 * t) * np.exp(-t / 0.01)
        out = noise / (np.std(noise) + 1e-9) * np.exp(-t / 0.008) * 0.6 + tone
        return _finish(out, attack=0.0005, tail=0.02)
    if kind == "tick":  # clock tick / woodblock
        n = int(0.05 * SR)
        t = np.arange(n) / SR
        f = pitch or 2200.0
        tone = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.006) + 0.4 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t / 0.003)
        noise = spectral(rng.standard_normal(n), lambda fr: hp(fr, 3000.0, 2), pad=1024) * np.exp(-t / 0.0015)
        return _finish(tone + 0.15 * noise / (np.std(noise) + 1e-9), attack=0.0003, tail=0.01)
    raise ValueError(kind)


@lru_cache(maxsize=16)
def boom(variant: int = 0, length: float = 2.0) -> np.ndarray:
    """Cinematic low boom (mono, peak 1)."""
    rng = np.random.default_rng(seed_of("boom", variant))
    n = int(length * SR)
    t = np.arange(n) / SR
    f = 36.0 + 70.0 * np.exp(-t / 0.07)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.5)
    fp = 55.0 + 90.0 * np.exp(-t / 0.02)
    punch = np.sin(2 * np.pi * np.cumsum(fp) / SR) * np.exp(-t / 0.08)
    noise = rng.standard_normal(n)
    crack = spectral(noise, lambda fr: lp(fr, 2500.0, 2), pad=4096)
    crack = crack / (np.std(crack) + 1e-9) * np.exp(-t / 0.015)
    rumble = spectral(rng.standard_normal(n), lambda fr: lp(fr, 220.0, 3), pad=4096)
    rumble = rumble / (np.std(rumble) + 1e-9) * np.exp(-t / 0.4)
    out = np.tanh(1.4 * (sub + 0.5 * punch + 0.12 * crack + 0.18 * rumble))
    return _finish(out, attack=0.001, tail=0.3)


@lru_cache(maxsize=16)
def swell(length: float, variant: int = 0, lo: float = 2000.0, hi: float = 12000.0, tail: float = 0.35) -> np.ndarray:
    """Reverse-cymbal style noise swell (mono, peak 1). It peaks `length` seconds in, then decays
    over `tail` seconds, so place it at (bar line - length) to land on the bar line."""
    rng = np.random.default_rng(seed_of("swell", length, variant))
    n_rise, n_tail = int(length * SR), int(tail * SR)
    n = n_rise + n_tail
    t = np.arange(n) / SR
    noise = spectral(rng.standard_normal(n), lambda fr: bp_gain(fr, lo, hi), pad=4096)
    env = np.where(t < length, (t / length) ** 3, np.exp(-(t - length) / 0.07))
    out = noise / (np.std(noise) + 1e-9) * env
    out = fade(out, fade_out=0.03)
    return (out / (np.max(np.abs(out)) + 1e-12)).astype(np.float32)
