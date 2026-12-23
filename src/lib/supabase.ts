import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export let supabaseError: string | null = null;

function make(): SupabaseClient | null {
  if (!url || !key) return null;
  try {
    return createClient(url, key);
  } catch (e) {
    // Virheellinen asetus ei saa kaataa koko sovellusta
    supabaseError = `Supabase-asetus on virheellinen: ${(e as Error).message}. Tarkista, että VITE_SUPABASE_URL alkaa https://`;
    console.error(supabaseError);
    return null;
  }
}

/** null, jos ympäristömuuttujia ei ole asetettu tai ne ovat virheelliset. Silloin sovellus toimii vain paikallisesti. */
export const supabase: SupabaseClient | null = make();
