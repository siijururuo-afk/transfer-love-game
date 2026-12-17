(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D = window.STORY;
const flat = [];
D.chapters.forEach((c, ci) => c.items.forEach((it, ii) => flat.push({...it, ch: ci, idx: ii, g: flat.length})));
const TOTAL = flat.length;
const appOf = t => t.startsWith('theqoo') ? 'theqoo' : t.startsWith('youtube') ? 'youtube'
  : (t === 'tving' || t === 'interview') ? 'tving' : t === 'sms' ? 'messages' : t === 'kkt' ? 'kkt'
  : t === 'instagram' ? 'instagram' : t === 'photo' ? 'photos' : t === 'file' ? 'files' : 'notes';
flat.forEach(f => f.app = appOf(f.t));
// contiguous groups of same app
const groups = [];
flat.forEach(f => {
  const last = groups[groups.length - 1];
  if (last && last.app === f.app && last.ch === f.ch) { last.end = f.g; }
  else groups.push({app: f.app, ch: f.ch, start: f.g, end: f.g});
});
flat.forEach(f => f.group = groups.findIndex(g => f.g >= g.start && f.g <= g.end));

const APPS = {
  tving:{name:'TVING', glyph:'TVING', cls:'g-tving', dark:true},
  theqoo:{name:'theqoo', glyph:'theqoo', cls:'g-theqoo', dark:false},
  youtube:{name:'YouTube', glyph:'▶', cls:'g-youtube', dark:true},
  instagram:{name:'Instagram', glyph:'◎', cls:'g-instagram', dark:false},
  messages:{name:'메시지', glyph:'💬', cls:'g-messages', dark:false},
  kkt:{name:'KakaoTalk', glyph:'💬', cls:'g-kkt', dark:false},
  photos:{name:'사진', glyph:'✿', cls:'g-photos', dark:false},
  files:{name:'파일', glyph:'▤', cls:'g-files', dark:false},
  notes:{name:'메모', glyph:'✎', cls:'g-notes', dark:false},
};
const EP_TIME = ['21:47','22:03','21:38','22:21','21:52','22:09','21:44','22:17','21:58','22:26','20:58','19:47'];
const EP_DATE = ['11월 14일 금요일','11월 21일 금요일','11월 28일 금요일','12월 5일 금요일','12월 12일 금요일','12월 19일 금요일','12월 26일 금요일','1월 2일 금요일','1월 9일 금요일','1월 16일 금요일','1월 23일 금요일','1월 30일 금요일'];

let pos = 0, screen = 'lock', textCh = 0;
let likes = new Set();
try {
  pos = Math.min(TOTAL, Math.max(0, +localStorage.getItem('tl-pos') || 0));
  likes = new Set(JSON.parse(localStorage.getItem('tl-likes') || '[]'));
} catch (e) {}
const save = () => { try {
  localStorage.setItem('tl-pos', pos);
  localStorage.setItem('tl-likes', JSON.stringify([...likes]));
} catch (e) {} };
const cur = () => flat[Math.min(pos, TOTAL - 1)];
const nextItem = () => flat[pos] || null;
const epOf = g => flat[Math.min(g, TOTAL - 1)].ch;
const epStart = ci => flat.find(f => f.ch === ci).g;
const epEnd = ci => { const a = flat.filter(f => f.ch === ci); return a[a.length - 1].g + 1; };
const epLabel = ci => ci < 10 ? (ci + 1) + '화' : '번외 ' + (ci === 10 ? '상' : '하');

function chrome(dark) {
  $('#statusbar').classList.toggle('dark', !dark);
  $('#homebar').classList.toggle('dark', !dark);
  const ci = pos >= TOTAL ? 11 : cur().ch;
  $('#sb-time').textContent = EP_TIME[ci];
}
let toastTimer;
function toast(html) {
  const t = $('#toast'); t.innerHTML = html; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2600);
}
function notifyApp(app) {
  const a = APPS[app];
  toast(`<span class="n-icon ${a.cls}" style="width:38px;height:38px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:#fff;flex:none">${a.glyph}</span><span><b>${a.name}</b><br>새로운 이야기가 도착했어요</span>`);
}

