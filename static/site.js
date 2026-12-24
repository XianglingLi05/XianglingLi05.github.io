(() => {
  const header = document.querySelector('.masthead');
  const menu = document.querySelector('.menu-toggle');
  const menuLabel = menu.querySelector('span');
  const menuText = menuLabel.textContent;
  const nav = document.querySelector('#nav');
  const languageLinks = header.querySelectorAll('.language a');
  const compact = matchMedia('(max-width: 960px)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function setMenu(open) {
    nav.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
    menuLabel.textContent = open ? menu.dataset.close : menuText;
  }

  // Each language has its own static URL. Keep deep links to the same section.
  function syncLanguageLinks() {
    languageLinks.forEach(link => {
      link.hash = location.hash;
      link.search = location.search;
    });
  }
  syncLanguageLinks();
  window.addEventListener('hashchange', syncLanguageLinks);

  menu.hidden = false;
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('expanded')));
  nav.addEventListener('click', () => setMenu(false));
  document.addEventListener('click', event => {
    if (nav.classList.contains('expanded') && !header.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });
  compact.addEventListener('change', () => setMenu(false));
  const pageLink = nav.querySelector('[aria-current]');
  const news = document.getElementById('news');
  const newsLink = nav.querySelector('a[href$="#news"]');
  const contactLink = nav.querySelector('a[href="#contact"]');
  let activeLink = pageLink;
  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 3);
    const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
    const inNews = news && news.getBoundingClientRect().top < header.offsetHeight + 60;
    const current = atBottom && location.hash !== '#news' ? contactLink : inNews ? newsLink : pageLink;
    if (activeLink !== current) {
      activeLink?.removeAttribute('aria-current');
      current?.setAttribute('aria-current', current === pageLink ? 'page' : 'location');
      activeLink = current;
    }
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('hashchange', updateHeader);

  // Discourage direct image saving without blocking selection of the research text.
  document.querySelectorAll('.reel-stage, .slide, .study-photo, .figure-window, .directions img').forEach(surface => {
    surface.addEventListener('contextmenu', event => event.preventDefault());
    surface.addEventListener('dragstart', event => event.preventDefault());
  });

  const reel = document.querySelector('.reel');
  if (reel) {
    const stage = reel.querySelector('.reel-stage');
    const images = [...stage.querySelectorAll('img')];
    const caption = reel.querySelector('.reel-caption');
    const count = reel.querySelector('.reel-count');
    const toggle = reel.querySelector('.reel-toggle');
    let current = 0;
    let playing = !motion.matches;
    let inView = true;
    let timer, start;

    function schedule() {
      clearTimeout(timer);
      if (playing && inView && !document.hidden && !start) {
        timer = setTimeout(() => advance(1), 4800);
      }
    }
    function updatePhoto() {
      caption.textContent = images[current].dataset.caption;
      count.textContent = (current + 1) + ' / ' + images.length;
      schedule();
    }
    function setPlaying(value) {
      playing = value;
      toggle.classList.toggle('paused', !playing);
      toggle.setAttribute('aria-label', playing ? toggle.dataset.pause : toggle.dataset.play);
      caption.setAttribute('aria-live', playing ? 'off' : 'polite');
      schedule();
    }
    function advance(direction) {
      const previous = images[current];
      current = (current + direction + images.length) % images.length;
      const next = images[current];
      for (const image of images) {
        image.getAnimations().forEach(animation => animation.cancel());
        image.hidden = image !== next;
        image.setAttribute('aria-hidden', image !== next);
      }
      if (!motion.matches) {
        previous.hidden = false;
        const timing = { duration: 670, easing: 'cubic-bezier(.55, .05, .25, 1)' };
        const shift = offset => ({ transform: 'translateX(' + offset * 100 + '%)' });
        const exit = previous.animate([shift(0), shift(-direction)], { ...timing, fill: 'forwards' });
        next.animate([shift(direction), shift(0)], timing);
        exit.onfinish = () => {
          if (previous !== images[current]) previous.hidden = true;
          exit.cancel();
        };
      }
      updatePhoto();
    }
    reel.querySelector('.reel-back').addEventListener('click', () => advance(-1));
    reel.querySelector('.reel-next').addEventListener('click', () => advance(1));
    toggle.addEventListener('click', () => setPlaying(!playing));
    reel.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      advance(event.key === 'ArrowRight' ? 1 : -1);
    });
    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      start = { x: event.clientX, y: event.clientY };
      stage.setPointerCapture(event.pointerId);
      schedule();
    });
    stage.addEventListener('pointerup', event => {
      if (!event.isPrimary || !start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) > Math.max(32, Math.abs(dy))) advance(dx < 0 ? 1 : -1);
      else schedule();
    });
    stage.addEventListener('lostpointercapture', () => { start = null; schedule(); });
    motion.addEventListener('change', () => setPlaying(!motion.matches));
    document.addEventListener('visibilitychange', schedule);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }).observe(stage);
    reel.querySelector('.reel-bar').hidden = false;
    setPlaying(playing);
    updatePhoto();
  }

  const list = document.querySelector('.slides');
  if (list) {
    const back = document.querySelector('.previous');
    const next = document.querySelector('.next');
    const update = () => {
      const end = list.scrollWidth - list.clientWidth;
      back.hidden = list.scrollLeft < 2;
      next.hidden = list.scrollLeft > end - 2;
    };
    const step = direction => {
      const stops = [...list.children].map(item => item.offsetLeft - list.firstElementChild.offsetLeft);
      const left = direction > 0
        ? stops.find(x => x > list.scrollLeft + 2)
        : stops.reverse().find(x => x < list.scrollLeft - 2);
      if (left !== undefined) list.scrollTo({ left, behavior: motion.matches ? 'instant' : 'smooth' });
    };
    next.addEventListener('click', () => step(1));
    back.addEventListener('click', () => step(-1));
    list.addEventListener('scroll', update, { passive: true });
    list.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      if (event.target === list) step(direction);
      else {
        const item = event.target.closest('li');
        const target = direction > 0 ? item.nextElementSibling : item.previousElementSibling;
        target?.querySelector('a').focus();
      }
    });
    new ResizeObserver(update).observe(list);
    update();
  }

  const controls = document.querySelector('.paper-tools');
  if (controls) {
    const search = controls.querySelector('input');
    const year = controls.querySelector('select');
    const papers = [...document.querySelectorAll('.paper')];
    const count = controls.querySelector('output');
    const empty = document.querySelector('.no-results');
    const tidy = text => text.toLowerCase().replace(/[-–‐‑]/g, ' ').trim();
    const records = papers.map(paper => ({
      paper, text: tidy([paper.textContent, paper.dataset.titleZh, paper.querySelector('a').href].join(' '))
    }));
    const years = new Set(papers.map(paper => paper.dataset.year));
    years.forEach(value => year.add(new Option(value, value)));
    const params = new URLSearchParams(location.search);
    search.value = params.get('q') || '';
    if (years.has(params.get('year'))) year.value = params.get('year');

    function filter() {
      const words = tidy(search.value).split(/\s+/);
      let matches = 0;
      for (const { paper, text } of records) {
        paper.hidden = (year.value && year.value !== paper.dataset.year) ||
          !words.every(word => text.includes(word));
        if (!paper.hidden) matches++;
      }
      empty.hidden = matches !== 0;
      count.value = document.documentElement.lang === 'zh-CN'
        ? `共 ${matches} 篇`
        : matches + (matches === 1 ? ' result' : ' results');
      const url = new URL(location.href);
      for (const [key, value] of [['q', search.value], ['year', year.value]]) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      syncLanguageLinks();
    }
    function reset() {
      search.value = '';
      year.value = '';
      filter();
    }
    search.addEventListener('input', filter);
    year.addEventListener('change', filter);
    controls.querySelector('button').addEventListener('click', () => {
      reset();
      search.focus();
    });
    window.addEventListener('hashchange', () => {
      const item = document.getElementById(location.hash.slice(1));
      if (item?.classList.contains('paper') && item.hidden) {
        reset();
        item.scrollIntoView();
      }
    });
    filter();
    controls.hidden = false;
  }
})();
