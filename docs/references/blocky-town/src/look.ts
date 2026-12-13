import * as THREE from 'three';

// THE LOOK. Light, fog, bloom and colour grade per mood. These numbers were matched to the reference videos by
// measurement (tools/qa.sh) — do not change them by eye; re-measure and compare side by side (see QUALITY.md).
export type Mood = 'day' | 'night' | 'indoor' | 'class' | 'hall' | 'town' | 'room';
type Preset = {
  hemi: [string, string, number];          // sky colour, ground colour, intensity
  sun: [string, number]; dir: [number, number, number];   // key light colour, intensity, direction TO the light
  fog: [string, number, number]; bloom: number;
  grade: {lift: [number, number, number]; gain: number; sat: number; gamma: number; black?: number; curve?: number; vib?: number};
};
// PUNCH (user 2026-11-14: "colours too dull"): black point, S-curve contrast, vibrance — applied to every mood after the grade.
export const PUNCH = {black: 0.05, curve: 0.45, vib: 0.5};
export const MOODS: Record<Mood, Preset> = {
  // high-key daylight: strong sky fill, soft sun along the street so both sidewalks stay sunny
  day: {hemi: ['#f2f8ff', '#e9eef7', 2.1], sun: ['#fff4e0', 1.7], dir: [0.06, 1, 0.8], fog: ['#cfeafb', 750, 3400], bloom: 0.25,
    grade: {lift: [0.035, 0.045, 0.075], gain: 1.07, sat: 1.12, gamma: 0.97}},
  // night is bright navy, never black: blue fill, cool moon, glowing windows and lamps
  night: {hemi: ['#8497d8', '#3e4b82', 1.75], sun: ['#c8d4f8', 0.85], dir: [-0.35, 1, 0.45], fog: ['#4d61a2', 400, 2400], bloom: 0.5,
    grade: {lift: [0.05, 0.06, 0.09], gain: 1.18, sat: 0.74, gamma: 0.9}},
  // bright daytime interior (classroom, gym): soft fill + sun through the windows
  class: {hemi: ['#f7f9ff', '#e8dccb', 1.7], sun: ['#fff6e6', 1.5], dir: [-0.8, 0.65, 0.35], fog: ['#ffffff', 5000, 9000], bloom: 0.22,
    grade: {lift: [0.03, 0.04, 0.06], gain: 1.08, sat: 1.08, gamma: 0.97}},
  // room at night: dim blue fill, moon through the window, practical lamp does the rest (see Room.tsx)
  // big sci-fi / night interior (Body Bank hall): bright cool fill from above so faces and sets read; matched to the reference interiors (tools/qa.sh 'indoor')
  hall: {hemi: ['#c4d2ff', '#4a5a9a', 1.95], sun: ['#e6ecff', 1.1], dir: [0.25, 1, 0.35], fog: ['#000000', 5000, 9000], bloom: 0.4,
    grade: {lift: [0.05, 0.055, 0.08], gain: 1.16, sat: 0.98, gamma: 0.88}},
  // video 4+: daylight for white-concrete towns (day mood blew the white walls out: avg 185-195) — lower fill, slightly lower gain
  town: {hemi: ['#eaf2ff', '#c9d2dc', 1.65], sun: ['#fff1dc', 1.45], dir: [0.35, 1, 0.6], fog: ['#cfe6f6', 700, 3400], bloom: 0.18,
    grade: {lift: [0.025, 0.03, 0.05], gain: 1.0, sat: 1.1, gamma: 1.0}},
  // video 4+: daytime rooms (class mood + white walls measured 170-200): warm, dimmer fill so faces and props keep their colour
  room: {hemi: ['#f4efe6', '#b8a890', 1.05], sun: ['#fff3e0', 0.9], dir: [-0.6, 0.8, 0.4], fog: ['#ffffff', 5000, 9000], bloom: 0.15,
    grade: {lift: [0.02, 0.02, 0.03], gain: 1.0, sat: 1.06, gamma: 1.02}},
  indoor: {hemi: ['#8ea4e6', '#4a3f5c', 0.55], sun: ['#9db8ff', 1.3], dir: [0.18, 0.7, -1], fog: ['#000000', 5000, 9000], bloom: 0.45,
    grade: {lift: [0.03, 0.025, 0.045], gain: 1.08, sat: 1.05, gamma: 0.93}},
};

// final colour grade, applied after tone mapping (display colours): gamma -> tinted shadow lift -> gain -> saturation
export const GradeShader = {
  uniforms: {tDiffuse: {value: null}, lift: {value: new THREE.Vector3(0, 0, 0)}, gain: {value: 1}, sat: {value: 1}, gamma: {value: 1}, black: {value: PUNCH.black}, curve: {value: PUNCH.curve}, vib: {value: PUNCH.vib}},
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 lift; uniform float gain; uniform float sat; uniform float gamma; uniform float black; uniform float curve; uniform float vib; varying vec2 vUv;
    void main() {
      vec3 c = pow( max( texture2D( tDiffuse, vUv ).rgb, 0.0 ), vec3( gamma ) );
      c = lift * ( 1.0 - c ) + c;
      c *= gain;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( vec3( l ), c, sat );
      c = clamp( c, 0.0, 1.0 );
      c = max( c - black, 0.0 ) / ( 1.0 - black );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), curve );
      float l2 = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      float s2 = max( max( c.r, c.g ), c.b ) - min( min( c.r, c.g ), c.b );
      c = mix( vec3( l2 ), c, 1.0 + vib * ( 1.0 - s2 ) );
      gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
    }`,
};
