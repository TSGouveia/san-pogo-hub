// Código partilhado do SanHub: lista de guias, dados do jogo e utilitários.
// Os dados (raids, eventos, GBL, códigos) vêm do branch "data" do san-pogodex, que se atualiza sozinho.
const ROOT = document.documentElement.dataset.root || '';

const GUIDES = [
  { id: 'gbl', name: 'Ranks da GBL', q: 'Vitórias do rank 1 ao 20', n: '75', unit: 'vitórias' },
  { id: 'raids', name: 'Raids de agora', q: 'CP do 100% e quantos treinadores levar', n: '100%', unit: 'IV' },
  { id: 'niveis', name: 'Subir de nível', q: 'XP total até ao nível 80', n: '203,4', unit: 'milhões de XP' },
  { id: 'amizade', name: 'Amizade', q: 'Até Best Friends, a interagir todos os dias', n: '90', unit: 'dias' },
  { id: 'trocas', name: 'Trocas e Lucky', q: 'Shiny que te falta, com um Best Friend', n: '40 000', unit: 'de Stardust' },
  { id: 'megas', name: 'Megas', q: 'Megaevoluções até ao Max Level', n: '30', unit: 'vezes' },
  { id: 'tipos', name: 'Tipos', q: 'Dano contra uma dupla fraqueza', n: '×2,56', unit: 'de dano' },
];

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));

// "+0900" sem dois pontos não é lido em todos os browsers; sem fuso = hora local
const date = s => new Date(String(s).replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MONTH = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const shortDay = d => `${d.getDate()} ${MONTH[d.getMonth()]}`;
const day = d => `${WEEK[d.getDay()]}, ${shortDay(d)}`;
const longDay = d => d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
const hour = d => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

async function gameData(file) {
  const urls = ['https://raw.githubusercontent.com/TSGouveia/san-pogodex/data/files/', 'https://cdn.jsdelivr.net/gh/TSGouveia/san-pogodex@data/files/'];
  for (const u of urls) {
    try { const r = await fetch(`${u}${file}.min.json`); if (r.ok) return await r.json(); } catch { /* tenta o seguinte */ }
  }
  throw new Error(`Sem dados: ${file}`);
}

// ---------- GBL ----------
// Cópia da temporada 29, usada só se os dados não carregarem.
const RANKS_FALLBACK = ['Start', ...Array(5).fill('Complete 5 Battles'), ...Array(4).fill('Win 1 Battle'), 'Complete 5 Battles',
  'Win 5 Battles', 'Win 6 Battles', 'Win 7 Battles', 'Win 8 Battles', 'Complete 5 Battles', 'Win 10 Battles', 'Win 15 Battles', 'Win 20 Battles', 'Complete 5 Battles']
  .map((requirement, i) => ({ rank: String(i + 1), requirement }))
  .concat([['Ace', 2000], ['Veteran', 2500], ['Expert', 2750], ['Legend', 3000]].map(([rank, r]) => ({ rank, requirement: `Reach rating of ${r}+` })));

// steps: o que é preciso para chegar a cada rank; tiers: ranks por rating
function parseRanks(ranks) {
  const steps = [], tiers = [];
  for (const r of ranks || []) {
    const m = /^(Complete|Win) (\d+)/i.exec(r.requirement), t = /rating of ([\d,]+)/i.exec(r.requirement);
    if (/^\d+$/.test(r.rank) && m) steps.push({ rank: +r.rank, win: m[1].toLowerCase() === 'win', n: +m[2] });
    else if (t) tiers.push({ name: r.rank, rating: +t[1].replace(',', '') });
  }
  return { steps, tiers };
}
const sumWins = steps => steps.reduce((a, s) => a + (s.win ? s.n : 0), 0);
async function loadGbl() {
  let season = null, parsed = { steps: [] };
  try { season = await gameData('pvp'); parsed = parseRanks(season.ranks); } catch { /* usa a cópia */ }
  const live = parsed.steps.length > 0;
  return { season, live, ...(live ? parsed : parseRanks(RANKS_FALLBACK)) };
}

// ---------- Raids ----------
const tierName = t => {
  const m = /^(Shadow )?(\d)-Star/.exec(t);
  return m ? `${m[1] || ''}${m[2]} ${m[2] === '1' ? 'estrela' : 'estrelas'}` : t.replace(/ Raids?$/, '');
};
// 5 estrelas e Megas primeiro
const tierOrder = t => (/Mega|Primal|Elite/.test(t) ? 0 : 10 - (+(/(\d)-Star/.exec(t) || [])[1] || 5)) + (/^Shadow/.test(t) ? .5 : 0);
const bossName = n => n.replace(/ \S+ (20\d\d)$/, ' (traje)');
const trainers = b => b.estimator ? Math.max(1, Math.ceil(b.estimator)) : null;
const activeRaids = d => (d.current || [])
  .filter(b => (!b.startDate || date(b.startDate) <= new Date()) && (!b.endDate || date(b.endDate) > new Date()))
  .sort((a, b) => tierOrder(a.tier) - tierOrder(b.tier) || a.name.localeCompare(b.name));

// ---------- Peças comuns ----------
const ball = '<svg class="ball" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="8"/><path d="M5 50H95" stroke="currentColor" stroke-width="8"/><circle cx="50" cy="50" r="17" fill="#0a1120" stroke="currentColor" stroke-width="8"/></svg>';
document.querySelectorAll('[data-ball]').forEach(el => { el.outerHTML = ball; });

const more = $('#more');
if (more) more.innerHTML = GUIDES.filter(g => g.id !== more.dataset.here)
  .map(g => `<a class="btn" href="${ROOT}${g.id}/">${g.name}</a>`).join('');
