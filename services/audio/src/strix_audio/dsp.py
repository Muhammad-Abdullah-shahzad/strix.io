"""Small pure-numpy DSP toolkit for the music and SFX generators.

Conventions: mono signals are 1-D float arrays, stereo signals are shaped (2, n). Filters are
zero-phase FFT masks. Music buses are *periodic* (a seamless loop), so every music effect here
(reverb, echo, EQ, limiter) is circular: whatever rings past the loop end wraps to the start.
"""

from __future__ import annotations

from functools import lru_cache

import numpy as np

SR = 44_100
TABLE_SIZE = 2048


def midi_hz(note: float) -> float:
    return 440.0 * 2.0 ** ((note - 69.0) / 12.0)


_NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note(name: str) -> int:
    """'C4' -> 60, 'F#3' -> 54, 'Bb2' -> 46."""
    letter, rest = name[0].upper(), name[1:]
    semis = _NAMES[letter]
    while rest and rest[0] in "#b":
        semis += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + semis


def notes(names: str) -> list[int]:
    return [note(n) for n in names.split()]


def db(x: float) -> float:
    return 10.0 ** (x / 20.0)


# ---------------------------------------------------------------- frequency-domain filter shapes


def lp(f: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    return 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))


def hp(f: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    with np.errstate(divide="ignore"):
        r = np.where(f > 0, fc / np.maximum(f, 1e-9), np.inf)
    return 1.0 / np.sqrt(1.0 + r ** (2 * order))


def bp_gain(f: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    return hp(f, lo, order) * lp(f, hi, order)


def bell(f: np.ndarray, f0: float, gain_db: float, octaves: float = 1.0) -> np.ndarray:
    """Smooth bell (in dB, Gaussian over log2 frequency)."""
    with np.errstate(divide="ignore"):
        x = np.log2(np.maximum(f, 1.0) / f0) / octaves
    return 10.0 ** (gain_db * np.exp(-0.5 * x * x) / 20.0)


def shelf_high(f: np.ndarray, fc: float, gain_db: float) -> np.ndarray:
    s = 1.0 / (1.0 + (fc / np.maximum(f, 1.0)) ** 2)
    return 10.0 ** (gain_db * s / 20.0)


def spectral(x: np.ndarray, gains, sr: int = SR, pad: int = 0) -> np.ndarray:
    """Apply a zero-phase gain curve. `gains` is an array over rfftfreq or a function f -> gain.

    pad=0 filters circularly (for loops); pad>0 zero-pads first (for one-shot sounds).
    """
    n = x.shape[-1]
    m = n + pad
    spec = np.fft.rfft(x, n=m, axis=-1)
    g = gains(np.fft.rfftfreq(m, 1.0 / sr)) if callable(gains) else gains
    out = np.fft.irfft(spec * g, n=m, axis=-1)[..., :n]
    return out.astype(x.dtype, copy=False)


# ---------------------------------------------------------------- oscillators


@lru_cache(maxsize=4096)
def wavetable(shape: str, f0_key: float, fc: float, order: int = 2, sr: int = SR) -> np.ndarray:
    """One band-limited cycle with a (6 * order) dB/oct lowpass baked in. Cached by its arguments."""
    f0 = max(f0_key, 1.0)
    kmax = int(min(0.45 * sr, 12_000.0) / f0)
    kmax = max(1, min(kmax, TABLE_SIZE // 2 - 1))
    k = np.arange(1, kmax + 1, dtype=np.float64)
    odd = (k % 2 == 1).astype(np.float64)
    if shape == "saw":
        amp = 1.0 / k
    elif shape == "tri":
        amp = odd / (k * k)
    elif shape == "square":
        amp = odd / k
    elif shape == "warm":  # saw + triangle blend
        amp = 0.55 / k + 0.45 * odd / (k * k) * 1.6
    elif shape == "sine":
        amp = (k == 1).astype(np.float64)
    else:
        raise ValueError(shape)
    amp = amp * lp(k * f0, fc, order)
    spec = np.zeros(TABLE_SIZE // 2 + 1, dtype=np.complex128)
    spec[1 : kmax + 1] = -1j * amp
    table = np.fft.irfft(spec, n=TABLE_SIZE)
    table /= np.max(np.abs(table)) + 1e-12
    table = np.append(table, table[0])  # guard sample for interpolation
    return table.astype(np.float32)


def osc(table: np.ndarray, freq, n: int, phase0: float = 0.0, sr: int = SR) -> np.ndarray:
    """Wavetable oscillator with linear interpolation. `freq` is a scalar or an array of length n."""
    size = table.size - 1
    if np.isscalar(freq):
        phase = phase0 + np.arange(n, dtype=np.float64) * (float(freq) / sr)
    else:
        phase = phase0 + np.concatenate(([0.0], np.cumsum(np.asarray(freq, dtype=np.float64)[:-1] / sr)))
    phase -= np.floor(phase)
    idx = phase * size
    i0 = idx.astype(np.int64)
    frac = (idx - i0).astype(np.float32)
    a = table[i0]
    return a + frac * (table[i0 + 1] - a)


def sine_sweep(freq: np.ndarray, phase0: float = 0.0, sr: int = SR) -> np.ndarray:
    phase = phase0 + 2 * np.pi * np.concatenate(([0.0], np.cumsum(freq[:-1] / sr)))
    return np.sin(phase)


# ---------------------------------------------------------------- envelopes


def smoothstep(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return 0.5 - 0.5 * np.cos(np.pi * x)


def ar_env(n: int, attack: float, hold: float, release: float, sr: int = SR) -> np.ndarray:
    """Raised-cosine attack, flat hold, raised-cosine release; length n samples."""
    t = np.arange(n, dtype=np.float64) / sr
    env = smoothstep(t / max(attack, 1e-4))
    rel_start = attack + hold
    env *= 1.0 - smoothstep((t - rel_start) / max(release, 1e-4))
    return env.astype(np.float32)


def fade(x: np.ndarray, fade_in: float = 0.0, fade_out: float = 0.0, sr: int = SR) -> np.ndarray:
    x = x.copy()
    n = x.shape[-1]
    if fade_in > 0:
        k = min(n, int(fade_in * sr))
        x[..., :k] *= smoothstep(np.arange(k) / max(k, 1)).astype(x.dtype)
    if fade_out > 0:
        k = min(n, int(fade_out * sr))
        x[..., n - k :] *= smoothstep(np.arange(k, 0, -1) / max(k, 1)).astype(x.dtype)
    return x


# ---------------------------------------------------------------- noise


def pink(rng: np.random.Generator, n: int, sr: int = SR) -> np.ndarray:
    white = rng.standard_normal(n)
    out = spectral(white, lambda f: 1.0 / np.sqrt(np.maximum(f, 20.0)), sr)
    return (out / (np.std(out) + 1e-12)).astype(np.float32)


# ---------------------------------------------------------------- stereo helpers


def pan(mono: np.ndarray, position: float) -> np.ndarray:
    """Constant-power pan; position -1 (left) .. 1 (right); centre keeps unity gain per channel."""
    theta = (np.clip(position, -1, 1) + 1) * np.pi / 4
    gl, gr = np.cos(theta) * np.sqrt(2), np.sin(theta) * np.sqrt(2)
    return np.stack([mono * gl, mono * gr]).astype(np.float32)


def stft_filter(x: np.ndarray, mask_fn, sr: int = SR, n_fft: int = 1024, hop: int = 256) -> np.ndarray:
    """Time-varying zero-phase filter for one-shot sounds: mask_fn(t_seconds, freqs) -> gains."""
    n = x.size
    win = np.hanning(n_fft + 1)[:-1]
    pad = n_fft
    xp = np.concatenate([np.zeros(pad), x, np.zeros(pad + n_fft)])
    starts = np.arange(0, xp.size - n_fft, hop)
    freqs = np.fft.rfftfreq(n_fft, 1.0 / sr)
    out = np.zeros(xp.size)
    norm = np.zeros(xp.size)
    for s in starts:
        t = (s + n_fft / 2 - pad) / sr
        frame = np.fft.rfft(xp[s : s + n_fft] * win)
        y = np.fft.irfft(frame * mask_fn(t, freqs), n=n_fft) * win
        out[s : s + n_fft] += y
        norm[s : s + n_fft] += win * win
    out = out / np.maximum(norm, 1e-3)
    return out[pad : pad + n].astype(np.float32)


# ---------------------------------------------------------------- reverb and echo


def reverb_ir(
    seconds: float,
    rt60_low: float,
    rt60_high: float,
    seed: int,
    predelay: float = 0.02,
    sr: int = SR,
) -> np.ndarray:
    """Stereo impulse response: decaying noise whose highs die faster than its lows."""
    rng = np.random.default_rng(seed)
    n = int(seconds * sr)
    t = np.arange(n) / sr
    edges = [0.0, 250.0, 1000.0, 3500.0, 8000.0, sr / 2]
    rts = np.geomspace(rt60_low, rt60_high, len(edges) - 1)
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    chans = []
    for _ in range(2):
        spec = np.fft.rfft(rng.standard_normal(n))
        ir = np.zeros(n)
        for (lo, hi), rt in zip(zip(edges[:-1], edges[1:]), rts):
            mask = (hp(freqs, lo, 4) if lo > 0 else 1.0) * (lp(freqs, hi, 4) if hi < sr / 2 else 1.0)
            ir += np.fft.irfft(spec * mask, n=n) * np.exp(-6.91 * t / rt)
        ir *= smoothstep(t / 0.012)
        d = int(predelay * sr)
        ir = np.concatenate([np.zeros(d), ir[: n - d]])
        ir /= np.sqrt(np.sum(ir * ir)) + 1e-12
        chans.append(ir)
    return np.stack(chans).astype(np.float32)


def convolve_circular(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    n = x.shape[-1]
    ir = ir[..., :n]
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * np.fft.rfft(ir, n=n, axis=-1), n=n, axis=-1).astype(np.float32)


def convolve(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Linear (non-circular) convolution, output length len(x) + len(ir) - 1."""
    n = x.shape[-1] + ir.shape[-1] - 1
    m = 1 << (n - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, n=m, axis=-1) * np.fft.rfft(ir, n=m, axis=-1), n=m, axis=-1)
    return y[..., :n].astype(np.float32)


def echo_circular(x: np.ndarray, delay_samples: int, feedback: float, taps: int, pingpong: bool = True) -> np.ndarray:
    out = np.zeros_like(x)
    g = 1.0
    for k in range(1, taps + 1):
        g *= feedback
        shifted = np.roll(x, k * delay_samples, axis=-1)
        if pingpong and k % 2 == 1:
            shifted = shifted[::-1]
        out += g * shifted
    return out


# ---------------------------------------------------------------- loudness (ITU-R BS.1770-4)


def _k_weighting_response(freqs: np.ndarray, sr: int) -> np.ndarray:
    """Complex response of the two K-weighting biquads (coefficients derived for any sample rate)."""
    f0, gain, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k = np.tan(np.pi * f0 / sr)
    vh = 10 ** (gain / 20)
    vb = vh**0.4996667741545416
    a0 = 1 + k / q + k * k
    b1s = [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0]
    a1s = [1.0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    f0, q = 38.13547087602444, 0.5003270373238773
    k = np.tan(np.pi * f0 / sr)
    a0 = 1 + k / q + k * k
    b2s = [1.0, -2.0, 1.0]
    a2s = [1.0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    z1 = np.exp(-1j * 2 * np.pi * freqs / sr)
    z2 = z1 * z1

    def h(b, a):
        return (b[0] + b[1] * z1 + b[2] * z2) / (a[0] + a[1] * z1 + a[2] * z2)

    return h(b1s, a1s) * h(b2s, a2s)


def integrated_loudness(x: np.ndarray, sr: int = SR) -> float:
    """Integrated loudness in LUFS of a (2, n) or (n,) signal (K-weighting applied circularly)."""
    x = np.atleast_2d(np.asarray(x, dtype=np.float64))
    n = x.shape[-1]
    spec = np.fft.rfft(x, axis=-1) * _k_weighting_response(np.fft.rfftfreq(n, 1.0 / sr), sr)
    y = np.fft.irfft(spec, n=n, axis=-1)
    block, step = int(0.4 * sr), int(0.1 * sr)
    if n < block:
        ms = np.mean(y * y, axis=-1, keepdims=True)
    else:
        csum = np.concatenate([np.zeros((y.shape[0], 1)), np.cumsum(y * y, axis=-1)], axis=-1)
        starts = np.arange(0, n - block + 1, step)
        ms = (csum[:, starts + block] - csum[:, starts]) / block
    power = ms.sum(axis=0)
    lk = -0.691 + 10 * np.log10(np.maximum(power, 1e-20))
    gated = power[lk > -70.0]
    if gated.size == 0:
        return -70.0
    rel = -0.691 + 10 * np.log10(gated.mean()) - 10.0
    gated = power[(lk > -70.0) & (lk > rel)]
    return float(-0.691 + 10 * np.log10(gated.mean()))


def true_peak_db(x: np.ndarray, oversample: int = 4) -> float:
    """dBTP estimate via FFT oversampling (circular, which matches a looping track)."""
    x = np.atleast_2d(np.asarray(x, dtype=np.float32))
    n = x.shape[-1]
    peak = 0.0
    for ch in x:
        up = np.fft.irfft(np.fft.rfft(ch), n=n * oversample) * oversample
        peak = max(peak, float(np.max(np.abs(up))))
    return 20 * np.log10(max(peak, 1e-12))


def sample_peak_db(x: np.ndarray) -> float:
    return 20 * np.log10(max(float(np.max(np.abs(x))), 1e-12))


# ---------------------------------------------------------------- limiter


def _moving_min_circular(x: np.ndarray, half: int) -> np.ndarray:
    """out[i] = min(x[i-half .. i+half]) with wrap-around (van Herk / Gil-Werman, O(n))."""
    w = 2 * half + 1
    n = x.size
    xp = np.concatenate([x[-half:], x, x[:half]]) if half > 0 else x.copy()
    m = -(-xp.size // w) * w
    xp = np.concatenate([xp, np.full(m - xp.size, np.inf)])
    blocks = xp.reshape(-1, w)
    prefix = np.minimum.accumulate(blocks, axis=1).reshape(-1)
    suffix = np.minimum.accumulate(blocks[:, ::-1], axis=1)[:, ::-1].reshape(-1)
    idx = np.arange(n)
    return np.minimum(suffix[idx], prefix[idx + w - 1])


def _moving_avg_circular(x: np.ndarray, half: int) -> np.ndarray:
    w = 2 * half + 1
    xp = np.concatenate([x[-half:], x, x[:half]]) if half > 0 else x
    c = np.concatenate([[0.0], np.cumsum(xp, dtype=np.float64)])
    return ((c[w:] - c[:-w]) / w)[: x.size]


def limit_circular(x: np.ndarray, ceiling_db: float, lookahead: float = 0.004, sr: int = SR) -> np.ndarray:
    """Transparent look-ahead peak limiter for a looping stereo signal."""
    ceiling = db(ceiling_db)
    level = np.max(np.abs(x), axis=0).astype(np.float64)
    need = np.minimum(1.0, ceiling / np.maximum(level, 1e-12))
    if need.min() >= 1.0:
        return x
    half = max(1, int(lookahead * sr))
    gain = _moving_min_circular(need, half)
    gain = _moving_avg_circular(gain, half // 2)
    return (x * gain[None, :]).astype(np.float32)
