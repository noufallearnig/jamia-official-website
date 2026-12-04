import './styles/theme.css';
import { createIcons, icons } from 'lucide';
import { isSupabaseConfigured } from './lib/supabase.js';
import { getActiveSession, signInAdmin, signOutAdmin, onAuthChange } from './services/authService.js';
import {
  fetchAllPublicData, fetchRegistrations, upsertNews, upsertProgram,
  insertPortfolio, likePortfolio, insertLecture, insertSlide,
  submitRegistration, deleteRow, exportRegistrationsCsv
} from './services/cmsService.js';
import { uploadCampusPhoto, uploadAudioLecture } from './services/mediaService.js';
import {
  SCHOLAR_SLIDES, UNIVERSITY_CONTACT, INSTITUTIONS, DEPARTMENTS,
  FACILITIES, AUDIO_CATEGORIES, ADVISOR_MAP
} from './data/universityData.js';
import { I18N } from './i18n/translations.js';

const state = {
  view: 'home',
  lang: 'en',
  session: null,
  loading: true,
  news: [],
  programs: [],
  portfolios: [],
  lectures: [],
  slides: SCHOLAR_SLIDES,
  dbSlidesRaw: [],
  registrations: [],
  slideIdx: 0,
  advisorGoal: 'hifz',
  lunarDay: 14,
  deptQuery: '',
  facCat: 'all',
  audioCat: 'all',
  audioQuery: '',
  activeLecture: null,
  portCat: 'all',
  newsCat: 'all',
  cmsTab: 'news',
  editing: null,
  fontScale: 1
};

const audioEl = new Audio();
audioEl.preload = 'metadata';

const esc = s => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
const t = key => (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
const loc = obj => (typeof obj === 'string' ? obj : (obj && (obj[state.lang] || obj.en)) || '');

function toast(msg, isErr = false) {
  let el = document.getElementById('prodToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'prodToast';
    el.className = 'fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-2xl border transition';
    document.body.appendChild(el);
  }
  el.className = `fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-2xl border ${isErr ? 'bg-rose-900 text-white border-rose-500' : 'bg-jamiaDeep text-white border-jamiaGold/60'}`;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window._tTimer);
  window._tTimer = setTimeout(() => { el.style.display = 'none'; }, 3500);
}

async function refreshData() {
  state.loading = true;
  const pub = await fetchAllPublicData();
  state.news = pub.news;
  state.programs = pub.programs;
  state.portfolios = pub.portfolios;
  state.lectures = pub.lectures;
  state.slides = pub.slides;
  state.dbSlidesRaw = pub.dbSlidesRaw || [];
  if (!state.activeLecture && state.lectures.length) state.activeLecture = state.lectures[0];
  if (state.session) {
    state.registrations = await fetchRegistrations();
  } else {
    state.registrations = [];
  }
  state.loading = false;
  render();
}

function renderHeader() {
  const navItems = [
    ['home', 'navHome'], ['academics', 'navAcademics'], ['programs', 'navPrograms'],
    ['audio', 'navAudio'], ['students', 'navStudents'], ['news', 'navNews'], ['admissions', 'navAdmissions']
  ];
  return `
    <div class="bg-jamiaDeep text-slate-300 text-xs border-b border-jamiaRoyal/60">
      <div class="max-w-7xl mx-auto px-5 sm:px-8 py-2 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-jamiaGoldLight font-medium truncate">
          <i data-lucide="map-pin" class="w-3.5 h-3.5 shrink-0"></i>
          <span class="truncate">${t('topLocation')}</span>
        </div>
        <div class="flex items-center gap-2.5 shrink-0">
          <div class="inline-flex items-center bg-jamiaNavy border border-jamiaRoyal rounded-full p-0.5">
            ${['en','ml','ar'].map(l => `
              <button data-lang="${l}" class="lang-btn px-2.5 py-0.5 rounded-full text-[11px] transition ${state.lang===l ? 'font-semibold bg-jamiaGold text-jamiaDeep' : 'text-slate-300 hover:text-white'}">${l==='en'?'EN':l==='ml'?'മലയാളം':'العربية'}</button>
            `).join('')}
          </div>
          <div class="inline-flex items-center gap-1 border-l border-jamiaRoyal pl-2.5">
            <button id="btnFontDec" class="px-1.5 py-0.5 rounded hover:bg-jamiaRoyal text-[11px] font-semibold">A-</button>
            <button id="btnFontInc" class="px-1.5 py-0.5 rounded hover:bg-jamiaRoyal text-[11px] font-semibold">A+</button>
            <button id="btnTheme" class="p-1 rounded hover:bg-jamiaRoyal" title="Dark/Light"><i data-lucide="moon" class="w-3.5 h-3.5"></i></button>
          </div>
        </div>
      </div>
    </div>

    <header class="sticky top-0 z-40 bg-jamiaSandstone/95 dark:bg-slate-900/95 backdrop-blur-lg border-b border-jamiaWarmStone dark:border-slate-800 shadow-sm">
      <div class="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-3">
        <button data-nav="home" class="nav-btn flex items-center gap-3 text-left shrink-0">
          <img src="${UNIVERSITY_CONTACT.officialLogo}" alt="Jamia Logo" class="w-11 h-11 object-contain" />
          <div>
            <div class="font-serif font-bold text-sm sm:text-base text-jamiaNavy dark:text-jamiaGoldLight leading-tight">${t('brandName')}</div>
            <div class="text-[10px] uppercase tracking-[0.2em] text-jamiaTerracotta dark:text-slate-400 font-semibold">${t('brandSub')}</div>
          </div>
        </button>

        <nav class="hidden xl:flex items-center gap-1 whitespace-nowrap">
          ${navItems.map(([id, key]) => `
            <button data-nav="${id}" class="nav-btn px-2.5 py-2 text-sm whitespace-nowrap transition ${state.view===id ? 'tab-active' : 'text-slate-700 dark:text-slate-200 hover:text-jamiaNavy'}">${t(key)}</button>
          `).join('')}
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <button data-nav="admin" class="nav-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-transparent border-2 border-jamiaGold/85 hover:bg-jamiaGold/15 text-jamiaNavy dark:text-jamiaGoldLight text-xs font-semibold whitespace-nowrap transition">
            <i data-lucide="${state.session ? 'unlock' : 'shield-check'}" class="w-4 h-4 text-jamiaGold"></i>
            <span>${state.session ? 'Admin Live' : t('navAdmin')}</span>
          </button>
          <button id="btnMobileToggle" class="xl:hidden p-2 rounded-xl border border-jamiaWarmStone dark:border-slate-700"><i data-lucide="menu" class="w-5 h-5"></i></button>
        </div>
      </div>
      <div id="mobileDrawer" class="hidden xl:hidden border-t border-jamiaWarmStone dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3 space-y-1">
        ${navItems.map(([id, key]) => `<button data-nav="${id}" class="nav-btn block w-full text-left px-3 py-2 rounded-lg text-sm font-medium hover:bg-jamiaSandstone dark:hover:bg-slate-800">${t(key)}</button>`).join('')}
      </div>
    </header>
  `;
}

