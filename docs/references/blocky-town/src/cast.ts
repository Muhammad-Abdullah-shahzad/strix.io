import {Look, HERO} from './Avatar';

// Video 1 (power wheel) cast. The hero is always HERO + an outfit.
export const MAX: Look = {...HERO, id: 'max', shirt: '#e23b4e', shirt2: '#f7f5ef', pants: '#2b3246', top: 'jacket', logo: '#ffd23f'};
export const MAILMAN: Look = {id: 'mailman', shirt: '#2f5fb3', pants: '#2f4a7a', skin: '#e9bd94', hair: 'flat', hairCol: '#2a2423', top: 'tee', logo: '#ffd23f', hat: 'mail', hatCol: '#2f5fb3', bag: '#8a5a3c'};
export const TEACHER: Look = {id: 'teacher', shirt: '#2fbf71', shirt2: '#ffffff', pants: '#5b6f9c', skin: '#f6dfc4', hair: 'bun', hairCol: '#9a6a3c', top: 'jacket', logo: '#ff7ab8'};
export const RAIN_GIRL: Look = {id: 'raingirl', shirt: '#ffd23f', pants: '#3b82f6', skin: '#c98f62', hair: 'bob', hairCol: '#2a2423', top: 'hoodie'};
export const PIGEON_MAN: Look = {id: 'pigeonman', shirt: '#8d8d96', shirt2: '#e9e4d8', pants: '#5a4636', skin: '#f3d3b1', hair: 'flat', hairCol: '#e2e2e6', top: 'jacket', logo: '#5a4636'};
export const SISTER: Look = {id: 'sister', shirt: '#ff7ab8', shirt2: '#ffffff', pants: '#f4f4f0', skin: HERO.skin, hair: 'bob', hairCol: HERO.hairCol, top: 'tee', logo: '#ffd23f'};
export const BRUNO: Look = {id: 'bruno', shirt: '#2b3246', shirt2: '#2b3246', pants: '#3c3f4a', skin: '#e9bd94', hair: 'spiky', hairCol: '#1f1b1a', top: 'tee', logo: '#ff3d4d', shoes: '#ff3d4d'};
export const COP: Look = {id: 'cop', shirt: '#1f3c88', shirt2: '#cfd8ea', pants: '#1f2937', skin: '#c98f62', hair: 'flat', hairCol: '#1f1b1a', top: 'jacket', logo: '#ffd23f', hat: 'police', hatCol: '#1f3c88'};
export const FLY_HERO: Look = {id: 'flyhero', shirt: '#3b82f6', pants: '#3b82f6', skin: '#f6dfc4', hair: 'swoop', hairCol: '#e0b055', top: 'tee', logo: '#ffd23f', cape: '#e23b4e', shoes: '#e23b4e'};