/* ---------- lock ---------- */
function renderLock() {
  screen = 'lock'; chrome(true);
  const n = nextItem(), ci = n ? n.ch : 11;
  const a = n ? APPS[n.app] : APPS.tving;
  $('#screen').innerHTML = `
  <div class="lock" id="lock">
    <div class="lock-date">${EP_DATE[ci]}</div>
    <div class="lock-time">${EP_TIME[ci]}</div>
    <div class="notif-stack">
      <button class="notif" data-act="unlock">
        <span class="n-icon ${a.cls}">${a.glyph}</span>
        <span style="flex:1"><b>${a.name}<small>지금</small></b>
        <p>${pos >= TOTAL ? '환승연애, 마지막 이야기까지 모두 읽었어요' : pos === 0 ? '환승연애10 첫 방송이 시작됐어요' : '환승연애 ' + epLabel(ci) + ' · 새로운 이야기가 도착했어요'}</p></span>
      </button>
      <button class="notif" data-act="chapters">
        <span class="n-icon g-chapters">▦</span>
        <span style="flex:1"><b>에피소드<small>${Math.round(pos / TOTAL * 100)}%</small></b>
        <p>${pos} / ${TOTAL} · ${epLabel(ci)} 진행 중</p></span>
      </button>
    </div>
    <div class="lock-bottom"><span class="lock-round">🔦</span><span class="lock-round">📷</span></div>
    <div class="lock-hint">위로 쓸어올려 열기</div>
  </div>`;
  $('#lock').addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'chapters') renderChapters(); else renderHome();
  });
}

/* ---------- home ---------- */
function icon(app, extra) {
  const a = APPS[app];
  const badge = nextItem() && nextItem().app === app ? '<span class="badge">1</span>' : '';
  return `<button class="app-icon" data-app="${app}"><span class="glyph ${a.cls}">${a.glyph}${badge}</span>${extra === false ? '' : a.name}</button>`;
}
function renderHome() {
  screen = 'home'; chrome(true);
  const ci = pos >= TOTAL ? 11 : cur().ch;
  const pct = Math.round((pos - epStart(ci)) / (epEnd(ci) - epStart(ci)) * 100);
  $('#screen').innerHTML = `
  <div class="home">
    <button class="widget" id="continue">
      <small>환승연애10 · ${epLabel(ci)}</small>
      <h2>${pos >= TOTAL ? '다 읽었어요' : pos === 0 ? '첫 방송 시작하기' : '이어서 보기'}</h2>
      <p>${D.chapters[ci].title} · 전체 ${Math.round(pos / TOTAL * 100)}%</p>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </button>
    <div class="apps">
      ${icon('tving')}${icon('theqoo')}${icon('youtube')}${icon('instagram')}
      ${icon('photos')}${icon('files')}${icon('notes')}
      <button class="app-icon" data-go="chapters"><span class="glyph g-chapters">▦</span>에피소드</button>
      <button class="app-icon" data-go="text"><span class="glyph g-text">Aa</span>텍스트 모드</button>
      <button class="app-icon" data-deco="캘린더"><span class="glyph g-calendar">금<b>14</b></span>캘린더</button>
      <button class="app-icon" data-deco="시계"><span class="glyph g-clock">◷</span>시계</button>
      <button class="app-icon" data-go="lock"><span class="glyph g-settings">⚙</span>잠금 화면</button>
    </div>
    <div class="dots">● ○</div>
    <div class="dock">
      <button class="app-icon" data-deco="전화"><span class="glyph g-phone">📞</span></button>
      <button class="app-icon" data-deco="Safari"><span class="glyph g-safari">🧭</span></button>
      ${icon('messages', false)}${icon('kkt', false)}
    </div>
  </div>`;
  $('#continue').onclick = () => pos >= TOTAL ? renderChapters() : renderStory(true);
  document.querySelectorAll('[data-app]').forEach(b => b.onclick = () => {
    const app = b.dataset.app, n = nextItem();
    if (n && n.app === app) renderStory(true);
    else if (flat.slice(0, pos).some(f => f.app === app)) { toast(`<span>${APPS[app].name} · 지난 이야기는 이어보기에서 순서대로 나와요</span>`); renderStory(false); }
    else toast(`<span>${APPS[app].name} · 아직 새 소식이 없어요</span>`);
  });
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () =>
    b.dataset.go === 'chapters' ? renderChapters() : b.dataset.go === 'text' ? renderText() : renderLock());
  document.querySelectorAll('[data-deco]').forEach(b => b.onclick = () =>
    toast(`<span>${b.dataset.deco} · 우석의 폰이라 함부로 볼 수 없어요</span>`));
}

