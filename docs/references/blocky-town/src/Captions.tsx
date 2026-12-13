import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';

// [text, start seconds, emphasis?]
export type Word = [string, number, boolean?];

// DNA: one word at a time, lowercase (names and "I" keep caps), #E2FD20, black outline + shadow, centre at 71.5% height
export const Captions: React.FC<{words: Word[]; t: number}> = ({words, t}) => {
  const {height} = useVideoConfig();
  let i = -1;
  for (let k = 0; k < words.length; k++) if (words[k][1] <= t) i = k;
  if (i < 0) return null;
  const [raw, start, emph] = words[i];
  const next = words[i + 1]?.[1] ?? start + 0.9;
  if (t > next + 0.05) return null;
  const clean = raw.replace(/(?<!\d),|,(?!\d)/g, '').replace(/[.!?;:]/g, '');   // keep the comma inside numbers (3,000)
  const keep = /^[A-Z][a-z]+$/.test(clean) && i > 0 && !/[.!?]$/.test(words[i - 1][0]) || clean === 'I';
  const text = keep ? clean : clean.toLowerCase();
  const size = emph ? 138 : 100;
  const pop = Math.min(1, (t - start) / 0.1);
  return (
    <AbsoluteFill>
      <div style={{
        position: 'absolute', left: 0, right: 0, top: height * 0.715 - size * 0.62, textAlign: 'center',
        fontFamily: '"Avenir Next", "Arial Black", Arial, sans-serif', fontWeight: 900, fontSize: size, lineHeight: 1.2,
        color: '#E2FD20', WebkitTextStroke: `${emph ? 18 : 14}px #000`, paintOrder: 'stroke fill',
        textShadow: '0 6px 14px rgba(0,0,0,0.55), 0 0 26px rgba(0,0,0,0.35)', transform: `scale(${0.86 + 0.14 * pop})`, letterSpacing: -1,
      }}>{text}</div>
    </AbsoluteFill>
  );
};