function renderHome() {
  const slide = state.slides[state.slideIdx % state.slides.length] || SCHOLAR_SLIDES[0];
  const rec = ADVISOR_MAP[state.advisorGoal];
  return `
    <section class="relative overflow-hidden bg-jamiaDeep text-white min-h-[78vh] flex items-center">
      <img src="${UNIVERSITY_CONTACT.campusBuilding}" alt="Jamia Campus" class="absolute inset-0 w-full h-full object-cover opacity-20" onerror="this.src='/images/slide_1_grand_stage.jpg';" />
      <div class="absolute inset-0 bg-gradient-to-br from-jamiaDeep/98 via-jamiaNavy/92 to-jamiaRoyal/85"></div>
      <div class="absolute inset-0 jamia-pattern opacity-40"></div>
      <div class="relative max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 grid lg:grid-cols-12 gap-12 items-center w-full">
        <div class="lg:col-span-7 space-y-6">
          <div class="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/10 border border-jamiaGold/50 text-jamiaGoldLight">
            <span class="arabic-text text-lg sm:text-xl font-bold">نَفْسِي فِدَاكَ يَا رَسُولَ اللَّهِ ﷺ</span>
          </div>
          <h1 class="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight">${t('heroTitle')}</h1>
          <p class="text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">${t('heroDesc')}</p>
          <div class="flex flex-wrap items-center gap-4 pt-2">
            <button data-nav="academics" class="nav-btn px-7 py-3.5 rounded-2xl bg-jamiaGold hover:bg-amber-400 text-jamiaDeep font-semibold text-sm shadow-xl transition">${t('ctaAcademics')}</button>
            <a href="${UNIVERSITY_CONTACT.youtubeChannel}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition">
              <i data-lucide="play" class="w-4 h-4 text-jamiaGoldLight"></i> ${t('ctaWatchFilm')}
            </a>
            <button data-nav="admissions" class="nav-btn px-4 py-3 text-sm font-medium text-jamiaGoldLight hover:text-white">${t('ctaAdmissions')} →</button>
          </div>
        </div>
        <div class="lg:col-span-5 relative">
          <div class="animate-float relative rounded-3xl overflow-hidden border border-jamiaGold/50 shadow-2xl bg-jamiaNavy">
            <img src="${UNIVERSITY_CONTACT.campusBuilding}" alt="Darul Swalath Campus" class="w-full aspect-[4/3] object-cover" onerror="this.src='/images/slide_1_grand_stage.jpg';" />
            <div class="absolute inset-0 bg-gradient-to-t from-jamiaDeep/92 via-transparent to-transparent"></div>
            <div class="absolute bottom-0 inset-x-0 p-6">
              <div class="text-[11px] uppercase tracking-[0.2em] text-jamiaGoldLight font-semibold">Official Campus • Thrissur</div>
              <div class="font-serif text-xl font-bold text-white mt-1">Darul Swalath Qur'an Academy & Dars</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="bg-jamiaDeep text-white py-20 jamia-pattern border-t border-jamiaRoyal/50">
      <div class="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-[0.2em] text-jamiaGoldLight">10th Anniversary & Convocation</span>
            <h2 class="font-serif text-3xl font-bold mt-1">${t('slideHeading')}</h2>
          </div>
          <div class="flex gap-2">
            <button id="btnSlidePrev" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-jamiaGold hover:text-jamiaDeep text-xs font-semibold">← Prev</button>
            <button id="btnSlideNext" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-jamiaGold hover:text-jamiaDeep text-xs font-semibold">Next →</button>
          </div>
        </div>
        <div class="relative rounded-3xl overflow-hidden border border-jamiaGold/45 shadow-2xl aspect-[21/10] bg-black">
          <img src="${esc(slide.src)}" alt="${esc(loc(slide.caption))}" class="w-full h-full object-cover ken-burns" />
          <div class="absolute inset-0 bg-gradient-to-t from-jamiaDeep/95 via-transparent to-transparent"></div>
          <div class="absolute bottom-0 inset-x-0 p-6 sm:p-10">
            <span class="px-3 py-1 rounded-full bg-jamiaGold/25 border border-jamiaGold/50 text-jamiaGoldLight text-[11px] font-bold uppercase">${esc(loc(slide.tag))}</span>
            <h3 class="font-serif text-xl sm:text-3xl font-bold mt-2">${esc(loc(slide.caption))}</h3>
          </div>
        </div>
        <div class="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
          ${state.slides.slice(0, 14).map((s, idx) => `
            <button data-slide="${idx}" class="slide-thumb rounded-xl overflow-hidden aspect-[16/10] border-2 ${idx===state.slideIdx ? 'border-jamiaGold scale-105' : 'border-white/15 opacity-60 hover:opacity-100'}">
              <img src="${esc(s.src)}" alt="Thumb" class="w-full h-full object-cover" />
            </button>
          `).join('')}
        </div>
      </div>
    </section>

    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-20 space-y-12">
      <h2 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white">${t('ecoTitle')}</h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
        ${INSTITUTIONS.map(i => `
          <div class="card-lift p-5 rounded-3xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800">
            <div class="text-[11px] font-bold uppercase text-jamiaGold">${esc(loc(i.faculty))}</div>
            <h3 class="font-serif font-bold text-base text-jamiaNavy dark:text-white mt-1.5">${esc(loc(i.name))}</h3>
            <p class="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">${esc(loc(i.desc))}</p>
          </div>
        `).join('')}
      </div>

      <div class="grid lg:grid-cols-12 gap-8">
        <div class="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-jamiaWarmStone dark:border-slate-800 p-7">
          <h3 class="font-serif text-2xl font-bold text-jamiaNavy dark:text-white mb-4">Academic Pathway Advisor</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-5">
            ${Object.entries({ hifz:'Quran Memorization', kitab:'Classical Kitab', women:"Women's Hifz", science:'Islam & Science', arabic:'Arabic & Dawah', hadith:'Hadith & Sunnah' }).map(([k, lbl]) => `
              <button data-goal="${k}" class="goal-btn px-3 py-2.5 rounded-xl border text-xs font-semibold text-left ${state.advisorGoal===k ? 'bg-jamiaNavy text-white border-jamiaNavy' : 'border-jamiaWarmStone dark:border-slate-700'}">${lbl}</button>
            `).join('')}
          </div>
          <div class="p-5 rounded-2xl bg-jamiaSandstone dark:bg-slate-800 border border-jamiaGold/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div class="font-serif text-lg font-bold text-jamiaNavy dark:text-white">${esc(rec.inst)}</div>
              <div class="text-xs text-slate-600 dark:text-slate-300 mt-1">${esc(rec.dept)} — ${esc(rec.track)}</div>
            </div>
            <button data-nav="${rec.nav}" class="nav-btn px-4 py-2 rounded-xl bg-jamiaNavy text-white text-xs font-semibold shrink-0">Explore →</button>
          </div>
        </div>

        <div class="lg:col-span-5 bg-jamiaDeep text-white rounded-3xl overflow-hidden border border-jamiaRoyal flex flex-col">
          <img src="/images/observatory.jpg" alt="Darul Swalath Aerial Observatory" class="h-44 w-full object-cover" />
          <div class="p-6 space-y-3">
            <h3 class="font-serif text-xl font-bold">Darul Swalath Aerial Observatory</h3>
            <p class="text-xs text-slate-300">Interactive Lunar Phase Explorer — Hijri Day ${state.lunarDay}</p>
            <input id="lunarInput" type="range" min="1" max="29" value="${state.lunarDay}" class="w-full accent-amber-400" />
          </div>
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-5">
          <h2 class="font-serif text-2xl font-bold text-jamiaNavy dark:text-white">${t('newsHomeTitle')} (Live DB)</h2>
          <button data-nav="news" class="nav-btn text-xs font-semibold text-jamiaNavy dark:text-jamiaGoldLight hover:underline">View All →</button>
        </div>
        <div class="grid md:grid-cols-3 gap-5">
          ${state.news.slice(0, 3).map(n => `
            <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800">
              <div class="text-[11px] font-bold text-jamiaGold">${esc(n.category)} • ${esc(n.date_label)}</div>
              <h3 class="font-serif font-bold text-base mt-1.5">${esc(n.title)}</h3>
              <p class="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-3">${esc(n.body)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderAcademics() {
  const q = state.deptQuery.toLowerCase();
  const depts = DEPARTMENTS.filter(d => loc(d.name).toLowerCase().includes(q) || d.tracks.some(tr => tr.toLowerCase().includes(q)));
  const facs = state.facCat === 'all' ? FACILITIES : FACILITIES.filter(f => f.cat === state.facCat);
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-14">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white">11 Academic Departments</h1>
        <input id="deptSearch" value="${esc(state.deptQuery)}" placeholder="Search departments or subjects..." class="px-4 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-full sm:w-72" />
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        ${depts.map(d => `
          <div class="card-lift p-6 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800">
            <div class="text-[11px] font-bold text-jamiaGold uppercase">Department ${String(d.id).padStart(2,'0')}</div>
            <h3 class="font-serif text-lg font-bold text-jamiaNavy dark:text-white mt-1 mb-3">${esc(loc(d.name))}</h3>
            <ul class="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              ${d.tracks.map(tr => `<li>• ${esc(tr)}</li>`).join('')}
            </ul>
          </div>
        `).join('')}
      </div>
      <div class="pt-8 border-t border-jamiaWarmStone dark:border-slate-800 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-serif text-2xl font-bold text-jamiaNavy dark:text-white">18 Smart Campus Facilities</h2>
          <div class="flex flex-wrap gap-1.5">
            ${['all','academic','tech','living','wellness'].map(c => `
              <button data-fcat="${c}" class="fac-btn px-3 py-1.5 rounded-full text-xs font-semibold ${state.facCat===c ? 'bg-jamiaNavy text-white' : 'bg-jamiaWarmStone dark:bg-slate-800'}">${c.toUpperCase()}</button>
            `).join('')}
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          ${facs.map(f => `<div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800 text-center text-xs font-semibold">${esc(loc(f.name))}</div>`).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderPrograms() {
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-12">
      <div>
        <span class="text-xs font-bold uppercase tracking-widest text-jamiaGold">International Meelad Campaign • Live Database</span>
        <h1 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white mt-1">Flagship Programs & Competitions</h1>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        ${state.programs.map(p => `
          <div class="card-lift p-6 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800 flex flex-col justify-between">
            <div>
              <div class="flex justify-between items-center mb-2">
                <span class="font-serif text-2xl font-bold text-jamiaGold">${esc(p.num)}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-jamiaSandstone dark:bg-slate-800 text-[11px] font-bold">${esc(p.program_type)}</span>
              </div>
              <h3 class="font-serif text-lg font-bold text-jamiaNavy dark:text-white">${esc(p.title)}</h3>
              <div class="text-xs text-jamiaGold mt-1">${esc(p.date_label)}</div>
              <p class="text-xs text-slate-600 dark:text-slate-400 mt-2">${esc(p.description)}</p>
            </div>
            <button data-nav="admissions" class="nav-btn mt-5 w-full py-2.5 rounded-xl bg-jamiaNavy text-white text-xs font-semibold">Register Online →</button>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderAudio() {
  const cur = state.activeLecture || state.lectures[0];
  const filtered = state.lectures.filter(l =>
    (state.audioCat === 'all' || l.category === state.audioCat) &&
    (l.title.toLowerCase().includes(state.audioQuery.toLowerCase()) || l.book.toLowerCase().includes(state.audioQuery.toLowerCase()))
  );
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-8">
      <div>
        <h1 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white">Digital Audio Class Library (Live Cloud MP3)</h1>
        <p class="text-sm text-slate-600 dark:text-slate-400 mt-1">Fathul Mueen Fiqh & Islamic Sciences recordings by Usthad Al Hafiz Dr. Usman Ahmed Al-Qasimi Al-Azhari.</p>
      </div>
      ${cur ? `
        <div class="rounded-3xl bg-gradient-to-r from-jamiaDeep to-jamiaRoyal text-white p-6 shadow-xl border border-jamiaGold/45 space-y-3">
          <div class="text-xs uppercase tracking-widest text-jamiaGoldLight font-bold">${esc(cur.book)} • ${esc(cur.category)}</div>
          <div class="arabic-text text-2xl font-bold">${esc(cur.title)}</div>
          <div class="text-xs text-slate-300">${esc(cur.instructor)}</div>
          ${cur.audio_url
            ? `<audio controls src="${esc(cur.audio_url)}" class="w-full mt-2"></audio>`
            : `<div class="text-xs bg-white/10 rounded-xl px-4 py-2.5 text-jamiaGoldLight">MP3 file not uploaded yet for this lecture — upload real MP3 via Admin CMS -> Audio Lectures tab!</div>`
          }
        </div>
      ` : ''}
      <div class="flex flex-wrap gap-2">
        ${AUDIO_CATEGORIES.map(c => `
          <button data-acat="${esc(c.id)}" class="acat-btn px-3.5 py-2 rounded-xl text-xs font-semibold ${state.audioCat===c.id ? 'bg-jamiaNavy text-white' : 'bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800'}">${c.emoji} ${esc(c.name)}</button>
        `).join('')}
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filtered.map(l => `
          <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border ${cur && cur.id===l.id ? 'border-jamiaGold shadow-md' : 'border-jamiaWarmStone dark:border-slate-800'}">
            <div class="flex justify-between text-[11px] font-bold text-jamiaGold"><span>${esc(l.book)}</span><span>${esc(l.duration)}</span></div>
            <div class="arabic-text text-xl font-bold mt-1.5">${esc(l.title)}</div>
            <div class="text-xs text-slate-500 mt-1 mb-4">${esc(l.instructor)}</div>
            <button data-lec-id="${l.id}" class="select-lec-btn px-4 py-2 rounded-xl bg-jamiaNavy text-white text-xs font-semibold">
              ${l.audio_url ? '▶ Stream MP3' : 'Select Lecture'}
            </button>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderStudents() {
  const list = state.portCat === 'all' ? state.portfolios : state.portfolios.filter(p => p.category === state.portCat);
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-10">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white">Student Creativity & Digital Portfolios</h1>
          <p class="text-sm text-slate-600 dark:text-slate-400">Live PostgreSQL showcase — submissions & likes persist permanently.</p>
        </div>
      </div>

      <form id="publicPortfolioForm" class="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800 grid md:grid-cols-5 gap-3 items-end">
        <input id="pTitle" required placeholder="Project Title *" class="px-3 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
        <input id="pAuthor" required placeholder="Student Name / Role *" class="px-3 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
        <input id="pDept" required placeholder="Department *" class="px-3 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
        <select id="pCat" class="px-3 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm">
          <option>Web & AI Innovation</option><option>Calligraphy & Art</option><option>Islamic Research</option><option>Quranic Media</option>
        </select>
        <button type="submit" class="py-2.5 rounded-xl bg-jamiaGold hover:bg-amber-400 text-jamiaDeep font-bold text-sm">+ Publish Work</button>
        <input id="pDesc" required placeholder="Short project summary..." class="md:col-span-5 px-3 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
      </form>

      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${list.map(p => `
          <div class="card-lift p-6 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800 flex flex-col justify-between">
            <div>
              <span class="px-2.5 py-1 rounded-full bg-jamiaSandstone dark:bg-slate-800 text-[11px] font-bold text-jamiaNavy dark:text-jamiaGoldLight">${esc(p.category)}</span>
              <h3 class="font-serif text-lg font-bold mt-3">${esc(p.title)}</h3>
              <div class="text-xs font-semibold text-jamiaGold mt-1">${esc(p.author)} • ${esc(p.department)}</div>
              <p class="text-xs text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">${esc(p.description)}</p>
            </div>
            <button data-like-id="${p.id}" class="like-btn mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline">
              ♥ ${p.likes || 0} Appreciations
            </button>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderNews() {
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-8">
      <h1 class="font-serif text-3xl font-bold text-jamiaNavy dark:text-white">News & Official Announcements</h1>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${state.news.map(n => `
          <article class="card-lift p-6 rounded-2xl bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800">
            <div class="text-[11px] font-bold text-jamiaGold">${esc(n.category)} • ${esc(n.date_label)} ${n.pinned ? '★' : ''}</div>
            <h2 class="font-serif text-lg font-bold mt-2">${esc(n.title)}</h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">${esc(n.body)}</p>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

function renderAdmissions() {
  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid lg:grid-cols-12 gap-8">
      <div class="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-jamiaWarmStone dark:border-slate-800 p-8 shadow-sm">
        <h1 class="font-serif text-2xl sm:text-3xl font-bold text-jamiaNavy dark:text-white">${t('admTitle')}</h1>
        <p class="text-xs text-slate-500 mt-1 mb-6">Applications save securely to PostgreSQL and appear privately in the Admin CMS Inbox.</p>
        <form id="prodAdmissionForm" class="space-y-4">
          <div class="grid sm:grid-cols-2 gap-4">
            <select id="rType" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/50 dark:bg-slate-800 text-sm">
              <option value="Admission">Admission Application</option>
              <option value="Program">Meelad / TIBYAN Program Registration</option>
            </select>
            <select id="rTarget" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/50 dark:bg-slate-800 text-sm">
              <option>Darul Swalath Qur'an Academy (Faculty of Kithab)</option>
              <option>Darul Swalath Hifz College Boys</option>
              <option>Darul Swalath Banath Hifz College</option>
              <option>Darul Swalath Dars</option>
              <option>TIBYAN Women's Qira'ath Competition</option>
              ${state.programs.map(p => `<option>${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="grid sm:grid-cols-2 gap-4">
            <input id="rName" required placeholder="Applicant Name (പേര്) *" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <input id="rFather" required placeholder="Father's Name (പിതാവിന്റെ പേര്) *" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <div class="grid sm:grid-cols-2 gap-4">
            <input id="rPlace" required placeholder="Place & District *" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <input id="rPhone" required placeholder="Mobile / WhatsApp *" class="px-3.5 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <button type="submit" class="w-full py-3 rounded-xl bg-jamiaGold hover:bg-amber-400 text-jamiaDeep font-bold text-sm">Submit Application →</button>
        </form>
      </div>

      <div class="lg:col-span-5 bg-jamiaDeep text-white rounded-3xl p-8 space-y-4">
        <span class="text-xs font-bold uppercase tracking-widest text-jamiaGoldLight">Official Contact</span>
        <h2 class="font-serif text-2xl font-bold">Campus Directory</h2>
        <p class="text-sm text-slate-300">${UNIVERSITY_CONTACT.address}</p>
        <p class="text-sm text-slate-300">${UNIVERSITY_CONTACT.phones.join(' | ')}</p>
        <p class="text-sm text-slate-300">TIBYAN Helpline: ${UNIVERSITY_CONTACT.tibyanHelpline}</p>
        <p class="text-sm text-jamiaGoldLight">${UNIVERSITY_CONTACT.email}</p>
      </div>
    </section>
  `;
}

function renderAdmin() {
  if (!state.session) {
    return `
      <section class="max-w-md mx-auto px-5 py-20">
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-jamiaWarmStone dark:border-slate-800 p-8 shadow-xl space-y-5">
          <div class="text-center">
            <img src="${UNIVERSITY_CONTACT.officialLogo}" alt="Logo" class="w-12 h-12 mx-auto mb-3" />
            <h1 class="font-serif text-2xl font-bold text-jamiaNavy dark:text-white">Admin CMS Sign In</h1>
            <p class="text-xs text-slate-500 mt-1">Sign in with the Supabase Admin account you created in Step 2.3.</p>
          </div>
          <form id="adminLoginForm" class="space-y-4">
            <input id="loginEmail" type="email" required placeholder="Admin Email" class="w-full px-4 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
            <input id="loginPass" type="password" required placeholder="Password" class="w-full px-4 py-2.5 rounded-xl border border-jamiaWarmStone dark:border-slate-700 bg-jamiaSandstone/40 dark:bg-slate-800 text-sm" />
            <button type="submit" class="w-full py-3 rounded-xl bg-jamiaNavy hover:bg-jamiaRoyal text-white font-semibold text-sm">Sign In Securely →</button>
          </form>
        </div>
      </section>
    `;
  }

  return `
    <section class="max-w-7xl mx-auto px-5 sm:px-8 py-12 space-y-8">
      <div class="flex flex-wrap items-center justify-between gap-4 bg-jamiaDeep text-white p-6 rounded-3xl">
        <div>
          <span class="text-xs font-bold uppercase tracking-widest text-jamiaGoldLight">Authenticated Session Active</span>
          <h1 class="font-serif text-2xl font-bold mt-1">University Admin CMS (${esc(state.session.user.email)})</h1>
        </div>
        <button id="btnAdminLogout" class="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-xs font-semibold">Sign Out</button>
      </div>

      <div class="flex flex-wrap gap-2">
        ${[['news','News'],['programs','Programs'],['slides','Slideshow & Photo Upload'],['lectures','Audio & MP3 Upload'],['registrations',`Registrations (${state.registrations.length})`]].map(([k, lbl]) => `
          <button data-ctab="${k}" class="ctab-btn px-4 py-2 rounded-xl text-xs font-semibold ${state.cmsTab===k ? 'bg-jamiaNavy text-white' : 'bg-white dark:bg-slate-900 border border-jamiaWarmStone dark:border-slate-800'}">${lbl}</button>
        `).join('')}
      </div>

      <div class="bg-white dark:bg-slate-900 rounded-3xl border border-jamiaWarmStone dark:border-slate-800 p-6">
        ${state.cmsTab === 'news' ? `
          <form id="cmsNewsForm" class="grid md:grid-cols-4 gap-3 mb-6">
            <input id="cnTitle" required placeholder="News Headline *" class="md:col-span-2 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <select id="cnCat" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800"><option>Events</option><option>Admissions</option><option>Competitions</option><option>Campus</option></select>
            <input id="cnDate" value="Dec 2026" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <textarea id="cnBody" required rows="2" placeholder="Details..." class="md:col-span-3 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800"></textarea>
            <button type="submit" class="rounded-xl bg-jamiaNavy text-white font-semibold text-xs py-2.5">+ Publish to DB</button>
          </form>
          <div class="space-y-2">${state.news.map(n => `
            <div class="p-3 rounded-xl border flex justify-between items-center gap-3">
              <div><div class="text-[11px] font-bold text-jamiaGold">${esc(n.category)} • ${esc(n.date_label)}</div><div class="font-semibold text-sm">${esc(n.title)}</div></div>
              <button data-del="news:${n.id}" class="del-row-btn px-3 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">Delete</button>
            </div>`).join('')}</div>
        ` : state.cmsTab === 'programs' ? `
          <form id="cmsProgForm" class="grid md:grid-cols-4 gap-3 mb-6">
            <input id="cpTitle" required placeholder="Program Title *" class="md:col-span-2 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <input id="cpType" value="Seminar" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <input id="cpDate" value="2026" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <textarea id="cpDesc" required rows="2" placeholder="Description..." class="md:col-span-3 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800"></textarea>
            <button type="submit" class="rounded-xl bg-jamiaNavy text-white font-semibold text-xs py-2.5">+ Add Program</button>
          </form>
          <div class="space-y-2">${state.programs.map(p => `
            <div class="p-3 rounded-xl border flex justify-between items-center gap-3">
              <div><div class="text-[11px] font-bold text-jamiaGold">${esc(p.num)} • ${esc(p.program_type)}</div><div class="font-semibold text-sm">${esc(p.title)}</div></div>
              <button data-del="programs:${p.id}" class="del-row-btn px-3 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">Delete</button>
            </div>`).join('')}</div>
        ` : state.cmsTab === 'slides' ? `
          <form id="cmsSlideForm" class="grid md:grid-cols-3 gap-3 mb-6">
            <input id="csFile" type="file" accept="image/*" required class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <input id="csTag" required placeholder="Badge Tag (e.g., Scholars Dais)" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <input id="csCap" required placeholder="Slide Caption *" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <button type="submit" class="md:col-span-3 py-2.5 rounded-xl bg-jamiaGold text-jamiaDeep font-bold text-xs">Upload Photo to Supabase Storage & Add to Slideshow</button>
          </form>
          <div class="grid sm:grid-cols-3 gap-3">${state.dbSlidesRaw.map(s => `
            <div class="p-2 rounded-xl border space-y-2">
              <img src="${esc(s.image_url)}" class="h-32 w-full object-cover rounded-lg" />
              <div class="flex justify-between items-center"><span class="text-xs font-semibold truncate">${esc(s.tag_en)}</span><button data-del="slideshow_photos:${s.id}" class="del-row-btn text-xs text-rose-600 font-semibold">Delete</button></div>
            </div>`).join('') || '<div class="text-xs text-slate-500">Upload your first dynamic photo above—it will automatically appear at the front of the Homepage Slideshow!</div>'}</div>
        ` : state.cmsTab === 'lectures' ? `
          <form id="cmsLecForm" class="grid md:grid-cols-4 gap-3 mb-6">
            <input id="clTitle" required placeholder="Lecture Title (Arabic/English) *" class="md:col-span-2 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <select id="clCat" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800">${AUDIO_CATEGORIES.filter(c=>c.id!=='all').map(c=>`<option>${esc(c.id)}</option>`).join('')}</select>
            <input id="clBook" value="FATHUL MUEEN" class="px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <input id="clFile" type="file" accept="audio/*" class="md:col-span-3 px-3 py-2 rounded-xl border text-sm dark:bg-slate-800" />
            <button type="submit" class="rounded-xl bg-jamiaNavy text-white font-semibold text-xs py-2.5">+ Upload MP3 & Save</button>
          </form>
          <div class="space-y-2">${state.lectures.map(l => `
            <div class="p-3 rounded-xl border flex justify-between items-center gap-3">
              <div><div class="text-[11px] font-bold text-jamiaGold">${esc(l.book)} • ${l.audio_url ? 'MP3 Live' : 'No MP3 yet'}</div><div class="font-semibold text-sm">${esc(l.title)}</div></div>
              <button data-del="audio_lectures:${l.id}" class="del-row-btn px-3 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">Delete</button>
            </div>`).join('')}</div>
        ` : `
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-serif font-bold text-lg">Private Registrations Inbox</h3>
            <button id="btnExportCsv" class="px-4 py-2 rounded-xl bg-jamiaNavy text-white text-xs font-semibold">Download CSV (Excel)</button>
          </div>
          <div class="overflow-x-auto"><table class="w-full text-left text-xs sm:text-sm">
            <thead><tr class="border-b text-slate-500"><th class="py-2">Ref</th><th>Type</th><th>Applicant</th><th>Target</th><th>Phone</th></tr></thead>
            <tbody>${state.registrations.map(r => `<tr class="border-b"><td class="py-2 font-mono text-jamiaGold">${esc(r.ref_code)}</td><td>${esc(r.reg_type)}</td><td>${esc(r.applicant_name)} (${esc(r.place)})</td><td>${esc(r.target_program)}</td><td>${esc(r.phone)}</td></tr>`).join('')}</tbody>
          </table></div>
        `}
      </div>
    </section>
  `;
}

function render() {
  const views = {
    home: renderHome, academics: renderAcademics, programs: renderPrograms,
    audio: renderAudio, students: renderStudents, news: renderNews,
    admissions: renderAdmissions, admin: renderAdmin
  };
  document.getElementById('app').innerHTML = `
    ${renderHeader()}
    <main class="flex-1">${(views[state.view] || renderHome)()}</main>
    <footer class="bg-jamiaDeep text-slate-400 text-xs text-center py-6 border-t border-jamiaRoyal mt-12">
      © 2026 Jamia Imam Navavi (RA) — Venmenad, Pavaratty, Thrissur. Production Portal (${isSupabaseConfigured ? 'Supabase Live' : 'Offline Mode'}).
    </footer>
  `;
  createIcons({ icons });
}

document.addEventListener('click', async (e) => {
  const nav = e.target.closest('.nav-btn');
  if (nav) { state.view = nav.dataset.nav; window.scrollTo({ top: 0, behavior: 'smooth' }); render(); return; }

  const lang = e.target.closest('.lang-btn');
  if (lang) {
    state.lang = lang.dataset.lang;
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    render(); return;
  }

  if (e.target.closest('#btnMobileToggle')) { document.getElementById('mobileDrawer')?.classList.toggle('hidden'); return; }
  if (e.target.closest('#btnTheme')) { document.documentElement.classList.toggle('dark'); return; }
  if (e.target.closest('#btnFontInc')) { state.fontScale = Math.min(1.24, +(state.fontScale + 0.08).toFixed(2)); document.documentElement.style.setProperty('--font-scale', state.fontScale); return; }
  if (e.target.closest('#btnFontDec')) { state.fontScale = Math.max(0.86, +(state.fontScale - 0.08).toFixed(2)); document.documentElement.style.setProperty('--font-scale', state.fontScale); return; }

  if (e.target.closest('#btnSlidePrev')) { state.slideIdx = (state.slideIdx - 1 + state.slides.length) % state.slides.length; render(); return; }
  if (e.target.closest('#btnSlideNext')) { state.slideIdx = (state.slideIdx + 1) % state.slides.length; render(); return; }
  const th = e.target.closest('.slide-thumb');
  if (th) { state.slideIdx = Number(th.dataset.slide); render(); return; }

  const g = e.target.closest('.goal-btn');
  if (g) { state.advisorGoal = g.dataset.goal; render(); return; }

  const fc = e.target.closest('.fac-btn');
  if (fc) { state.facCat = fc.dataset.fcat; render(); return; }

  const ac = e.target.closest('.acat-btn');
  if (ac) { state.audioCat = ac.dataset.acat; render(); return; }

  const sl = e.target.closest('.select-lec-btn');
  if (sl) { state.activeLecture = state.lectures.find(x => x.id === sl.dataset.lecId); render(); return; }

  const lk = e.target.closest('.like-btn');
  if (lk) {
    try { await likePortfolio(lk.dataset.likeId); await refreshData(); toast('Appreciation saved!'); }
    catch (err) { toast(err.message, true); }
    return;
  }

  const ct = e.target.closest('.ctab-btn');
  if (ct) { state.cmsTab = ct.dataset.ctab; render(); return; }

  if (e.target.closest('#btnAdminLogout')) { await signOutAdmin(); state.session = null; state.registrations = []; render(); toast('Signed out.'); return; }
  if (e.target.closest('#btnExportCsv')) { exportRegistrationsCsv(state.registrations); toast('CSV exported!'); return; }

  const dl = e.target.closest('.del-row-btn');
  if (dl) {
    const [tbl, id] = dl.dataset.del.split(':');
    try { await deleteRow(tbl, id); await refreshData(); toast('Deleted from database!'); }
    catch (err) { toast(err.message, true); }
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'deptSearch') { state.deptQuery = e.target.value; render(); document.getElementById('deptSearch')?.focus(); }
  if (e.target.id === 'lunarInput') { state.lunarDay = Number(e.target.value); render(); }
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    if (e.target.id === 'adminLoginForm') {
      state.session = await signInAdmin(document.getElementById('loginEmail').value.trim(), document.getElementById('loginPass').value);
      await refreshData();
      toast('Welcome Admin! Session active.');
    } else if (e.target.id === 'prodAdmissionForm') {
      const ref = (document.getElementById('rType').value === 'Admission' ? 'ADM-' : 'JIN-') + Math.floor(100000 + Math.random() * 900000);
      await submitRegistration({
        ref_code: ref,
        reg_type: document.getElementById('rType').value,
        applicant_name: document.getElementById('rName').value.trim(),
        father_name: document.getElementById('rFather').value.trim(),
        place: document.getElementById('rPlace').value.trim(),
        target_program: document.getElementById('rTarget').value,
        phone: document.getElementById('rPhone').value.trim()
      });
      e.target.reset();
      if (state.session) await refreshData();
      toast(`Submitted securely! Reference: ${ref}`);
    } else if (e.target.id === 'publicPortfolioForm') {
      await insertPortfolio({
        title: document.getElementById('pTitle').value.trim(),
        author: document.getElementById('pAuthor').value.trim(),
        department: document.getElementById('pDept').value.trim(),
        category: document.getElementById('pCat').value,
        description: document.getElementById('pDesc').value.trim(),
        likes: 1
      });
      await refreshData();
      toast('Student portfolio published live to PostgreSQL!');
    } else if (e.target.id === 'cmsNewsForm') {
      await upsertNews({
        title: document.getElementById('cnTitle').value.trim(),
        category: document.getElementById('cnCat').value,
        date_label: document.getElementById('cnDate').value.trim(),
        body: document.getElementById('cnBody').value.trim(),
        pinned: true
      });
      await refreshData();
      toast('Announcement published live!');
    } else if (e.target.id === 'cmsProgForm') {
      await upsertProgram({
        num: String(state.programs.length + 1).padStart(2, '0'),
        title: document.getElementById('cpTitle').value.trim(),
        program_type: document.getElementById('cpType').value.trim(),
        date_label: document.getElementById('cpDate').value.trim(),
        description: document.getElementById('cpDesc').value.trim()
      });
      await refreshData();
      toast('Program added live!');
    } else if (e.target.id === 'cmsSlideForm') {
      const file = document.getElementById('csFile').files[0];
      toast('Uploading photo to Cloud Storage...');
      const url = await uploadCampusPhoto(file);
      await insertSlide({
        image_url: url,
        tag_en: document.getElementById('csTag').value.trim(),
        caption_en: document.getElementById('csCap').value.trim(),
        sort_order: 1
      });
      await refreshData();
      toast('Photo uploaded & added to Homepage Slideshow!');
    } else if (e.target.id === 'cmsLecForm') {
      const file = document.getElementById('clFile').files[0];
      let url = '';
      if (file) {
        toast('Uploading MP3 to Cloud Storage...');
        url = await uploadAudioLecture(file);
      }
      await insertLecture({
        title: document.getElementById('clTitle').value.trim(),
        category: document.getElementById('clCat').value,
        book: document.getElementById('clBook').value.trim(),
        audio_url: url
      });
      await refreshData();
      toast('Audio lecture saved to database!');
    }
  } catch (err) {
    toast(err.message || 'Action failed', true);
  }
});

// Boot with persistent session check
(async () => {
  state.session = await getActiveSession();
  onAuthChange(async (sess) => {
    state.session = sess;
    if (sess) state.registrations = await fetchRegistrations();
    render();
  });
  await refreshData();
})();