/* ---------- story ---------- */
function bodyOf(f) { return f.s ? f.x.replace(new RegExp('^' + f.s + '[：:]\\s*'), '') : f.x; }
function likeBtn(f, label, cls) {
  const on = likes.has(f.g);
  return `<button class="${cls || ''} ${on ? 'liked' : ''}" data-like="${f.g}">${label}${on ? ' ♥' : ''}</button>`;
}
function itemHTML(f, isLatest, groupItems) {
  const x = esc(f.x);
  switch (f.t) {
    case 'tving': return `<div class="sub-line ${isLatest ? 'latest' : ''}">${x}</div>`;
    case 'interview': {
      if (f.x.startsWith('Q.')) return `<div class="interview-card"><span class="who">Q</span><div class="q">${esc(f.x.slice(2).trim())}</div></div>`;
      if (/采访$/.test(f.x)) return `<div class="interview-card" style="text-align:center"><span class="who blue">인터뷰</span><p><b>${x}</b></p></div>`;
      return `<div class="interview-card">${f.s ? `<span class="who ${f.s === '承衍' ? 'blue' : ''}">${esc(f.s)}</span>` : ''}<p>${esc(bodyOf(f))}</p></div>`;
    }
    case 'theqoo_post': {
      const first = groupItems[0] === f;
      if (first) return `<div class="tq-post"><h3>${x.replace(/^\[|\]$/g, '')}</h3>
        <div class="tq-meta"><span>익명의 더쿠</span><span>조회 ${1200 + f.g * 7 % 48000}</span><span>추천 ${40 + f.g % 900}</span></div>
        <div class="tq-actions">${likeBtn(f, '추천 ' + (40 + f.g % 900))}<button data-like="${f.g}">댓글 쓰기</button></div></div>`;
      return `<div class="tq-post" style="border-bottom:none;padding-top:0"><p class="tq-body">${x}</p></div>`;
    }
    case 'theqoo_comment': {
      if (/^评论/.test(f.x)) return `<div class="tq-count">${x}</div>`;
      if (/^\d+\.\s/.test(f.x)) return `<div class="tq-comment"><div class="c-meta"><b>${x}</b><span>추천 ${f.g % 300}</span></div></div>`;
      const reply = f.x.startsWith('ㄴ');
      return `<div class="tq-comment ${reply ? 'reply' : ''}"><div class="c-meta"><b>익명의 더쿠</b><span>${likeBtn(f, '추천 ' + (f.g % 400))}</span></div><p>${esc(reply ? f.x.slice(1) : f.x)}</p></div>`;
    }
    case 'youtube_post': {
      const first = groupItems[0] === f;
      if (first && f.x !== '（YouTube视频）') return `<div class="yt-title">${x.replace(/^\[|\]$/g, '')}</div>
        <div class="yt-channel"><span class="yt-ava">승</span><span><b>승석 커플</b><small>구독자 ${12 + f.ch}만 명</small></span>
        <button class="yt-sub" data-like="${f.g}">${likes.has(f.g) ? '구독 중' : '구독'}</button></div>`;
      return `<div class="yt-title" style="font-size:15px;color:#ccc">${x}</div>`;
    }
    case 'youtube_comment': {
      if (/^评论/.test(f.x)) return `<div class="tq-count" style="color:#fff">${x}</div>`;
      const reply = f.x.startsWith('ㄴ');
      const hues = ['#7c4dff', '#00bfa5', '#ff6d00', '#2962ff', '#c51162', '#558b2f'];
      return `<div class="yt-comment"><span class="ava" style="background:${hues[f.g % 6]}">익</span>
        <div><small>@익명의시청자${f.g % 90 + 10} · ${1 + f.g % 23}시간 전</small><p>${esc(reply ? f.x.slice(1) : f.x)}</p>
        <div class="yt-like">${likeBtn(f, '👍 ' + (f.g % 2000))} &nbsp; 답글</div></div></div>`;
    }
    case 'sms': {
      const out = f.x === '发送完毕';
      return `<div class="bubble-ios ${out ? 'green' : 'in'}">${x}</div>`;
    }
    case 'kkt': {
      const me = f.s === '宇硕';
      const prev = flat[f.g - 1];
      const grouped = prev && prev.t === 'kkt' && prev.s === f.s;
      const next = flat[f.g + 1];
      const showStamp = !next || next.t !== 'kkt' || next.s !== f.s;
      return `<div class="kkt-msg ${me ? 'me' : ''}">
        <span class="avatar ${grouped ? 'hidden' : ''}"></span>
        <span class="kkt-col">${!me && !grouped ? `<span class="kkt-name">${esc(f.s || '익명')}</span>` : ''}
        <span class="kkt-bubble">${esc(bodyOf(f))}</span></span>
        <span class="kkt-stamp">${me ? '<span class="kkt-unread">1</span>' : ''}${showStamp ? EP_TIME[f.ch] : ''}</span></div>`;
    }
    case 'instagram':
      return `<div class="ig-post-head"><span class="ig-ring"><i>승</i></span><b>seungseok.official</b></div>
        <div class="ig-img">${x}</div>
        <div class="ig-actions"><button class="${likes.has(f.g) ? 'liked' : ''}" data-like="${f.g}">${likes.has(f.g) ? '♥' : '♡'}</button><span>💬</span><span>➤</span></div>
        <div class="ig-caption"><b>seungseok.official</b>${x}</div>`;
    case 'photo':
      return `<div class="photo-card"><div class="photo-img">🏔</div><p>${x}</p>
        <p style="padding-top:0"><button data-like="${f.g}" style="color:#fff">${likes.has(f.g) ? '♥ 좋아요' : '♡ 좋아요'}</button></p></div>`;
    case 'file':
      return `<p>${x}</p>`;
    case 'memo':
      return `<p class="${f.idx === 0 ? 'note-title' : ''}">${x}</p>`;
    default: return `<div class="sub-line">${x}</div>`;
  }
}
function headHTML(app, ci) {
  const back = `<button class="back" id="to-home" aria-label="홈으로">‹</button>`;
  const tools = `<span class="spacer"></span><button class="head-btn" id="prev">↩ 이전</button><button class="head-btn" id="to-eps">에피소드</button>`;
  switch (app) {
    case 'tving': return `<div class="app-head">${back}<span class="tving-logo">TVING<i>.</i></span><span class="sub">환승연애10 ${epLabel(ci)}</span>${tools}</div>
      <div class="tving-stage"><span class="sil a"></span><span class="sil b"></span><span class="live-tag"><b>●</b> 본방송</span>
      <div class="stage-sub" id="stage-sub"></div></div>`;
    case 'theqoo': return `<div class="app-head">${back}<span class="theqoo-logo">theqoo<i>.</i></span>${tools}</div>
      <div class="theqoo-board"><b>스퀘어</b><span>핫게시판</span><span>연예</span><span>방송</span></div>`;
    case 'youtube': return `<div class="app-head">${back}<span class="title">▶ YouTube</span>${tools}</div>
      <div class="yt-player"><span class="live">LIVE</span><span class="dur">${EP_TIME[ci]}</span></div>`;
    case 'messages': return `<div class="msg-head" style="position:relative"><button class="back" id="to-home" style="position:absolute;left:12px;top:64px;font-size:26px;color:#0a84ff">‹</button><div class="ava">제</div><b>제작진</b> <span>›</span></div>`;
    case 'kkt': return `<div class="kkt-head"><button class="back" id="to-home">‹</button>
      <span class="room">승연 <small>2</small></span><span class="icons">⌕ ☰</span></div>`;
    case 'instagram': return `<div class="app-head">${back}<span class="ig-logo">Instagram</span>${tools}</div>`;
    case 'photos': return `<div class="app-head">${back}<span class="title">사진</span><span class="sub">환승연애 ${epLabel(ci)}</span>${tools}</div>`;
    case 'files': return `<div class="app-head">${back}<span class="title">파일</span><span class="sub">X 소개서</span>${tools}</div>`;
    case 'notes': return `<div class="app-head">${back}<span class="title notes-head">메모</span>${tools}</div>`;
  }
  return '';
}
function footHTML(app) {
  const n = nextItem();
  const label = !n ? '마지막 이야기예요' : '다음 이야기';
  const sub = n ? `${APPS[n.app].name} · ${epLabel(n.ch)} (${pos}/${TOTAL})` : `${TOTAL}/${TOTAL} 완독`;
  if (app === 'kkt') return `<div class="kkt-input"><button class="plus" id="prev2" title="이전">↩</button><button class="box" id="advance">메시지 입력</button><button class="send" id="advance2">↑</button></div>`;
  if (app === 'messages') return `<div class="msg-input"><button class="plus" id="prev2" title="이전">↩</button><button class="box" id="advance">iMessage</button><button class="send" id="advance2">↑</button></div>`;
  if (app === 'theqoo') return `<div class="fake-input"><button class="box" id="advance">댓글을 입력하세요</button><button class="go" id="advance2">등록</button></div>`;
  return `<button class="advance" id="advance">${label}<small>${sub}</small></button>`;
}
function renderStory(advanceFirst) {
  if (advanceFirst && pos < TOTAL) pos++;
  save();
  screen = 'story';
  const f = flat[Math.max(0, pos - 1)];
  const app = f.app, ci = f.ch;
  chrome(APPS[app].dark || app === 'photos');
  const g = groups[f.group];
  const items = flat.slice(g.start, Math.min(pos, g.end + 1));
  const pct = Math.round((pos - epStart(ci)) / (epEnd(ci) - epStart(ci)) * 100);
  const atEpEnd = pos === epEnd(ci);
  let body;
  if (app === 'tving') body = `<div class="tving-list">${items.map((it, i) => itemHTML(it, i === items.length - 1, items)).join('')}</div>`;
  else if (app === 'messages') body = `<div class="msg-list"><div class="msg-day">오늘 ${EP_TIME[ci]}</div>${items.map(it => itemHTML(it, false, items)).join('')}</div>`;
  else if (app === 'kkt') body = `<div class="kkt-list"><div class="kkt-day">${EP_DATE[ci]}</div>${items.map(it => itemHTML(it, false, items)).join('')}</div>`;
  else if (app === 'files') body = `<div class="doc"><h3>X 소 개 서</h3>${items.map(it => itemHTML(it, false, items)).join('')}</div>`;
  else if (app === 'notes') body = `<div class="note-page">${items.map(it => itemHTML(it, false, items)).join('')}</div>`;
  else body = items.map(it => itemHTML(it, false, items)).join('');
  $('#screen').innerHTML = `
  <div class="app-screen app-${app}">
    ${headHTML(app, ci)}
    <div class="ep-progress"><i style="width:${pct}%"></i></div>
    <div class="scroll" id="story-scroll">${body}
      ${atEpEnd ? `<div class="end-card"><small style="color:#ff153c;font-weight:800">환승연애10</small>
        <h3>${epLabel(ci)} 종료</h3><p>${pos >= TOTAL ? '번외까지 모두 읽었어요. 승석은 행복하게 살고 있어요.' : '다음 이야기가 곧 도착해요'}</p>
        ${pos < TOTAL ? '<button id="next-ep">다음 화 보기</button>' : ''}<button class="ghost" id="end-home">홈으로</button></div>` : ''}
    </div>
    ${footHTML(app)}
  </div>`;
  const stageSub = $('#stage-sub');
  if (stageSub) stageSub.textContent = f.t === 'tving' ? f.x : '';
  const sc = $('#story-scroll'); sc.scrollTop = sc.scrollHeight;
  const adv = () => advance();
  ['advance', 'advance2'].forEach(id => { const b = document.getElementById(id); if (b) b.onclick = adv; });
  const home = $('#to-home'); if (home) home.onclick = renderHome;
  const eps = $('#to-eps'); if (eps) eps.onclick = renderChapters;
  ['prev','prev2'].forEach(id=>{const b=document.getElementById(id); if(b) b.onclick=()=>{ if(pos>1){pos--;save();renderStory(false);} };});
  const ne = $('#next-ep'); if (ne) ne.onclick = adv;
  const eh = $('#end-home'); if (eh) eh.onclick = renderHome;
  sc.addEventListener('click', e => {
    const like = e.target.closest('[data-like]');
    if (like) {
      const gId = +like.dataset.like;
      likes.has(gId) ? likes.delete(gId) : likes.add(gId);
      save(); renderStory(false); return;
    }
    if (e.target.closest('button')) return;
    advance();
  });
}
function advance() {
  if (pos >= TOTAL) { renderChapters(); return; }
  const before = flat[pos - 1], n = flat[pos];
  pos++; save();
  renderStory(false);
  if (before && n.app !== before.app) notifyApp(n.app);
}

