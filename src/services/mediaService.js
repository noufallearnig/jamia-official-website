import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

function sanitizeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
}

export async function uploadCampusPhoto(file) {
  if (!isSupabaseConfigured) throw new Error('Supabase not configured');
  const path = `slides/${Date.now()}-${sanitizeName(file.name)}`;
  const { error } = await supabase.storage.from('campus-gallery').upload(path, file, {
    cacheControl: '3600',
    upsert: false
  });
  if (error) throw error;
  const { data } = supabase.storage.from('campus-gallery').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadAudioLecture(file) {
  if (!isSupabaseConfigured) throw new Error('Supabase not configured');
  const path = `lectures/${Date.now()}-${sanitizeName(file.name)}`;
  const { error } = await supabase.storage.from('audio-lectures').upload(path, file, {
    cacheControl: '3600',
    upsert: false
  });
  if (error) throw error;
  const { data } = supabase.storage.from('audio-lectures').getPublicUrl(path);
  return data.publicUrl;
}
