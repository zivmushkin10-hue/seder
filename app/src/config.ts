// One place for the things that may change.
declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;

export const SITE_NAME = 'פכמיסט';
export const SITE_TAGLINE = 'כל החומר של המחזור, מסודר לקראת המבחנים';
export const COLLEGE_NOTE = 'האתר אינו אתר רשמי של המכללה.';

export const BASE = import.meta.env.BASE_URL; // always ends with '/'
export const IS_MOCK = import.meta.env.VITE_MOCK === '1';
export const SUPABASE_URL = __SUPABASE_URL__;
export const SUPABASE_KEY = __SUPABASE_KEY__;
export const BACKEND_CONFIGURED = IS_MOCK || !SUPABASE_KEY.includes('PLACEHOLDER');

export const MAX_SUMMARY_BYTES = 20 * 1024 * 1024;
export const MAX_MATERIAL_BYTES = 50 * 1024 * 1024;
export const SIGNED_URL_SECONDS = 60 * 60;
export const TZ = 'Asia/Jerusalem';