/* ---------- chapters / text ---------- */
function renderChapters() {
  screen = 'chapters'; chrome(false);
  $('#screen').innerHTML = `
  <div class="sheet">
    <div class="sheet-head"><button class="back" id="to-home" style="font-size:26px">‹</button><h2>에피소드</h2>
      <span class="spacer" style="flex:1"></span><span style="color:#8a8a8e">${Math.round(pos / TOTAL * 100)}%</span></div>
    <div class="scroll">
    ${D.chapters.map((c, ci) => {
      const s = epStart(ci), e = epEnd(ci), done = Math.max(0, Math.min(pos, e) - s);
      return `<button class="ep-row" data-ep="${ci}"><span class="ep-thumb">${ci < 10 ? ci + 1 : '番'}</span>
        <span class="grow"><b>환승연애10 ${epLabel(ci)}</b><small>${esc(c.title)} · ${c.items.length}개 장면</small>
        <span class="bar"><i style="width:${Math.round(done / (e - s) * 100)}%"></i></span></span>
        <span style="color:#c7c7cc;font-size:20px">›</span></button>`;
    }).join('')}
    <p style="text-align:center;color:#aaa;font-size:13px;padding:14px">원작 샛별 · 우석의 iPhone</p>
    </div>
  </div>`;
  $('#to-home').onclick = renderHome;
  document.querySelectorAll('[data-ep]').forEach(b => b.onclick = () => {
    pos = epStart(+b.dataset.ep) + 1; save(); renderStory(false);
  });
}
function renderText(keepCh) {
  screen = 'text'; chrome(false);
  if (!keepCh && pos > 0 && pos <= TOTAL) textCh = flat[Math.min(pos - 1, TOTAL - 1)].ch;
  const c = D.chapters[textCh], s = epStart(textCh);
  $('#screen').innerHTML = `
  <div class="sheet">
    <div class="sheet-head"><button class="back" id="to-home" style="font-size:26px">‹</button><h2>텍스트 모드</h2></div>
    <div class="chip-row">${D.chapters.map((cc, ci) =>
      `<button class="chip ${ci === textCh ? 'on' : ''}" data-ch="${ci}">${epLabel(ci)}</button>`).join('')}</div>
    <div class="scroll"><div class="text-body">
      ${c.items.map((it, i) => `<p data-g="${s + i}" class="${s + i === pos - 1 ? 'cur' : s + i >= pos ? 'future' : ''}">${esc(it.x)}</p>`).join('')}
    </div></div>
  </div>`;
  $('#to-home').onclick = renderHome;
  document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { textCh = +b.dataset.ch; renderText(true); });
  document.querySelectorAll('[data-g]').forEach(p => p.onclick = () => { pos = +p.dataset.g + 1; save(); renderStory(false); });
  const curEl = document.querySelector('.text-body .cur');
  if (curEl) curEl.scrollIntoView({block: 'center'});
}

document.addEventListener('keydown', e => {
  if (screen === 'story' && (e.key === ' ' || e.key === 'ArrowRight')) { e.preventDefault(); advance(); }
  else if (screen === 'story' && e.key === 'ArrowLeft' && pos > 1) { pos--; save(); renderStory(false); }
  else if (screen === 'lock' && e.key === ' ') { e.preventDefault(); renderHome(); }
});
renderLock();
})();
