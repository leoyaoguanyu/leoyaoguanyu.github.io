// Copy email to clipboard: one click, with a "Copied" confirmation state.
const copyBtn = document.getElementById('copy-email');
if (copyBtn) {
  const copyLabel = copyBtn.querySelector('.copy-label');
  const originalLabel = copyLabel.textContent;
  let resetTimer = null;
  function showCopied(message, pressed) {
    copyBtn.classList.toggle('copied', pressed);
    copyBtn.setAttribute('aria-label', message);
    copyLabel.textContent = pressed ? 'Copied' : originalLabel;
  }
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        // Fallback for older browsers without the Clipboard API.
        const ta = document.createElement('textarea');
        ta.value = email;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showCopied('Email address copied to clipboard', true);
    } catch (e) {
      copyBtn.setAttribute('aria-label', 'Copy failed. Select the email address manually.');
      copyLabel.textContent = 'Failed';
    }
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => showCopied('Copy email address', false), 2000);
  });
}

// Filter the real project collection without changing the page location.
const filters = document.querySelectorAll('[data-filter]');
const projects = document.querySelectorAll('[data-category]');
// Count badge on each filter button, computed from the real cards so it
// can never drift from the grid (all / software / data). Also sets the
// visible result line from the same counts; no-JS visitors still see the
// static "Showing 5 of 5 projects" line from the HTML.
const projectCountEl = document.querySelector('#project-count');
if (projectCountEl) {
  projectCountEl.textContent = `Showing ${projects.length} of ${projects.length} projects`;
}
filters.forEach(button => {
  const category = button.dataset.filter;
  const total = category === 'all'
    ? projects.length
    : [...projects].filter(project => project.dataset.category === category).length;
  const badge = document.createElement('span');
  badge.className = 'filter-count';
  badge.textContent = `(${total})`;
  button.appendChild(badge);
});
// Roving tabindex for the filter group (evolution #39, WAI-ARIA APG
// toolbar pattern): the three category buttons are one Tab stop instead
// of three. Tab lands on the active filter; ArrowLeft/ArrowRight (and
// Up/Down) move focus between the buttons and wrap at the ends;
// Home/End jump to the first/last button. Arrows only move focus —
// Enter/Space still apply the filter, so the grid never changes under a
// screen-reader user who is just looking around. The tabindex values
// are only set here, so no-JS visitors keep three plain tab stops.
// The active button is always the tab stop; activating a filter (or a
// tag filter resetting the category to "All work") moves it along.
const filterList = [...filters];
function setFilterTabStops(activeButton) {
  filterList.forEach(button => {
    button.tabIndex = button === activeButton ? 0 : -1;
  });
}
setFilterTabStops(filterList.find(button => button.classList.contains('active')) || filterList[0]);
document.querySelector('.filters').addEventListener('keydown', event => {
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  const current = filterList.indexOf(document.activeElement);
  if (current === -1) return;
  event.preventDefault();
  let next;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = filterList.length - 1;
  else {
    const step = (event.key === 'ArrowLeft' || event.key === 'ArrowUp') ? -1 : 1;
    next = (current + step + filterList.length) % filterList.length;
  }
  filterList[next].focus();
  setFilterTabStops(filterList[next]);
});
// Filter-change entrance (evolution #36): after a category or tag filter
// changes which cards are visible, the survivors fade in and rise 10px
// with a 70ms stagger, so the new set reads as one fresh arrangement
// instead of a hard cut. Cards still below the fold are skipped — their
// scroll-reveal entrance still owns them — and reduced-motion users keep
// the instant swap (the CSS media gate means the class is a no-op there
// anyway). The class is removed on animationend so the card returns to
// its plain styles; removing and re-adding it with a forced reflow
// replays the entrance when the filter is picked again.
function animateVisibleCards() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let index = 0;
  projects.forEach(project => {
    if (project.hidden) return;
    if (project.classList.contains('reveal')
      && !project.classList.contains('revealed')) return;
    project.style.setProperty('--enter-delay', (index * 70) + 'ms');
    project.classList.remove('filter-enter');
    void project.offsetWidth;
    project.classList.add('filter-enter');
    project.addEventListener('animationend', () => {
      project.classList.remove('filter-enter');
    }, { once: true });
    index += 1;
  });
}
filters.forEach(button => button.addEventListener('click', () => {
  const category = button.dataset.filter;
  // A category pick clears any active tag filter (see tag filter below),
  // so the two filters never contradict each other.
  clearTagFilter();
  filters.forEach(item => {
    const selected = item === button;
    item.classList.toggle('active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  setFilterTabStops(button);
  let count = 0;
  projects.forEach(project => {
    project.hidden = category !== 'all' && project.dataset.category !== category;
    if (!project.hidden) count += 1;
  });
  document.querySelector('#project-count').textContent = `Showing ${count} of ${projects.length} projects`;
  paintToggleAll();
  animateVisibleCards();
}));

// Theme: day/night toggle. Remembers the choice; otherwise follows the OS setting.
const themeToggle = document.getElementById('theme-toggle');
const rootEl = document.documentElement;
const isDark = () => rootEl.dataset.theme === 'dark';
function paintToggle() {
  const dark = isDark();
  themeToggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  themeToggle.setAttribute('aria-pressed', String(dark));
}
// Keep the mobile browser chrome in step with the resolved theme
// (evolution #41): the static meta tag is brand blue, which is right for
// the light theme but leaves a bright address bar above a dark page.
// Dark uses the dark --bg (#0e1016) so the chrome blends into the page;
// light keeps the brand blue. A media-based pair of tags would follow
// the OS, not the in-page toggle, so the value is written from the
// resolved theme instead: on load, on every toggle, and on every
// OS-driven change. No animation, no effect on print or no-JS visitors
// (they keep the static brand blue).
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
function syncThemeColor() {
  if (themeColorMeta) {
    themeColorMeta.content = isDark() ? '#0e1016' : '#234ce8';
  }
}
themeToggle.addEventListener('click', () => {
  const nextDark = !isDark();
  const applyTheme = () => {
    if (nextDark) { rootEl.dataset.theme = 'dark'; } else { delete rootEl.dataset.theme; }
    try { localStorage.setItem('leo-theme', nextDark ? 'dark' : 'light'); } catch (e) {}
    paintToggle();
    syncThemeColor();
  };
  // Circular wipe from the toggle button (evolution #33, View Transitions
  // API): the new theme spreads out from the button instead of swapping
  // instantly. Browsers without the API, and reduced-motion users, keep
  // the instant switch; the system-driven change below never animates.
  // The .35s colour transitions are frozen during the wipe so the
  // captured snapshots show the final colours, not a mid-fade.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduceMotion) { applyTheme(); return; }
  const rect = themeToggle.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  rootEl.classList.add('theme-animating');
  const transition = document.startViewTransition(applyTheme);
  transition.ready.then(() => {
    rootEl.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
      { duration: 450, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(() => {});
  transition.finished.finally(() => rootEl.classList.remove('theme-animating'));
});
paintToggle();
syncThemeColor();

// Follow the OS theme live, but only while the visitor has never picked
// a theme manually: the toggle above stores 'leo-theme', and a stored
// choice always wins over later system changes. Visitors who never
// touch the toggle see the site track a sunset OS switch (or a
// scheduled dark-mode flip) without reloading. No visual change on
// load, no animation, and the existing theme-transition rules apply.
(function followSystemTheme() {
  var darkQuery = matchMedia('(prefers-color-scheme: dark)');
  function onSystemThemeChange(event) {
    try {
      if (localStorage.getItem('leo-theme')) return;
    } catch (e) {}
    if (event.matches) { rootEl.dataset.theme = 'dark'; }
    else { delete rootEl.dataset.theme; }
    paintToggle();
    syncThemeColor();
  }
  if (darkQuery.addEventListener) {
    darkQuery.addEventListener('change', onSystemThemeChange);
  } else if (darkQuery.addListener) {
    darkQuery.addListener(onSystemThemeChange);
  }
})();

// Scroll reveal: tagged sections rise and fade in as they enter the viewport,
// project cards staggered. No-JS and reduced-motion users see everything as-is.
if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  rootEl.classList.add('js');
  document.querySelectorAll('.projects').forEach(grid => {
    [...grid.children].forEach((card, i) =>
      card.style.setProperty('--reveal-delay', Math.min(i, 3) * 90 + 'ms'));
  });
  const targets = document.querySelectorAll('[data-reveal]');
  targets.forEach(el => el.classList.add('reveal'));
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -48px 0px' });
  targets.forEach(el => io.observe(el));
}

// Cursor spotlight: a soft glow follows the pointer over each project's
// visual banner. Skipped on touch devices and for reduced-motion users.
const canSpotlight =
  matchMedia('(hover: hover) and (pointer: fine)').matches &&
  matchMedia('(prefers-reduced-motion: no-preference)').matches;
if (canSpotlight) {
  document.querySelectorAll('.project-visual').forEach(visual => {
    visual.addEventListener('pointermove', event => {
      const rect = visual.getBoundingClientRect();
      visual.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
      visual.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    });
  });
}

// 3D tilt: project cards lean toward the pointer like a physical card
// catching the light (evolution #35). Same gate as the spotlight above:
// hover-capable fine pointers only, never for reduced-motion users.
// Angles stay small (max 4deg) so a grid of cards never feels seasick;
// leaving the card resets the angles and the existing .2s transform
// transition eases it flat again, while the hover lift (-3px) is kept in
// the same transform in CSS so the two effects stack.
if (canSpotlight) {
  document.querySelectorAll('.project').forEach(card => {
    card.addEventListener('pointermove', event => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-py * 8).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

// Scroll progress bar: a razor-thin bar at the top edge fills as the page is
// read. Transform-only updates coalesced through rAF; no transitions, so it
// stays accurate and animation-free for reduced-motion users.
const progressBar = document.querySelector('.scroll-progress');
// Back-to-top progress ring: fills with the same reading progress; the
// button appears once the page is scrolled. Click returns to the top,
// smooth unless the user prefers reduced motion. Without JS the plain
// anchor jump (#main) remains as the fallback.
const backTop = document.getElementById('back-top');
const ringFg = backTop ? backTop.querySelector('.ring-fg') : null;
let ringLen = 0;
if (ringFg) {
  ringLen = 2 * Math.PI * 19;
  ringFg.style.strokeDasharray = ringLen;
  ringFg.style.strokeDashoffset = ringLen;
}
// Sticky header shadow (evolution #15): the header itself is sticky via
// CSS; this reuses the existing rAF progress update to add a soft shadow
// once the page has scrolled, with no extra scroll listener.
const siteHeader = document.querySelector('header');
// Hero scroll cue (evolution #17): fades out once the reader starts
// scrolling, reusing the existing rAF progress update below.
const scrollCue = document.getElementById('scroll-cue');
if (progressBar) {
  let progressScheduled = false;
  function paintProgress() {
    progressScheduled = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progressBar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
    if (ringFg) ringFg.style.strokeDashoffset = (ringLen * (1 - progress)).toFixed(2);
    if (backTop) backTop.classList.toggle('visible', window.scrollY > 600);
    if (scrollCue) scrollCue.classList.toggle('dismissed', window.scrollY > 120);
    if (siteHeader) siteHeader.classList.toggle('scrolled', window.scrollY > 8);
  }
  function scheduleProgress() {
    if (!progressScheduled) {
      progressScheduled = true;
      requestAnimationFrame(paintProgress);
    }
  }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  paintProgress();
}
if (backTop) {
  backTop.addEventListener('click', event => {
    event.preventDefault();
    const smooth = matchMedia('(prefers-reduced-motion: no-preference)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  });
}

// Scrollspy: highlight the nav link whose section is currently in view.
// A link is active only when its section crosses the viewport middle; when
// nothing matches (e.g. at the very top), no link is highlighted. The
// address bar follows the same signal: the URL hash is kept in sync with
// the section being read (evolution #40), so copying the URL mid-scroll
// shares the section in view instead of the bare homepage.
const navLinks = [...document.querySelectorAll('header nav a[href^="#"]')];
const sectionLinks = navLinks
  .map(link => ({ link, section: document.querySelector(link.getAttribute('href')) }))
  .filter(({ section }) => section !== null);
if ('IntersectionObserver' in window && sectionLinks.length > 0) {
  function setActive(current) {
    sectionLinks.forEach(({ link }) => {
      const active = link === current;
      link.classList.toggle('active', active);
      if (active) { link.setAttribute('aria-current', 'true'); }
      else { link.removeAttribute('aria-current'); }
    });
  }
  // Keep the URL hash in step with the section being read, reusing the
  // scrollspy's own signal — no extra listeners. replaceState (not
  // pushState) so scrolling never fills the back-button stack, and it
  // never moves the page. Two guardrails: a project deep link
  // (#project-...) is never clobbered while the reader is still inside
  // the section that contains it, and at the very top a section hash is
  // dropped back to the bare URL. No-JS visitors see no change.
  const sectionIds = sectionLinks.map(({ section }) => section.id);
  function syncHash(current) {
    if (!('replaceState' in history)) return;
    const currentHash = location.hash;
    if (current === null) {
      if (sectionIds.includes(currentHash.slice(1))) {
        history.replaceState(null, '', location.pathname + location.search);
      }
      return;
    }
    if (currentHash === '#' + current.section.id) return;
    let hashTarget = null;
    try { hashTarget = currentHash ? document.querySelector(currentHash) : null; }
    catch (e) { hashTarget = null; }
    if (hashTarget && current.section.contains(hashTarget)) return;
    history.replaceState(null, '', location.pathname + location.search + '#' + current.section.id);
  }
  const visibleSections = new Set();
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const match = sectionLinks.find(({ section }) => section === entry.target);
      if (!match) return;
      if (entry.isIntersecting) visibleSections.add(match);
      else visibleSections.delete(match);
    });
    const current = sectionLinks.find(({ section }) =>
      [...visibleSections].some(visible => visible.section === section));
    setActive(current ? current.link : null);
    syncHash(current || null);
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionLinks.forEach(({ section }) => spy.observe(section));
}

// Live local time in the hero availability badge (Hamilton, ON). Static
// "Hamilton, ON" text stays for no-JS users; the clock only appends itself
// when the Intl API is available. Screen readers are not spammed: no
// aria-live, the time is plain text updated every 30 seconds.
const localTimeEl = document.getElementById('local-time');
// Magnetic CTA buttons: drift a fraction of the pointer offset toward the
// cursor while hovered, then spring back on leave. Desktop hover-capable
// pointers only; reduced-motion, touch and no-JS users get static buttons.
const canMagnet =
  matchMedia('(hover: hover) and (pointer: fine)').matches &&
  matchMedia('(prefers-reduced-motion: no-preference)').matches;
if (canMagnet) {
  document.querySelectorAll('.primary, .secondary').forEach(btn => {
    btn.addEventListener('pointermove', event => {
      const rect = btn.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      btn.style.transform =
        'translate(' + (dx * 0.3).toFixed(1) + 'px,' + (dy * 0.3).toFixed(1) + 'px)';
    });
    btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  });
}

if (localTimeEl && typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
  let timeFmt = null;
  try {
    timeFmt = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto', timeZoneName: 'short'
    });
  } catch (e) { timeFmt = null; }
  if (timeFmt) {
    const tick = () => {
      const now = new Date();
      localTimeEl.textContent = ' · ' + timeFmt.format(now);
      localTimeEl.setAttribute('datetime', now.toISOString());
    };
    tick();
    setInterval(tick, 30000);
  }
}

// Time-of-day greeting in the hero eyebrow, on Hamilton time (the same
// Toronto clock as the availability badge): "GOOD MORNING · COMPUTER
// SCIENCE · McMASTER UNIVERSITY", afternoon and evening likewise. No-JS
// users keep the static eyebrow text; the greeting only rewrites it when
// Intl is available. Plain text swap, no animation, so reduced-motion
// users see the same static line; re-checked every minute so a page left
// open rolls over the boundary on its own.
const heroEyebrowEl = document.getElementById('hero-eyebrow');
if (heroEyebrowEl && typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
  let hourFmt = null;
  try {
    hourFmt = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', hour12: false, timeZone: 'America/Toronto'
    });
  } catch (e) { hourFmt = null; }
  if (hourFmt) {
    const updateGreeting = () => {
      const hour = Number(hourFmt.format(new Date())) % 24;
      const greeting = hour >= 5 && hour < 12 ? 'GOOD MORNING'
        : hour >= 12 && hour < 17 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
      heroEyebrowEl.textContent =
        greeting + ' · COMPUTER SCIENCE · McMASTER UNIVERSITY';
    };
    updateGreeting();
    setInterval(updateGreeting, 60000);
  }
}

// Last-updated stamp in the footer: read the newest commit date from the
// public GitHub API and show "Updated Nov 7, 2026" as a link to that
// commit, so a recruiter can see at a glance that the site is actively
// maintained. No API key, no build step, no animation; if fetch or the
// API fails, the element stays hidden and the footer looks exactly as
// before. The date is shown in the site's home timezone (Toronto).
const lastUpdatedEl = document.getElementById('last-updated');
if (lastUpdatedEl && typeof fetch === 'function' && typeof Intl !== 'undefined' &&
    typeof Intl.DateTimeFormat === 'function') {
  fetch('https://api.github.com/repos/leoyaoguanyu/leoyaoguanyu.github.io/commits?per_page=1')
    .then(response => {
      if (!response.ok) throw new Error('GitHub API ' + response.status);
      return response.json();
    })
    .then(commits => {
      const latest = Array.isArray(commits) ? commits[0] : null;
      const date = latest && latest.commit && latest.commit.committer &&
        latest.commit.committer.date;
      const parsed = date ? new Date(date) : null;
      if (!latest || !latest.html_url || !parsed || isNaN(parsed)) return;
      const stamp = new Intl.DateTimeFormat('en-US', {
        month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Toronto'
      }).format(parsed);
      lastUpdatedEl.textContent = 'Updated ' + stamp;
      lastUpdatedEl.href = latest.html_url;
      lastUpdatedEl.removeAttribute('hidden');
    })
    .catch(() => { /* stay hidden; the footer is unchanged */ });
}

// Section deep-links: each section heading carries a link button that copies
// a shareable URL (…/#work). Without JS it degrades to a plain anchor jump.
// Same clipboard strategy as the email copy button; feedback is an instant
// icon swap plus an aria-label update, so reduced-motion users get no animation.
document.querySelectorAll('.heading-anchor').forEach(anchor => {
  anchor.addEventListener('click', async event => {
    event.preventDefault();
    const url = window.location.origin + window.location.pathname +
      anchor.getAttribute('href');
    let ok = true;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        // Fallback for older browsers without the Clipboard API.
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
    } catch (e) { ok = false; }
    anchor.classList.toggle('copied', ok);
    anchor.setAttribute('aria-label', ok
      ? 'Link copied to clipboard'
      : 'Copy failed. Copy the URL from the address bar instead.');
    clearTimeout(anchor._reset);
    anchor._reset = setTimeout(() => {
      anchor.classList.remove('copied');
      anchor.setAttribute('aria-label', anchor.getAttribute('data-label'));
    }, 2000);
  });
});

// Typewriter in the hero intro: cycles through what Leo builds
// ("web applications", "data pipelines", "dashboards", "ML models", "REST APIs").
// Without JS or with reduced motion the first phrase stays as plain
// static text; the animated word is aria-hidden, so screen readers
// hear the full static list in the visually-hidden span instead.
// Timers pause while the tab is hidden.
const typedWord = document.getElementById('typed-word');
if (typedWord && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const phrases = ['web applications', 'data pipelines', 'dashboards', 'ML models', 'REST APIs'];
  let phrase = 0, pos = phrases[0].length, mode = 'hold', timer = null;
  function later(ms, fn) {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  }
  function tick() {
    const current = phrases[phrase];
    if (mode === 'hold') {
      mode = 'deleting';
      later(1600, tick);
      return;
    }
    if (mode === 'deleting') {
      pos -= 1;
      typedWord.textContent = current.slice(0, Math.max(0, pos));
      if (pos <= 0) {
        phrase = (phrase + 1) % phrases.length;
        mode = 'typing';
        later(450, tick);
      } else {
        later(28, tick);
      }
      return;
    }
    pos += 1;
    typedWord.textContent = current.slice(0, pos);
    if (pos >= current.length) {
      mode = 'hold';
      later(1600, tick);
    } else {
      later(60, tick);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(timer); timer = null; }
    else if (timer === null) { later(400, tick); }
  });
  tick();
}

// Animated metric counter: the sentiment card's headline F1 (0.7817, the
// value reported in that project's README) counts up from 0 once the
// number scrolls into view, using rAF with an ease-out curve so it lands
// exactly on the reported value. It runs a single time; no-JS and
// prefers-reduced-motion users keep the static final value from the HTML,
// and a beforeprint hook forces the final value so paper never shows 0.
const metricValue = document.querySelector('[data-count-to]');
if (metricValue) {
  const countTarget = parseFloat(metricValue.dataset.countTo);
  const countDecimals = parseInt(metricValue.dataset.countDecimals || '0', 10);
  let countFinished = false;
  const finishCount = () => {
    countFinished = true;
    metricValue.textContent = countTarget.toFixed(countDecimals);
  };
  window.addEventListener('beforeprint', finishCount);
  if ('IntersectionObserver' in window &&
      matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const counterIo = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || countFinished) return;
        counterIo.disconnect();
        const duration = 1200;
        const start = performance.now();
        const step = now => {
          if (countFinished) return;
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          metricValue.textContent = (countTarget * eased).toFixed(countDecimals);
          if (progress < 1) { requestAnimationFrame(step); }
          else { finishCount(); }
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.5 });
    counterIo.observe(metricValue);
  }
}

// Animated delay chart: the featured e-commerce card's five review-score
// bars grow from the baseline once the chart scrolls into view, staggered
// left to right (CSS transition-delays), so the on-time vs late gap reads
// as a reveal rather than a static picture. Runs once; no-JS and
// prefers-reduced-motion users keep the full bars from the HTML/CSS, and
// a beforeprint hook forces the grown state so paper never shows flat bars.
const delayBars = document.querySelector('.delay-bars');
if (delayBars) {
  window.addEventListener('beforeprint', () => delayBars.classList.add('grown'));
  if ('IntersectionObserver' in window &&
      matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const barsIo = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          delayBars.classList.add('grown');
          barsIo.disconnect();
        }
      });
    }, { threshold: 0.4 });
    barsIo.observe(delayBars);
  }
}

