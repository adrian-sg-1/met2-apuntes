/* ==========================================================================
   common.js — Navegación, Tema, Progreso de Lectura, Scroll-Spy y KaTeX
   ========================================================================== */

(function () {
  'use strict';

  var THEME_KEY = 'tema2_regresion_theme';

  function getStoredTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var btns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].textContent = theme === 'dark' ? '☀️' : '🌙';
      btns[i].setAttribute(
        'aria-label',
        theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
      );
      btns[i].setAttribute(
        'title',
        theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
      );
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  // Aplicar tema inicial lo antes posible
  applyTheme(getStoredTheme());

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Botones de tema
    var themeBtns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < themeBtns.length; i++) {
      themeBtns[i].addEventListener('click', function () {
        var current = document.documentElement.getAttribute('data-theme') || 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    }

    // 2. Drawer móvil
    var sidebar = document.getElementById('sidebar');
    var backdrop = document.getElementById('sidebar-backdrop');
    var menuBtn = document.getElementById('mobile-menu-btn');

    function closeDrawer() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
    }

    if (menuBtn && sidebar) {
      menuBtn.addEventListener('click', function () {
        var isOpen = sidebar.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('open', isOpen);
      });
    }
    if (backdrop) {
      backdrop.addEventListener('click', closeDrawer);
    }

    // 3. Barra de progreso de lectura
    var progressBar = document.getElementById('reading-progress');
    function updateProgress() {
      if (!progressBar) return;
      var scrollTop = window.scrollY || document.documentElement.scrollTop;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      progressBar.style.width = pct.toFixed(1) + '%';
    }
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    // 4. TOC automático por página + Scroll-Spy
    var tocList = document.getElementById('page-toc');
    var headings = document.querySelectorAll('.main-content h2[id], .main-content h3[id]');

    if (tocList && headings.length > 0) {
      if (tocList.children.length === 0) {
        for (var h = 0; h < headings.length; h++) {
          var hd = headings[h];
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = '#' + hd.id;
          a.textContent = hd.textContent.trim();
          a.className = 'toc-link' + (hd.tagName === 'H3' ? ' toc-sub' : '');
          a.addEventListener('click', closeDrawer);
          li.appendChild(a);
          tocList.appendChild(li);
        }
      }

      var tocLinks = tocList.querySelectorAll('a.toc-link');
      function updateScrollSpy() {
        var scrollPos = (window.scrollY || document.documentElement.scrollTop) + 110;
        var activeId = headings[0].id;
        for (var j = 0; j < headings.length; j++) {
          if (headings[j].offsetTop <= scrollPos) {
            activeId = headings[j].id;
          }
        }
        for (var k = 0; k < tocLinks.length; k++) {
          var href = tocLinks[k].getAttribute('href');
          tocLinks[k].classList.toggle('active', href === '#' + activeId);
        }
      }
      window.addEventListener('scroll', updateScrollSpy, { passive: true });
      updateScrollSpy();
    }

    // 5. Renderizado KaTeX
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\[', right: '\\]', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        strict: false
      });

      var katexErrors = document.querySelectorAll('.katex-error');
      if (katexErrors.length > 0) {
        console.warn('KaTeX errors detected:', katexErrors.length);
      }
    }
  });
})();
