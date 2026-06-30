(function () {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Elements ──
  const video    = document.getElementById('hero-video');
  const section  = document.getElementById('scroll-hero');
  const hint     = document.getElementById('scroll-hint');
  const progress = document.getElementById('scroll-progress');
  const nav      = document.getElementById('main-nav');
  const cursor   = document.getElementById('cursor-dot');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const panels   = [
    document.getElementById('panel-1'),
    document.getElementById('panel-2'),
    document.getElementById('panel-3'),
  ];

  // ── Video scrubbing state ──
  let videoDuration = 0;
  let targetProgress = 0;   // where the scroll says we should be
  let smoothProgress = 0;   // lerped value that actually drives the video
  let isSeeking = false;    // true while a seek is in flight

  // Don't issue a new seek until the previous one finishes — stops the
  // stutter you get from queueing seeks faster than the decoder can serve.
  video.addEventListener('seeking', () => { isSeeking = true; });
  video.addEventListener('seeked',  () => { isSeeking = false; });

  video.addEventListener('loadedmetadata', () => {
    videoDuration = video.duration || 15;
    video.pause();
    video.currentTime = 0;
  });
  video.addEventListener('canplay', () => {
    if (!videoDuration) videoDuration = video.duration || 15;
  });

  function getScrollProgress() {
    const rect    = section.getBoundingClientRect();
    const total   = section.offsetHeight - window.innerHeight;
    const scrolled = -rect.top;
    return Math.max(0, Math.min(1, scrolled / total));
  }

  function getPanelIndex(p) {
    // 0–0.15: panel 1, 0.15–0.55: panel 2, 0.55–1: panel 3
    if (p < 0.15) return 0;
    if (p < 0.55) return 1;
    return 2;
  }

  // ── Scroll handler: only records the target ──
  function onScroll() {
    targetProgress = getScrollProgress();
    // Nav frosted-glass state
    if (targetProgress > 0.01 || window.scrollY > 10) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  // ── Render loop: lerp toward target for buttery scrubbing ──
  function render() {
    // Enhancement 1: smooth scrubbing via linear interpolation
    const ease = prefersReduced ? 1 : 0.085;
    smoothProgress += (targetProgress - smoothProgress) * ease;
    if (Math.abs(targetProgress - smoothProgress) < 0.0002) smoothProgress = targetProgress;

    const p = smoothProgress;

    // Scrub video frame-by-frame — but only when the decoder is idle, so we
    // never queue a seek on top of an in-flight one (the main source of jank).
    if (videoDuration && !isSeeking) {
      const t = p * videoDuration;
      if (Math.abs(video.currentTime - t) > 0.03 && isFinite(t)) {
        try { video.currentTime = t; } catch (e) { /* seeking not ready */ }
      }
    }

    // Enhancement 2: parallax depth — subtle scale 1.0 → 1.05
    if (!prefersReduced) {
      video.style.transform = 'scale(' + (1 + p * 0.05).toFixed(4) + ')';
    }

    // Progress bar
    progress.style.width = (p * 100) + '%';

    // Hide scroll hint after first scroll
    hint.style.opacity = p < 0.04 ? '1' : '0';

    // Panel transitions
    const activeIdx = getPanelIndex(p);
    panels.forEach((panel, i) => {
      panel.classList.remove('visible', 'exit');
      if (i === activeIdx) panel.classList.add('visible');
      else if (i < activeIdx) panel.classList.add('exit');
    });

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  // Kick off video buffering + initial state
  video.load();
  panels[0].classList.add('visible');
  onScroll();

  // ── Enhancement 4: mobile menu ──
  function closeMenu() {
    document.body.classList.remove('menu-open');
    navToggle.setAttribute('aria-expanded', 'false');
    mobileMenu.setAttribute('aria-hidden', 'true');
  }
  navToggle.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    navToggle.setAttribute('aria-expanded', String(open));
    mobileMenu.setAttribute('aria-hidden', String(!open));
  });
  mobileMenu.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));

  // ── Enhancement 6: smooth scroll for in-page anchors ──
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    });
  });

  // ── Enhancement 7: custom gold-dot cursor (desktop, fine pointer only) ──
  if (window.matchMedia('(pointer: fine)').matches && cursor) {
    let cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    let dx = cx, dy = cy;
    document.addEventListener('mousemove', (e) => {
      cx = e.clientX; cy = e.clientY;
      cursor.classList.add('active');
    });
    document.addEventListener('mouseleave', () => cursor.classList.remove('active'));
    (function follow() {
      dx += (cx - dx) * 0.18;
      dy += (cy - dy) * 0.18;
      cursor.style.left = dx + 'px';
      cursor.style.top = dy + 'px';
      requestAnimationFrame(follow);
    })();
    document.querySelectorAll('a, button, .prop-card').forEach((el) => {
      el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
      el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
    });
  }

  // ── Enhancement 5: cinematic page-load sequence ──
  function runLoad() {
    document.body.classList.remove('is-loading');
    const logo = document.querySelector('.nav-logo');
    const links = document.querySelector('.nav-links');
    const cta = document.querySelector('.nav-cta');
    if (window.gsap && !prefersReduced) {
      gsap.set([logo, links, cta], { opacity: 0 });
      gsap.timeline()
        .to(logo,  { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.2)
        .to(links, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.7)
        .to(cta,   { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.85)
        .fromTo('#panel-1 .panel-eyebrow', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 0.5)
        .fromTo('#panel-1 .panel-headline', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out' }, 0.7)
        .fromTo('#panel-1 .panel-sub', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 0.95)
        .fromTo(hint, { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.4);
    } else {
      // No GSAP / reduced motion: just make sure everything is visible
      [logo, links, cta].forEach((el) => { if (el) el.style.opacity = '1'; });
    }
  }
  window.addEventListener('load', runLoad);
  // Safety net so the nav never stays invisible if 'load' is delayed
  setTimeout(() => { if (document.body.classList.contains('is-loading')) runLoad(); }, 2500);

  // ── Scroll-reveal for content sections ──
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !prefersReduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in-view'));
  }
})();