// Clickable tech tags: the tag chips on each project card filter the grid
// by that technology, so a recruiter can jump straight to the Python work
// (or React, or SQL) instead of scanning every card. Clicking the active
// tag again clears the filter; picking a category above also clears it
// (the category handler calls clearTagFilter). The chips are plain <span>s
// in the HTML and only become buttons here, so no-JS visitors keep the
// static labels. The visible result line names the active tag and keeps
// its aria-live announcements; every chip carrying the active tag lights
// up, since the same technology appears on several cards. No animation,
// so reduced-motion users see the same static filter; dark theme and
// print are handled by the matching CSS rules.
const tagButtons = [];
document.querySelectorAll('.project .tags span').forEach(span => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = span.textContent;
  button.setAttribute('aria-pressed', 'false');
  span.replaceWith(button);
  tagButtons.push(button);
});
let activeTag = null;
const tagResultLine = document.querySelector('#project-count');
function paintTagButtons() {
  tagButtons.forEach(btn => {
    const pressed = activeTag !== null && btn.textContent === activeTag;
    btn.classList.toggle('active', pressed);
    btn.setAttribute('aria-pressed', String(pressed));
    btn.setAttribute('aria-label', pressed
      ? 'Show all projects (clear ' + btn.textContent + ' filter)'
      : 'Show only projects using ' + btn.textContent);
  });
}
function clearTagFilter() {
  if (activeTag === null) return;
  activeTag = null;
  paintTagButtons();
}
function applyTagFilter(tag) {
  activeTag = activeTag === tag ? null : tag;
  // A tag filter replaces the category filter: reset the category buttons
  // to "All work" so the two filters never contradict each other.
  filters.forEach(item => {
    const selected = item.dataset.filter === 'all';
    item.classList.toggle('active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  setFilterTabStops(filterList.find(item => item.dataset.filter === 'all'));
  let count = 0;
  projects.forEach(project => {
    const tags = [...project.querySelectorAll('.tags button')].map(el => el.textContent);
    project.hidden = activeTag !== null && !tags.includes(activeTag);
    if (!project.hidden) count += 1;
  });
  if (tagResultLine) {
    tagResultLine.textContent = activeTag === null
      ? 'Showing ' + count + ' of ' + projects.length + ' projects'
      : 'Showing ' + count + ' of ' + projects.length + ' projects · ' + activeTag;
  }
  paintTagButtons();
  paintToggleAll();
  animateVisibleCards();
}
tagButtons.forEach(button => button.addEventListener('click', () => applyTagFilter(button.textContent)));

// Expand/collapse all project details: one click opens (or closes) every
// visible project's <details>, so a recruiter can read all five write-ups
// without opening each card by hand. The button is created here, so no-JS
// visitors never see a dead control; it sits in its own toolbar row above
// the result line. Its label follows the real state — "Collapse all" only
// when every visible card is open — and repaints whenever a card is toggled
// by hand (the 'toggle' listener below) or the category/tag filters change
// which cards are visible (those handlers call paintToggleAll; this
// function declaration is hoisted, so the earlier handlers can reach it,
// and they only ever run on clicks, after this whole script has evaluated).
// Only visible cards are toggled, so a filtered view is never disturbed by
// hidden cards. Native <details> keyboard and screen-reader behaviour is
// untouched; aria-expanded on the button mirrors the all-open state.
const projectDetails = [...document.querySelectorAll('.project details')];
const detailsToggleBtn = document.createElement('button');
const detailsToolbar = document.createElement('div');
const projectCountLine = document.querySelector('#project-count');
function visibleDetails() {
  return projectDetails.filter(detail => !detail.closest('.project').hidden);
}
function paintToggleAll() {
  const visible = visibleDetails();
  const allOpen = visible.length > 0 && visible.every(detail => detail.open);
  detailsToggleBtn.textContent = allOpen ? 'Collapse all' : 'Expand all';
  detailsToggleBtn.setAttribute('aria-expanded', String(allOpen));
}
if (projectDetails.length > 0 && projectCountLine) {
  detailsToggleBtn.type = 'button';
  detailsToggleBtn.className = 'details-toggle';
  detailsToggleBtn.setAttribute('aria-label',
    'Expand or collapse all project details');
  detailsToolbar.className = 'details-toolbar';
  detailsToolbar.appendChild(detailsToggleBtn);
  projectCountLine.before(detailsToolbar);
  detailsToggleBtn.addEventListener('click', () => {
    const visible = visibleDetails();
    const open = !(visible.length > 0 && visible.every(detail => detail.open));
    visible.forEach(detail => { detail.open = open; });
    paintToggleAll();
  });
  projectDetails.forEach(detail => detail.addEventListener('toggle', paintToggleAll));
  paintToggleAll();
}

// Print résumé button (evolution #37): the print stylesheet (#9) already
// turns the page into a clean one-page paper résumé, but nothing on screen
// told a recruiter it exists. A small outline button next to "Email me"
// in the contact section opens the browser print dialog. It is created
// here, so no-JS visitors never see a dead control, and the print sheet
// hides it on paper. The two buttons share a .contact-actions wrapper so
// they stay grouped on wide screens and stack neatly on mobile.
const emailCta = document.querySelector('.contact-bottom .primary.light');
const contactBottom = document.querySelector('.contact-bottom');
if (emailCta && contactBottom) {
  const printBtn = document.createElement('button');
  printBtn.type = 'button';
  printBtn.className = 'print-btn';
  printBtn.textContent = 'Print résumé';
  printBtn.setAttribute('aria-label', 'Print this page as a one-page résumé');
  printBtn.addEventListener('click', () => window.print());
  const contactActions = document.createElement('div');
  contactActions.className = 'contact-actions';
  contactBottom.insertBefore(contactActions, emailCta);
  contactActions.appendChild(emailCta);
  contactActions.appendChild(printBtn);
}

// Deep link opens the project (evolution #44): each project card already
// has its own shareable link (#38, …/#project-rag-qa), but opening one
// landed on a folded card — the recruiter still had to click "Inside the
// project" to read the write-up. Now a load (or hash change) whose hash
// names a project card opens that card's <details> right away, so the
// shared link lands on the content, not on a closed fold. If a category
// or tag filter is hiding the card, the filters are cleared first so the
// link always works. Section hashes (#work / #about / #contact) and
// unknown hashes are ignored; the native anchor jump still does the
// scrolling, and no-JS visitors keep the plain jump to a folded card.
// The script runs before first paint, so the details open before the
// browser's anchor jump — no layout shift after landing.
function openProjectFromHash() {
  const target = location.hash
    ? document.getElementById(location.hash.slice(1))
    : null;
  if (!target || !target.classList.contains('project')) return;
  if (target.hidden) {
    clearTagFilter();
    filters.forEach(item => {
      const selected = item.dataset.filter === 'all';
      item.classList.toggle('active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    setFilterTabStops(filterList.find(item => item.dataset.filter === 'all'));
    projects.forEach(project => { project.hidden = false; });
    if (tagResultLine) {
      tagResultLine.textContent =
        'Showing ' + projects.length + ' of ' + projects.length + ' projects';
    }
  }
  const detail = target.querySelector('details');
  if (detail && !detail.open) detail.open = true;
  paintToggleAll();
}
openProjectFromHash();
window.addEventListener('hashchange', openProjectFromHash);

// Command palette (evolution #52): Cmd+K (Windows: Ctrl+K) opens a
// jump-to-anything panel — type to filter the site's sections and
// project cards plus a few actions (toggle theme, copy email, print
// résumé, open GitHub/LinkedIn). The index is rebuilt from the live DOM
// every time the panel opens, so a project added to the HTML joins the
// palette with no list to maintain. The overlay and the footer hint
// button are created here, following the print-button pattern (#37), so
// no-JS visitors never meet a dead control. Keyboard model follows the
// ARIA combobox pattern: arrows move the active option, Enter runs it,
// Esc closes; the result count is announced through a polite live
// region. Reduced-motion users get the same panel with no open
// animation (the CSS gate handles that), and focus returns to wherever
// it was when the panel closes.
const cmdkOverlay = document.createElement('div');
cmdkOverlay.className = 'cmdk-overlay';
cmdkOverlay.hidden = true;
cmdkOverlay.innerHTML =
  '<div class="cmdk" role="dialog" aria-modal="true" aria-label="Jump to a section, project or action">' +
  '<input id="cmdk-input" type="text" role="combobox" aria-expanded="true" ' +
  'aria-controls="cmdk-list" aria-autocomplete="list" autocomplete="off" ' +
  'placeholder="Jump to a project, section or action\u2026">' +
  '<ul class="cmdk-list" id="cmdk-list" role="listbox" aria-label="Results"></ul>' +
  '<p class="cmdk-status sr-only" role="status"></p></div>';
document.body.appendChild(cmdkOverlay);
const cmdkInput = cmdkOverlay.querySelector('#cmdk-input');
const cmdkList = cmdkOverlay.querySelector('#cmdk-list');
const cmdkStatus = cmdkOverlay.querySelector('.cmdk-status');
let cmdkEntries = [];
let cmdkVisible = [];
let cmdkActive = 0;
let cmdkLastFocus = null;

function buildCmdkEntries() {
  const entries = [];
  const sectionNames = { work: 'Selected work', about: 'About Leo', contact: 'Contact' };
  document.querySelectorAll('header nav a[href^="#"]').forEach(link => {
    const hash = link.getAttribute('href');
    entries.push({
      title: sectionNames[hash.slice(1)] || link.textContent.trim(),
      kind: 'Section',
      keywords: 'go to section ' + hash.slice(1),
      run: () => cmdkGoTo(hash)
    });
  });
  document.querySelectorAll('.project').forEach(card => {
    const heading = card.querySelector('h3');
    const tags = [...card.querySelectorAll('.tags > *')]
      .map(el => el.textContent.trim()).join(' ');
    entries.push({
      title: heading ? heading.textContent.trim() : card.id,
      kind: 'Project',
      keywords: tags + ' ' + (card.dataset.category || ''),
      run: () => cmdkGoTo('#' + card.id)
    });
  });
  entries.push({
    title: 'Toggle dark / light theme', kind: 'Action',
    keywords: 'dark light mode theme night day',
    run: () => themeToggle.click()
  });
  if (copyBtn) {
    entries.push({
      title: 'Copy email address', kind: 'Action',
      keywords: 'email copy contact yaoguanyuleo@gmail.com',
      run: () => copyBtn.click()
    });
  }
  entries.push({
    title: 'Print r\u00e9sum\u00e9', kind: 'Action',
    keywords: 'print resume cv paper pdf',
    run: () => window.print()
  });
  entries.push({
    title: 'Open GitHub profile', kind: 'Link',
    keywords: 'github code repositories external',
    run: () => window.open('https://github.com/leoyaoguanyu', '_blank', 'noopener')
  });
  entries.push({
    title: 'Open LinkedIn profile', kind: 'Link',
    keywords: 'linkedin connect external',
    run: () => window.open('https://www.linkedin.com/in/guanyu-yao', '_blank', 'noopener')
  });
  return entries;
}

function cmdkGoTo(hash) {
  if (window.location.hash === hash) {
    const target = document.querySelector(hash);
    if (target) target.scrollIntoView();
    openProjectFromHash();
  } else {
    window.location.hash = hash;
  }
}

function paintCmdkActive() {
  [...cmdkList.children].forEach((item, i) => {
    item.setAttribute('aria-selected', String(i === cmdkActive));
  });
  if (cmdkVisible.length > 0) {
    cmdkInput.setAttribute('aria-activedescendant', 'cmdk-opt-' + cmdkActive);
    const activeEl = cmdkList.children[cmdkActive];
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  } else {
    cmdkInput.removeAttribute('aria-activedescendant');
  }
}

function renderCmdk() {
  const query = cmdkInput.value.trim().toLowerCase();
  cmdkVisible = cmdkEntries.filter(entry =>
    !query || (entry.title + ' ' + entry.keywords).toLowerCase().includes(query));
  cmdkActive = 0;
  cmdkList.innerHTML = '';
  if (cmdkVisible.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'cmdk-empty';
    empty.textContent = 'No results for "' + cmdkInput.value.trim() + '"';
    cmdkList.appendChild(empty);
  } else {
    cmdkVisible.forEach((entry, i) => {
      const item = document.createElement('li');
      item.id = 'cmdk-opt-' + i;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(i === cmdkActive));
      const label = document.createElement('span');
      label.textContent = entry.title;
      const kind = document.createElement('span');
      kind.className = 'cmdk-kind';
      kind.textContent = entry.kind;
      item.append(label, kind);
      item.addEventListener('click', () => cmdkRun(i));
      item.addEventListener('mousemove', () => {
        if (cmdkActive !== i) { cmdkActive = i; paintCmdkActive(); }
      });
      cmdkList.appendChild(item);
    });
  }
  cmdkStatus.textContent = cmdkVisible.length +
    (cmdkVisible.length === 1 ? ' result' : ' results');
  paintCmdkActive();
}

function openCmdk() {
  cmdkEntries = buildCmdkEntries();
  cmdkLastFocus = document.activeElement;
  cmdkOverlay.hidden = false;
  document.body.style.overflow = 'hidden';
  cmdkInput.value = '';
  renderCmdk();
  cmdkInput.focus();
}

function closeCmdk() {
  cmdkOverlay.hidden = true;
  document.body.style.overflow = '';
  if (cmdkLastFocus && typeof cmdkLastFocus.focus === 'function') {
    cmdkLastFocus.focus();
  }
}

function cmdkRun(index) {
  const entry = cmdkVisible[index];
  if (!entry) return;
  closeCmdk();
  entry.run();
}

cmdkInput.addEventListener('input', renderCmdk);
cmdkOverlay.addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); closeCmdk(); return; }
  if (event.key === 'Tab') { event.preventDefault(); cmdkInput.focus(); return; }
  if (cmdkVisible.length === 0) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    cmdkActive = (cmdkActive + step + cmdkVisible.length) % cmdkVisible.length;
    paintCmdkActive();
  } else if (event.key === 'Home') {
    event.preventDefault(); cmdkActive = 0; paintCmdkActive();
  } else if (event.key === 'End') {
    event.preventDefault(); cmdkActive = cmdkVisible.length - 1; paintCmdkActive();
  } else if (event.key === 'Enter') {
    event.preventDefault(); cmdkRun(cmdkActive);
  }
});
cmdkOverlay.addEventListener('click', event => {
  if (event.target === cmdkOverlay) closeCmdk();
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (cmdkOverlay.hidden) openCmdk(); else closeCmdk();
  }
});
// Footer hint: on touch devices there is no Cmd+K, so the hint doubles
// as a button that opens the same panel.
const cmdkFooter = document.querySelector('footer');
if (cmdkFooter) {
  const hint = document.createElement('button');
  hint.type = 'button';
  hint.className = 'cmdk-hint';
  hint.textContent = 'Press \u2318K to jump anywhere';
  hint.setAttribute('aria-label', 'Open the jump-to panel (Cmd+K)');
  hint.addEventListener('click', openCmdk);
  cmdkFooter.appendChild(hint);
}
