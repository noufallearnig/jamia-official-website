import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { SCHOLAR_SLIDES } from '../data/universityData.js';

export async function fetchAllPublicData() {
  if (!isSupabaseConfigured) {
    return { news: [], programs: [], portfolios: [], lectures: [], slides: SCHOLAR_SLIDES };
  }
  const [newsRes, progRes, portRes, lecRes, slideRes] = await Promise.all([
    supabase.from('news').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('programs').select('*').order('num', { ascending: true }),
    supabase.from('portfolios').select('*').order('created_at', { ascending: false }),
    supabase.from('audio_lectures').select('*').order('created_at', { ascending: false }),
    supabase.from('slideshow_photos').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false })
  ]);

  const dbSlides = (slideRes.data || []).map(s => ({
    id: s.id,
    src: s.image_url,
    tag: { en: s.tag_en, ml: s.tag_ml || s.tag_en, ar: s.tag_ar || s.tag_en },
    caption: { en: s.caption_en, ml: s.caption_ml || s.caption_en, ar: s.caption_ar || s.caption_en }
  }));

  return {
    news: newsRes.data || [],
    programs: progRes.data || [],
    portfolios: portRes.data || [],
    lectures: lecRes.data || [],
    slides: dbSlides.length ? [...dbSlides, ...SCHOLAR_SLIDES] : SCHOLAR_SLIDES,
    dbSlidesRaw: slideRes.data || []
  };
}

export async function fetchRegistrations() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('registrations').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return data || [];
}

export async function upsertNews(item, id = null) {
  if (id) {
    const { error } = await supabase.from('news').update(item).eq('id', id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('news').insert([item]);
    if (error) throw error;
  }
}

export async function upsertProgram(item, id = null) {
  if (id) {
    const { error } = await supabase.from('programs').update(item).eq('id', id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('programs').insert([item]);
    if (error) throw error;
  }
}

export async function insertPortfolio(item) {
  const { error } = await supabase.from('portfolios').insert([item]);
  if (error) throw error;
}

export async function likePortfolio(id) {
  const { error } = await supabase.rpc('increment_portfolio_like', { row_id: id });
  if (error) throw error;
}

export async function insertLecture(item) {
  const { error } = await supabase.from('audio_lectures').insert([item]);
  if (error) throw error;
}

export async function insertSlide(item) {
  const { error } = await supabase.from('slideshow_photos').insert([item]);
  if (error) throw error;
}

export async function submitRegistration(item) {
  const { error } = await supabase.from('registrations').insert([item]);
  if (error) throw error;
}

export async function deleteRow(table, id) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}

export function exportRegistrationsCsv(rows) {
  const headers = ['Ref Code', 'Type', 'Applicant Name', 'Father Name', 'Place', 'Program / Faculty', 'Phone', 'Submitted At'];
  const csvRows = [
    headers.join(','),
    ...rows.map(r => [
      r.ref_code, r.reg_type, r.applicant_name, r.father_name || '', r.place, r.target_program, r.phone, r.created_at
    ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(','))
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jamia_registrations_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
