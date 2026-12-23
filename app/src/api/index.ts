// The implementation is chosen at build time by the '@api-impl' alias in vite.config.ts
// (mock.ts when VITE_MOCK=1, otherwise real.ts). Both are type-checked against Api.
import { impl } from '@api-impl';
import type { Api } from './types';
export const api: Api = impl;
export type { Api, Bucket } from './types';
