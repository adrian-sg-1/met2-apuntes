/* ==========================================================================
   visuals.js — Ejemplos visuales interactivos para Tema 2: Regresión Lineal
   Compatible con file:// y http:// (sin módulos ES).
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Utilidades de tema, Canvas HiDPI y Álgebra ---------- */

  function getColors() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fallback) {
      var val = cs.getPropertyValue(name);
      return val ? val.trim() : fallback;
    }
    return {
      bg: v('--surface-code', '#f5f4ef'),
      surface: v('--surface', '#ffffff'),
      ink: v('--ink', '#1c2128'),
      muted: v('--muted', '#57606a'),
      grid: v('--canvas-grid', '#e5e2d8'),
      axis: v('--canvas-axis', '#8c959f'),
      primary: v('--primary', '#2b59c3'),
      primarySoft: v('--primary-soft', 'rgba(43,89,195,0.12)'),
      emerald: v('--emerald', '#0d9488'),
      emeraldSoft: v('--emerald-soft', 'rgba(13,148,136,0.14)'),
      amber: v('--amber', '#d97706'),
      amberSoft: v('--amber-soft', 'rgba(217,119,6,0.14)'),
      crimson: v('--crimson', '#dc2626'),
      crimsonSoft: v('--crimson-soft', 'rgba(220,38,38,0.14)')
    };
  }

  function setupCanvas(canvas, logicalW, logicalH) {
    var dpr = window.devicePixelRatio || 1;
    var parentW = canvas.parentElement ? canvas.parentElement.clientWidth : logicalW;
    var w = Math.max(260, parentW || logicalW);
    var h = Math.round((logicalH / logicalW) * w);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function computeOLS(pts) {
    var n = pts.length;
    var sx = 0, sy = 0;
    for (var i = 0; i < n; i++) {
      sx += pts[i].x;
      sy += pts[i].y;
    }
    var mx = sx / n;
    var my = sy / n;
    var num = 0, den = 0;
    for (var j = 0; j < n; j++) {
      var dx = pts[j].x - mx;
      num += dx * (pts[j].y - my);
      den += dx * dx;
    }
    var b1 = den > 0 ? num / den : 0;
    var b0 = my - b1 * mx;
    return { b0: b0, b1: b1, mx: mx, my: my };
  }

  // Resolución de sistema lineal Ax = b por eliminación gaussiana con pivoteo parcial
  function solveLinearSystem(A, b) {
    var n = b.length;
    var M = [];
    for (var i = 0; i < n; i++) {
      M[i] = A[i].slice();
      M[i].push(b[i]);
    }
    for (var col = 0; col < n; col++) {
      var maxRow = col;
      for (var row = col + 1; row < n; row++) {
        if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) {
          maxRow = row;
        }
      }
      var tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;

      var pivot = M[col][col];
      if (Math.abs(pivot) < 1e-12) pivot = 1e-12;
      for (var j = col; j <= n; j++) {
        M[col][j] /= pivot;
      }
      for (var r = 0; r < n; r++) {
        if (r === col) continue;
        var factor = M[r][col];
        for (var c = col; c <= n; c++) {
          M[r][c] -= factor * M[col][c];
        }
      }
    }
    var x = [];
    for (var k = 0; k < n; k++) x.push(M[k][n]);
    return x;
  }

  function fitPolyNormalized(pts, deg, xMin, xMax) {
    var m = deg + 1;
    var A = [];
    var B = [];
    for (var r = 0; r < m; r++) {
      A[r] = [];
      for (var c = 0; c < m; c++) A[r][c] = 0;
      B[r] = 0;
    }
    var mid = (xMin + xMax) / 2;
    var half = (xMax - xMin) / 2 || 1;

    for (var i = 0; i < pts.length; i++) {
      var z = (pts[i].x - mid) / half;
      var powers = [1];
      for (var p = 1; p < 2 * m; p++) powers[p] = powers[p - 1] * z;
      for (var row = 0; row < m; row++) {
        for (var col = 0; col < m; col++) {
          A[row][col] += powers[row + col];
        }
        B[row] += powers[row] * pts[i].y;
      }
    }
    // Estabilización numérica mínima para grados altos
    for (var d = 0; d < m; d++) A[d][d] += 1e-9;

    var coeffs = solveLinearSystem(A, B);
    return function (x) {
      var z = (x - mid) / half;
      var y = 0;
      var zp = 1;
      for (var k = 0; k < coeffs.length; k++) {
        y += coeffs[k] * zp;
        zp *= z;
      }
      return y;
    };
  }

  function drawGridAxes(ctx, pad, w, h, xMin, xMax, yMin, yMax, c, xLabel, yLabel) {
    var pw = w - pad.l - pad.r;
    var ph = h - pad.t - pad.b;

    function tx(x) { return pad.l + ((x - xMin) / (xMax - xMin)) * pw; }
    function ty(y) { return pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph; }

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = c.muted;

    var xSteps = 5;
    for (var i = 0; i <= xSteps; i++) {
      var xv = xMin + (i / xSteps) * (xMax - xMin);
      var px = tx(xv);
      ctx.beginPath();
      ctx.moveTo(px, pad.t);
      ctx.lineTo(px, pad.t + ph);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(Number(xv.toFixed(1)), px, pad.t + ph + 16);
    }

    var ySteps = 5;
    for (var j = 0; j <= ySteps; j++) {
      var yv = yMin + (j / ySteps) * (yMax - yMin);
      var py = ty(yv);
      ctx.beginPath();
      ctx.moveTo(pad.l, py);
      ctx.lineTo(pad.l + pw, py);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(Number(yv.toFixed(1)), pad.l - 7, py + 4);
    }

    ctx.strokeStyle = c.axis;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(pad.l, pad.t, pw, ph);

    if (yMin <= 0 && yMax >= 0) {
      var y0 = ty(0);
      ctx.save();
      ctx.strokeStyle = c.axis;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, y0);
      ctx.lineTo(pad.l + pw, y0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = c.muted;
    ctx.font = '600 12px Inter, sans-serif';
    if (xLabel) {
      ctx.textAlign = 'center';
      ctx.fillText(xLabel, pad.l + pw / 2, h - 6);
    }
    if (yLabel) {
      ctx.save();
      ctx.translate(14, pad.t + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }

    return { tx: tx, ty: ty, pw: pw, ph: ph };
  }

  /* ---------- 1. Mapa conceptual interactivo (index.html) ---------- */
  function initHomeConceptMap() {
    var root = document.getElementById('home-concept-map');
    if (!root) return;

    var infoBox = document.getElementById('concept-map-detail');
    var nodes = root.querySelectorAll('[data-node]');
    var details = {
      '2.1': {
        title: '2.1. Modelo Clásico y MCO',
        text: 'Formula el modelo Y = Xβ + U, estima por Mínimos Cuadrados Ordinarios, interpreta parámetros según forma funcional (lineal, cuadrático, Cobb-Douglas, exponencial), construye intervalos de confianza, contrastes (F global, t, F parcial) y predicciones.',
        href: 'tema-2-1.html'
      },
      '2.2': {
        title: '2.2. Variables Ficticias (Dummy)',
        text: 'Incorpora factores cualitativos con valores 0/1 respetando la regla k−1 (evitar multicolinealidad exacta), separa dos rectas en un solo modelo mediante interacciones y domina el método sistemático de los 5 pasos.',
        href: 'tema-2-2.html'
      },
      '2.3': {
        title: '2.3. Diagnosis Gráfica y Multicolinealidad',
        text: 'Audita residuos estudentizados (rt_i), papel probabilístico normal y gráficos de especificación (caso Supermercados Consum) y detecta multicolinealidad mediante R⁻¹ y el factor VIF frente a los límites UPV.',
        href: 'tema-2-3.html'
      },
      '2.4': {
        title: '2.4. Heterocedasticidad y Autocorrelación',
        text: 'Analiza qué ocurre cuando Ω ≠ σ²I (MCO sigue insesgado pero pierde eficiencia e invalida t y F). Aprende a diagnosticar con White, Breusch-Pagan, Goldfeld-Quandt, Durbin-Watson o Breusch-Godfrey, y a corregir con MCP, Prais-Winsten o errores robustos.',
        href: 'tema-2-4.html'
      },
      '2.5': {
        title: '2.5. Validación y Selección de Modelos',
        text: 'Audita las 5 hipótesis de los residuos, evalúa la capacidad predictiva fuera de muestra (validación cruzada: Holdout, k-Fold, LOO) y elige el mejor modelo con Stepwise, R² corregido, Cp, AIC y BIC.',
        href: 'tema-2-5.html'
      },
      '3': {
        title: 'Tema 3. Regresión Logística',
        text: 'Modeliza respuestas cualitativas binarias mediante logit y Odds Ratios (e^β), estima por Máxima Verosimilitud, contrasta con Desviación, Wald y RV, evalúa matrices de confusión y pseudo-R² de McFadden (caso INE 2015).',
        href: 'tema-3.html'
      }
    };

    function selectNode(id) {
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].classList.toggle('active-node', nodes[i].getAttribute('data-node') === id);
      }
      var d = details[id];
      if (infoBox && d) {
        infoBox.innerHTML =
          '<strong>' + d.title + ':</strong> ' + d.text +
          ' <a href="' + d.href + '" style="font-weight:700; margin-left:0.35rem;">Ir al apartado →</a>';
      }
    }

    for (var i = 0; i < nodes.length; i++) {
      nodes[i].addEventListener('click', function () {
        selectNode(this.getAttribute('data-node'));
      });
      nodes[i].addEventListener('mouseenter', function () {
        selectNode(this.getAttribute('data-node'));
      });
    }
    selectNode('2.1');
  }

  /* ---------- 2. Laboratorio MCO y Varianza Condicional (tema-2-1.html) ---------- */
  function initMcoLab() {
    var root = document.getElementById('mco-lab');
    if (!root) return;

    var canvas = document.getElementById('mco-canvas');
    var b0Slider = document.getElementById('mco-b0');
    var b1Slider = document.getElementById('mco-b1');
    var b0Val = document.getElementById('mco-b0-val');
    var b1Val = document.getElementById('mco-b1-val');
    var chkSq = document.getElementById('mco-show-squares');
    var chkMarg = document.getElementById('mco-show-marginal');
    var btnOpt = document.getElementById('mco-fit-optimal');

    // Dataset realista: X = superficie (decenas de m², 4 a 15 => 40 a 150 m²), Y = precio (miles de €)
    var pts = [
      { x: 4.5, y: 118 },
      { x: 5.5, y: 132 },
      { x: 6.2, y: 158 },
      { x: 7.0, y: 162 },
      { x: 7.8, y: 195 },
      { x: 8.5, y: 188 },
      { x: 9.4, y: 224 },
      { x: 10.2, y: 230 },
      { x: 11.0, y: 256 },
      { x: 12.0, y: 264 },
      { x: 13.2, y: 298 },
      { x: 14.5, y: 315 }
    ];

    var ols = computeOLS(pts);
    var sct = 0;
    for (var i = 0; i < pts.length; i++) {
      sct += Math.pow(pts[i].y - ols.my, 2);
    }

    function setOptimal() {
      b0Slider.value = ols.b0.toFixed(1);
      b1Slider.value = ols.b1.toFixed(1);
    }
    setOptimal();

    function draw() {
      var c = getColors();
      var setup = setupCanvas(canvas, 760, 380);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 22, r: 22, b: 42, l: 52 };
      var sc = drawGridAxes(ctx, pad, w, h, 3.5, 15.5, 80, 350, c, 'Superficie (decenas de m²)', 'Precio (miles €)');

      var b0 = parseFloat(b0Slider.value);
      var b1 = parseFloat(b1Slider.value);
      b0Val.textContent = b0.toFixed(1);
      b1Val.textContent = b1.toFixed(1);

      var scr = 0, sce = 0;
      for (var i = 0; i < pts.length; i++) {
        var yhat = b0 + b1 * pts[i].x;
        var e = pts[i].y - yhat;
        scr += e * e;
        sce += Math.pow(yhat - ols.my, 2);
      }
      var r2 = Math.max(-9.99, 1 - scr / sct);
      var s = Math.sqrt(scr / (pts.length - 2));

      // Media marginal Y_bar
      if (chkMarg.checked) {
        var ym = sc.ty(ols.my);
        ctx.save();
        ctx.strokeStyle = c.amber;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(pad.l, ym);
        ctx.lineTo(w - pad.r, ym);
        ctx.stroke();
        ctx.fillStyle = c.amber;
        ctx.font = '700 12px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Media marginal Ȳ = ' + ols.my.toFixed(1) + ' (mayor dispersión)', pad.l + 8, ym - 8);
        ctx.restore();
      }

      // Recta óptima MCO tenue de referencia
      ctx.save();
      ctx.strokeStyle = c.emerald;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sc.tx(3.5), sc.ty(ols.b0 + ols.b1 * 3.5));
      ctx.lineTo(sc.tx(15.5), sc.ty(ols.b0 + ols.b1 * 15.5));
      ctx.stroke();
      ctx.restore();

      // Cuadrados de residuos y segmentos verticales
      for (var j = 0; j < pts.length; j++) {
        var px = sc.tx(pts[j].x);
        var py = sc.ty(pts[j].y);
        var pyhat = sc.ty(b0 + b1 * pts[j].x);

        if (chkSq.checked) {
          var side = Math.abs(py - pyhat);
          var topY = Math.min(py, pyhat);
          ctx.fillStyle = c.crimsonSoft;
          ctx.strokeStyle = c.crimson;
          ctx.lineWidth = 1;
          ctx.fillRect(px, topY, side, side);
          ctx.strokeRect(px, topY, side, side);
        }

        ctx.strokeStyle = c.crimson;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, pyhat);
        ctx.stroke();
      }

      // Recta ajustada del usuario
      ctx.strokeStyle = c.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sc.tx(3.5), sc.ty(b0 + b1 * 3.5));
      ctx.lineTo(sc.tx(15.5), sc.ty(b0 + b1 * 15.5));
      ctx.stroke();

      // Puntos observados
      for (var k = 0; k < pts.length; k++) {
        ctx.fillStyle = c.primary;
        ctx.beginPath();
        ctx.arc(sc.tx(pts[k].x), sc.ty(pts[k].y), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = c.surface;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // KPIs
      document.getElementById('mco-kpi-scr').textContent = scr.toFixed(1);
      document.getElementById('mco-kpi-sct').textContent = sct.toFixed(1);
      document.getElementById('mco-kpi-r2').textContent = (r2 * 100).toFixed(1) + '%';
      document.getElementById('mco-kpi-s').textContent = s.toFixed(2);
    }

    b0Slider.addEventListener('input', draw);
    b1Slider.addEventListener('input', draw);
    chkSq.addEventListener('change', draw);
    chkMarg.addEventListener('change', draw);
    btnOpt.addEventListener('click', function () {
      setOptimal();
      draw();
    });
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 3. Explorador de las 5 Formas Funcionales (tema-2-1.html) ---------- */
  function initFunctionalForms() {
    var root = document.getElementById('functional-forms-lab');
    if (!root) return;

    var canvas = document.getElementById('ff-canvas');
    var tabs = root.querySelectorAll('[data-ff-tab]');
    var p1 = document.getElementById('ff-p1');
    var p2 = document.getElementById('ff-p2');
    var p1Label = document.getElementById('ff-p1-label');
    var p2Label = document.getElementById('ff-p2-label');
    var p1Val = document.getElementById('ff-p1-val');
    var p2Val = document.getElementById('ff-p2-val');
    var interpEl = document.getElementById('ff-interp');

    var mode = 'linear';

    var configs = {
      linear: {
        l1: 'β₀ (Ordenada)', min1: 5, max1: 40, step1: 1, val1: 15,
        l2: 'β₁ (Pendiente)', min2: -4, max2: 6, step2: 0.2, val2: 3.0
      },
      interaction: {
        l1: 'β₁ (Efecto base X₁ si X₂=0)', min1: 1, max1: 6, step1: 0.2, val1: 2.5,
        l2: 'β₃ (Cambio de pendiente si X₂=1)', min2: -3, max2: 5, step2: 0.2, val2: 2.0
      },
      quadratic: {
        l1: 'β₁ (Pendiente inicial en X₁=0)', min1: 0, max1: 14, step1: 0.5, val1: 9.0,
        l2: 'β₂ (Curvatura X₁²)', min2: -1.0, max2: 0.8, step2: 0.05, val2: -0.45
      },
      cobbdouglas: {
        l1: 'β₀ (Nivel si X₁=1)', min1: 5, max1: 30, step1: 1, val1: 12,
        l2: 'β₁ (Elasticidad)', min2: 0.1, max2: 1.8, step2: 0.05, val2: 0.65
      },
      exponential: {
        l1: 'β₀ (Nivel si X₁=0)', min1: 5, max1: 30, step1: 1, val1: 10,
        l2: 'β₁ (Semielasticidad)', min2: -0.15, max2: 0.25, step2: 0.01, val2: 0.14
      }
    };

    function applyConfig(m) {
      mode = m;
      var cfg = configs[m];
      p1Label.textContent = cfg.l1;
      p1.min = cfg.min1; p1.max = cfg.max1; p1.step = cfg.step1; p1.value = cfg.val1;
      p2Label.textContent = cfg.l2;
      p2.min = cfg.min2; p2.max = cfg.max2; p2.step = cfg.step2; p2.value = cfg.val2;
      for (var i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('active', tabs[i].getAttribute('data-ff-tab') === m);
      }
      draw();
    }

    function draw() {
      var a = parseFloat(p1.value);
      var b = parseFloat(p2.value);
      p1Val.textContent = a.toFixed(2).replace(/\.00$/, '');
      p2Val.textContent = b.toFixed(2).replace(/\.?0+$/, '') || '0';

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 320);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 22, r: 22, b: 40, l: 50 };

      var xMin = mode === 'cobbdouglas' ? 0.5 : 0;
      var xMax = 10;
      var yMin = 0, yMax = 80;
      if (mode === 'exponential' && b > 0.16) yMax = 120;
      if (mode === 'quadratic' && b > 0.3) yMax = 140;

      var sc = drawGridAxes(ctx, pad, w, h, xMin, xMax, yMin, yMax, c, 'Variable explicativa X₁', 'Valor esperado E(Y|X)');

      function plotCurve(fn, color, label, labelX) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        var steps = 120;
        for (var i = 0; i <= steps; i++) {
          var xv = xMin + (i / steps) * (xMax - xMin);
          var yv = fn(xv);
          var px = sc.tx(xv);
          var py = Math.max(pad.t, Math.min(pad.t + sc.ph, sc.ty(yv)));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        if (label) {
          ctx.fillStyle = color;
          ctx.font = '700 12px Inter, sans-serif';
          ctx.textAlign = 'left';
          var ly = Math.max(pad.t + 14, Math.min(pad.t + sc.ph - 8, sc.ty(fn(labelX)) - 8));
          ctx.fillText(label, sc.tx(labelX) - 65, ly);
        }
      }

      if (mode === 'linear') {
        plotCurve(function (x) { return a + b * x; }, c.primary, 'Y = ' + a + ' + ' + b + 'X₁', 7.5);
        interpEl.innerHTML =
          '<strong>Lectura de examen (Lineal):</strong> Cuando X₁ = 0, la media esperada de Y es <strong>' + a.toFixed(1) + '</strong>. ' +
          'Por cada unidad adicional de X₁ (ceteris paribus), Y varía en promedio <strong>' + (b >= 0 ? '+' : '') + b.toFixed(1) + '</strong> unidades.';
      } else if (mode === 'interaction') {
        plotCurve(function (x) { return 12 + a * x; }, c.emerald, 'X₂ = 0 (pendiente ' + a.toFixed(1) + ')', 7.0);
        plotCurve(function (x) { return 12 + (a + b) * x; }, c.primary, 'X₂ = 1 (pendiente ' + (a + b).toFixed(1) + ')', 6.5);
        interpEl.innerHTML =
          '<strong>Lectura de examen (Interacción):</strong> Cuando X₂ = 0, un aumento unitario de X₁ eleva Y en <strong>' + a.toFixed(1) + '</strong>. ' +
          'Al pasar X₂ a 1, el efecto marginal de X₁ cambia en <strong>' + (b >= 0 ? '+' : '') + b.toFixed(1) + '</strong>, pasando a ser <strong>' + (a + b).toFixed(1) + '</strong>.';
      } else if (mode === 'quadratic') {
        plotCurve(function (x) { return 10 + a * x + b * x * x; }, c.primary, 'Curva cuadrática', 7.2);
        var regime = b < 0
          ? 'crecimiento decreciente / saturación (máximo en X₁ = ' + (-a / (2 * b)).toFixed(1) + ')'
          : (b > 0 ? 'crecimiento acelerado (convexo)' : 'relación lineal pura');
        interpEl.innerHTML =
          '<strong>Lectura de examen (Cuadrático):</strong> Al pasar X₁ de 0 a 1, Y aumenta en β₁ + β₂ = <strong>' + (a + b).toFixed(2) + '</strong>. ' +
          'Como β₂ = ' + b.toFixed(2) + ', el modelo muestra <strong>' + regime + '</strong>.';
      } else if (mode === 'cobbdouglas') {
        plotCurve(function (x) { return a * Math.pow(x, b); }, c.primary, 'Y = ' + a + ' · X₁^' + b.toFixed(2), 7.2);
        interpEl.innerHTML =
          '<strong>Lectura de examen (Multiplicativo / Cobb-Douglas):</strong> Cuando X₁ = 1, Y vale <strong>' + a.toFixed(1) + '</strong>. ' +
          'β₁ = <strong>' + b.toFixed(2) + '</strong> es una <strong>elasticidad</strong>: si X₁ aumenta un <strong>1%</strong>, Y aumenta en promedio un <strong>' + b.toFixed(2) + '%</strong>.';
      } else if (mode === 'exponential') {
        plotCurve(function (x) { return a * Math.exp(b * x); }, c.primary, 'Y = ' + a + ' · e^(' + b.toFixed(2) + 'X₁)', 6.8);
        interpEl.innerHTML =
          '<strong>Lectura de examen (Exponencial):</strong> Cuando X₁ = 0, Y vale <strong>' + a.toFixed(1) + '</strong>. ' +
          'β₁ = <strong>' + b.toFixed(2) + '</strong> es una <strong>semielasticidad</strong>: si X₁ sube en <strong>1 unidad</strong>, Y varía aproximadamente un <strong>' + (b * 100).toFixed(1) + '%</strong>.';
      }
    }

    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        applyConfig(this.getAttribute('data-ff-tab'));
      });
    }
    p1.addEventListener('input', draw);
    p2.addEventListener('input', draw);
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    applyConfig('quadratic');
  }

  /* ---------- 4. Dos rectas en un modelo (tema-2-2.html) ---------- */
  function initDummyLinesLab() {
    var root = document.getElementById('dummy-lines-lab');
    if (!root) return;

    var canvas = document.getElementById('dummy-canvas');
    var g0 = document.getElementById('dl-g0');
    var g1 = document.getElementById('dl-g1');
    var g2 = document.getElementById('dl-g2');
    var g3 = document.getElementById('dl-g3');
    var eqBox = document.getElementById('dl-equations');
    var presetBtns = root.querySelectorAll('[data-dl-preset]');

    function applyPreset(name) {
      if (name === 'full') { g0.value = 20; g1.value = 12; g2.value = 3.0; g3.value = 2.0; }
      else if (name === 'parallel') { g0.value = 20; g1.value = 15; g2.value = 3.5; g3.value = 0; }
      else if (name === 'same-origin') { g0.value = 20; g1.value = 0; g2.value = 2.5; g3.value = 2.5; }
      else if (name === 'same') { g0.value = 22; g1.value = 0; g2.value = 3.5; g3.value = 0; }
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle('active', presetBtns[i].getAttribute('data-dl-preset') === name);
      }
      draw();
    }

    function draw() {
      var v0 = parseFloat(g0.value), v1 = parseFloat(g1.value), v2 = parseFloat(g2.value), v3 = parseFloat(g3.value);
      document.getElementById('dl-g0-val').textContent = v0.toFixed(0);
      document.getElementById('dl-g1-val').textContent = v1.toFixed(0);
      document.getElementById('dl-g2-val').textContent = v2.toFixed(1);
      document.getElementById('dl-g3-val').textContent = v3.toFixed(1);

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 350);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 24, r: 24, b: 42, l: 52 };
      var sc = drawGridAxes(ctx, pad, w, h, 0, 12, 0, 100, c, 'Años de experiencia (X)', 'Salario (miles €)');

      // Recta D2 = 0 (Referencia: Mujer)
      ctx.strokeStyle = c.emerald;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sc.tx(0), sc.ty(v0));
      ctx.lineTo(sc.tx(12), sc.ty(v0 + v2 * 12));
      ctx.stroke();

      // Recta D2 = 1 (Alternativo: Hombre)
      ctx.strokeStyle = c.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sc.tx(0), sc.ty(v0 + v1));
      ctx.lineTo(sc.tx(12), sc.ty(v0 + v1 + (v2 + v3) * 12));
      ctx.stroke();

      // Anotación visual de γ1 en X = 0
      if (Math.abs(v1) > 1) {
        var xZero = sc.tx(0.35);
        var yA = sc.ty(v0 + v2 * 0.35);
        var yB = sc.ty(v0 + v1 + (v2 + v3) * 0.35);
        ctx.save();
        ctx.strokeStyle = c.amber;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(xZero, yA);
        ctx.lineTo(xZero, yB);
        ctx.stroke();
        ctx.fillStyle = c.amber;
        ctx.font = '700 12px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('γ₁ = ' + (v1 >= 0 ? '+' : '') + v1.toFixed(0) + ' (salto en origen)', xZero + 8, (yA + yB) / 2 + 4);
        ctx.restore();
      }

      // Etiquetas de rectas
      ctx.font = '700 12px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = c.emerald;
      ctx.fillText('D₂ = 0 (Ref.): pendiente ' + v2.toFixed(1), sc.tx(11.6), Math.max(pad.t + 16, sc.ty(v0 + v2 * 11.6) + 16));
      ctx.fillStyle = c.primary;
      ctx.fillText('D₂ = 1 (Alt.): pendiente ' + (v2 + v3).toFixed(1), sc.tx(11.6), Math.max(pad.t + 16, sc.ty(v0 + v1 + (v2 + v3) * 11.6) - 10));

      eqBox.innerHTML =
        '<div><strong>Grupo referencia (D₂ = 0):</strong> <code>E[Y] = ' + v0.toFixed(0) + ' + ' + v2.toFixed(1) + '·X</code></div>' +
        '<div><strong>Grupo alternativo (D₂ = 1):</strong> <code>E[Y] = (' + v0.toFixed(0) + (v1 >= 0 ? ' + ' : ' − ') + Math.abs(v1).toFixed(0) + ') + (' + v2.toFixed(1) + (v3 >= 0 ? ' + ' : ' − ') + Math.abs(v3).toFixed(1) + ')·X = ' + (v0 + v1).toFixed(0) + ' + ' + (v2 + v3).toFixed(1) + '·X</code></div>';
    }

    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function () {
        applyPreset(this.getAttribute('data-dl-preset'));
      });
    }
    [g0, g1, g2, g3].forEach(function (el) { el.addEventListener('input', draw); });
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    applyPreset('full');
  }

  /* ---------- 5. Dummy de Impulso + Matriz Sexo×Edad (tema-2-2.html) ---------- */
  function initImpulseAndMatrixLab() {
    var impCanvas = document.getElementById('impulse-canvas');
    var impToggle = document.getElementById('impulse-toggle');
    var impNote = document.getElementById('impulse-note');

    if (impCanvas && impToggle) {
      // Datos normales + 1 dato anómalo (mes de huelga en X=9, Y cae drásticamente)
      var normalPts = [
        { x: 1, y: 15 }, { x: 2, y: 19 }, { x: 3, y: 24 }, { x: 4, y: 27 },
        { x: 5, y: 31 }, { x: 6, y: 36 }, { x: 7, y: 39 }, { x: 8, y: 44 },
        { x: 10, y: 52 }
      ];
      var outlier = { x: 9, y: 11 }; // Huelga
      var allPts = normalPts.concat([outlier]);

      var olsNoDummy = computeOLS(allPts);
      var olsWithDummy = computeOLS(normalPts); // Al absorber el único punto con HUELGA=1, la pendiente queda idéntica a los puntos normales

      function drawImpulse() {
        var useDummy = impToggle.checked;
        var c = getColors();
        var setup = setupCanvas(impCanvas, 740, 300);
        var ctx = setup.ctx, w = setup.w, h = setup.h;
        var pad = { t: 20, r: 22, b: 38, l: 48 };
        var sc = drawGridAxes(ctx, pad, w, h, 0, 11, 0, 62, c, 'Mes / Actividad (X)', 'Capturas / Producción (Y)');

        var fit = useDummy ? olsWithDummy : olsNoDummy;

        // Recta estimada
        ctx.strokeStyle = useDummy ? c.emerald : c.crimson;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sc.tx(0.5), sc.ty(fit.b0 + fit.b1 * 0.5));
        ctx.lineTo(sc.tx(10.5), sc.ty(fit.b0 + fit.b1 * 10.5));
        ctx.stroke();

        // Puntos normales
        for (var i = 0; i < normalPts.length; i++) {
          ctx.fillStyle = c.primary;
          ctx.beginPath();
          ctx.arc(sc.tx(normalPts[i].x), sc.ty(normalPts[i].y), 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Outlier de huelga
        var ox = sc.tx(outlier.x), oy = sc.ty(outlier.y);
        if (useDummy) {
          var oyHat = sc.ty(fit.b0 + fit.b1 * outlier.x);
          ctx.strokeStyle = c.amber;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(ox, oyHat);
          ctx.lineTo(ox, oy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = c.amber;
          ctx.font = '700 12px Inter, sans-serif';
          ctx.textAlign = 'right';
          var jump = outlier.y - (fit.b0 + fit.b1 * outlier.x);
          ctx.fillText('β₁(HUELGA) = ' + jump.toFixed(1), ox - 10, (oy + oyHat) / 2);
        }

        ctx.fillStyle = c.crimson;
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.ink;
        ctx.font = '700 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Huelga', ox, oy + 18);

        impNote.innerHTML = useDummy
          ? '<strong>Con dummy de impulso (HUELGA = 1):</strong> La pendiente β₂ = <strong>' + fit.b1.toFixed(2) + '</strong> se mantiene fiel a la tendencia real, mientras β₁ absorbe exactamente la caída puntual de ese mes. Como solo hay 1 punto con HUELGA = 1, es imposible estimar una pendiente propia (<code>HUELGA · X</code>).'
          : '<strong>Sin dummy de impulso:</strong> El dato atípico tira de la recta hacia abajo y sesga la pendiente hasta <strong>' + fit.b1.toFixed(2) + '</strong> (cuando la pendiente real ronda 4,1).';
      }

      impToggle.addEventListener('change', drawImpulse);
      document.addEventListener('themechange', drawImpulse);
      window.addEventListener('resize', drawImpulse);
      drawImpulse();
    }

    // Parte B: Matriz interactiva Sexo x Edad
    var matrixRoot = document.getElementById('matrix-sexo-edad');
    var matrixDetail = document.getElementById('matrix-cell-detail');
    if (matrixRoot && matrixDetail) {
      var cells = matrixRoot.querySelectorAll('.matrix-cell-btn');
      var descMap = {
        'H-16': '<strong>Hombre 16–29 (Referencia):</strong> μ. Es la categoría base donde todas las variables ficticias valen 0.',
        'H-30': '<strong>Hombre 30–44:</strong> μ + α₁. Aquí α₁ mide la diferencia de gasto medio de los hombres de 30–44 años respecto a los hombres de 16–29 años.',
        'H-45': '<strong>Hombre 45–64:</strong> μ + α₂. Aquí α₂ mide la diferencia de gasto medio de los hombres de 45–64 años respecto a los hombres de 16–29 años.',
        'H-65': '<strong>Hombre ≥65:</strong> μ + α₃. Aquí α₃ mide la diferencia de gasto medio de los hombres de 65+ años respecto a los hombres de 16–29 años.',
        'M-16': '<strong>Mujer 16–29:</strong> μ + β₁. Aquí β₁ mide la diferencia de gasto medio de las mujeres frente a los hombres dentro del tramo de referencia (16–29 años).',
        'M-30': '<strong>Mujer 30–44:</strong> μ + β₁ + α₁ + γ₁. La interacción γ₁ mide el exceso o defecto de gasto específico de las mujeres de 30–44 años más allá de sumar el efecto general de ser mujer (β₁) y el efecto edad (α₁).',
        'M-45': '<strong>Mujer 45–64:</strong> μ + β₁ + α₂ + γ₂. Despejando: γ₂ = E[GASTO(Mujer, 45–64)] − (μ + β₁ + α₂). Recoge la interacción específica entre ser mujer y tener 45–64 años.',
        'M-65': '<strong>Mujer ≥65:</strong> μ + β₁ + α₃ + γ₃. La interacción γ₃ captura la diferencia diferencial propia de las mujeres mayores de 65 años respecto a la suma de efectos individuales.'
      };
      for (var k = 0; k < cells.length; k++) {
        cells[k].addEventListener('click', function () {
          for (var m = 0; m < cells.length; m++) cells[m].classList.remove('selected');
          this.classList.add('selected');
          var key = this.getAttribute('data-cell');
          matrixDetail.innerHTML = descMap[key] || '';
        });
      }
    }
  }

  /* ---------- 6. Laboratorio Heterocedasticidad y MCP (tema-2-4.html) ---------- */
  function initHeteroLab() {
    var root = document.getElementById('hetero-lab');
    if (!root) return;

    var canvas = document.getElementById('hetero-canvas');
    var modeBtns = root.querySelectorAll('[data-hetero-mode]');
    var noteEl = document.getElementById('hetero-note');
    var mode = 'funnel';

    // Residuos deterministas para visualizar claramente banda constante vs embudo vs GQ vs MCP
    var n = 28;
    var baseZ = [
      0.55, -0.72, 0.30, -0.25, 0.85, -0.60, 0.15, -0.90, 0.45, -0.35,
      0.70, -0.50, 0.22, -0.82, 0.62, -0.18, 0.92, -0.68, 0.40, -0.55,
      0.78, -0.88, 0.28, -0.44, 0.66, -0.74, 0.52, -0.62
    ];
    var pts = [];
    for (var i = 0; i < n; i++) {
      var x = 1 + (i / (n - 1)) * 9; // X de 1 a 10
      pts.push({ idx: i, x: x, z: baseZ[i], h: x });
    }

    function setMode(m) {
      mode = m;
      for (var i = 0; i < modeBtns.length; i++) {
        modeBtns[i].classList.toggle('active', modeBtns[i].getAttribute('data-hetero-mode') === m);
      }
      draw();
    }

    function draw() {
      var c = getColors();
      var setup = setupCanvas(canvas, 760, 330);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 24, r: 22, b: 42, l: 52 };

      var yLim = (mode === 'homo' || mode === 'mcp') ? 3.5 : 14;
      var yLbl = mode === 'mcp' ? 'Residuo ponderado (eᵢ / hᵢ)' : 'Residuo (eᵢ)';
      var sc = drawGridAxes(ctx, pad, w, h, 0.5, 10.5, -yLim, yLim, c, 'Variable explicativa Xᵢ (ordenada de menor a mayor)', yLbl);

      // Envolventes visuales
      if (mode === 'funnel' || mode === 'gq') {
        ctx.save();
        ctx.strokeStyle = c.crimson;
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sc.tx(1), sc.ty(1.2 * 1));
        ctx.lineTo(sc.tx(10), sc.ty(1.2 * 10));
        ctx.moveTo(sc.tx(1), sc.ty(-1.2 * 1));
        ctx.lineTo(sc.tx(10), sc.ty(-1.2 * 10));
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = c.emerald;
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sc.tx(1), sc.ty(1.8));
        ctx.lineTo(sc.tx(10), sc.ty(1.8));
        ctx.moveTo(sc.tx(1), sc.ty(-1.8));
        ctx.lineTo(sc.tx(10), sc.ty(-1.8));
        ctx.stroke();
        ctx.restore();
      }

      // Banda central eliminada en Goldfeld-Quandt (6 observaciones centrales de 28 -> indices 11..16)
      var cStart = 11, cEnd = 16;
      if (mode === 'gq') {
        var xL = sc.tx(pts[cStart].x - 0.15);
        var xR = sc.tx(pts[cEnd].x + 0.15);
        ctx.fillStyle = c.amberSoft;
        ctx.fillRect(xL, pad.t, xR - xL, sc.ph);
        ctx.fillStyle = c.amber;
        ctx.font = '700 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('c observaciones centrales', (xL + xR) / 2, pad.t + 16);
        ctx.fillText('eliminadas (~20%)', (xL + xR) / 2, pad.t + 30);
      }

      var scr1 = 0, scr2 = 0, n1 = 0, n2 = 0;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var val;
        if (mode === 'homo') val = p.z * 1.5;
        else if (mode === 'mcp') val = p.z * 1.3;
        else val = p.z * p.h * 1.25;

        var color = c.primary;
        var alpha = 1;
        if (mode === 'gq') {
          if (i < cStart) { color = c.emerald; scr1 += val * val; n1++; }
          else if (i > cEnd) { color = c.crimson; scr2 += val * val; n2++; }
          else { color = c.muted; alpha = 0.35; }
        } else if (mode === 'homo' || mode === 'mcp') {
          color = c.emerald;
        } else {
          color = c.crimson;
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sc.tx(p.x), sc.ty(val), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (mode === 'homo') {
        noteEl.innerHTML = '<strong>Homocedasticidad:</strong> La dispersión de los residuos se mantiene dentro de una banda horizontal constante a lo largo de todo X. Los errores estándar de MCO son válidos.';
      } else if (mode === 'funnel') {
        noteEl.innerHTML = '<strong>Heterocedasticidad (efecto embudo / megáfono):</strong> La varianza crece con X (<code>Var(Uᵢ) = σ²Xᵢ²</code>). MCO sigue siendo insesgado, pero sus errores estándar y contrastes t y F son inválidos.';
      } else if (mode === 'gq') {
        var gl = n1 - 2;
        var cmr1 = scr1 / gl;
        var cmr2 = scr2 / gl;
        var fCalc = cmr2 / cmr1;
        noteEl.innerHTML = '<strong>Contraste de Goldfeld-Quandt:</strong> Se ordena por X, se eliminan las 6 observaciones centrales (<code>c ≈ 20%</code>) y se comparan las varianzas de los extremos: ' +
          '<code>CMR₁ = ' + cmr1.toFixed(2) + '</code> vs. <code>CMR₂ = ' + cmr2.toFixed(2) + '</code> → <strong>F = CMR₂ / CMR₁ = ' + fCalc.toFixed(2) + '</strong> (se rechaza homocedasticidad).';
      } else if (mode === 'mcp') {
        noteEl.innerHTML = '<strong>Tras aplicar Mínimos Cuadrados Ponderados (MCP):</strong> Al dividir toda la ecuación por <code>hᵢ = Xᵢ</code>, el nuevo error <code>Uᵢ* = Uᵢ/Xᵢ</code> recupera varianza constante <code>σ²</code>. ¡Atención: el R² de este modelo ponderado ya no es comparable con el original!';
      }
    }

    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].addEventListener('click', function () {
        setMode(this.getAttribute('data-hetero-mode'));
      });
    }
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    setMode('funnel');
  }

  /* ---------- 7. Simulador AR(1) y Gauge Durbin-Watson (tema-2-4.html) ---------- */
  function initAutocorrDwLab() {
    var root = document.getElementById('autocorr-dw-lab');
    if (!root) return;

    var cTime = document.getElementById('ac-time-canvas');
    var cScatter = document.getElementById('ac-scatter-canvas');
    var cDw = document.getElementById('ac-dw-canvas');
    var rhoSlider = document.getElementById('ac-rho');
    var rhoVal = document.getElementById('ac-rho-val');

    // Innovaciones fijas N(0,1) para que el deslizador varíe suavemente la misma serie
    var eps = [
      0.48, -0.92, 1.15, -0.34, 0.76, 1.32, -0.68, -1.05, 0.25, 0.89,
      -0.42, -1.24, 0.61, 0.95, -0.18, -0.77, 1.10, 0.38, -0.85, -0.49,
      0.92, 0.54, -1.12, -0.29, 0.81, 1.04, -0.63, -0.95, 0.41, 0.68
    ];
    var n = eps.length;

    function draw() {
      var rho = parseFloat(rhoSlider.value);
      rhoVal.textContent = (rho >= 0 ? '+' : '') + rho.toFixed(2);

      // Generar U_t = rho * U_{t-1} + eps_t
      var u = [eps[0]];
      for (var t = 1; t < n; t++) {
        u.push(rho * u[t - 1] + eps[t]);
      }

      // Calcular DW y rho_hat muestral
      var numDw = 0, denDw = 0, numRho = 0;
      for (var i = 0; i < n; i++) {
        denDw += u[i] * u[i];
        if (i > 0) {
          numDw += Math.pow(u[i] - u[i - 1], 2);
          numRho += u[i] * u[i - 1];
        }
      }
      var dw = numDw / denDw;
      var rhoHat = numRho / denDw;

      var c = getColors();

      // 1. Gráfico e_t frente al tiempo t
      var s1 = setupCanvas(cTime, 440, 250);
      var maxAbs = 1;
      for (var k = 0; k < n; k++) maxAbs = Math.max(maxAbs, Math.abs(u[k]));
      var yLim = Math.ceil(maxAbs * 1.25);
      var sc1 = drawGridAxes(s1.ctx, { t: 18, r: 14, b: 36, l: 40 }, s1.w, s1.h, 1, n, -yLim, yLim, c, 'Periodo (t)', 'Residuo e_t');
      var ctx1 = s1.ctx;

      ctx1.strokeStyle = c.primary;
      ctx1.lineWidth = 2.2;
      ctx1.beginPath();
      for (var m = 0; m < n; m++) {
        var px = sc1.tx(m + 1), py = sc1.ty(u[m]);
        if (m === 0) ctx1.moveTo(px, py);
        else ctx1.lineTo(px, py);
      }
      ctx1.stroke();

      for (var p = 0; p < n; p++) {
        ctx1.fillStyle = u[p] >= 0 ? c.emerald : c.crimson;
        ctx1.beginPath();
        ctx1.arc(sc1.tx(p + 1), sc1.ty(u[p]), 3.5, 0, Math.PI * 2);
        ctx1.fill();
      }

      // 2. Diagrama e_t vs e_{t-1}
      var s2 = setupCanvas(cScatter, 440, 250);
      var sc2 = drawGridAxes(s2.ctx, { t: 18, r: 14, b: 36, l: 42 }, s2.w, s2.h, -yLim, yLim, -yLim, yLim, c, 'e_{t-1}', 'e_t');
      var ctx2 = s2.ctx;

      // Línea vertical x = 0 para marcar cuadrantes
      ctx2.save();
      ctx2.strokeStyle = c.axis;
      ctx2.setLineDash([4, 4]);
      ctx2.beginPath();
      ctx2.moveTo(sc2.tx(0), 18);
      ctx2.lineTo(sc2.tx(0), s2.h - 36);
      ctx2.stroke();
      ctx2.restore();

      // Recta de pendiente rho_hat
      ctx2.strokeStyle = c.amber;
      ctx2.lineWidth = 2.2;
      ctx2.beginPath();
      ctx2.moveTo(sc2.tx(-yLim), sc2.ty(-yLim * rhoHat));
      ctx2.lineTo(sc2.tx(yLim), sc2.ty(yLim * rhoHat));
      ctx2.stroke();

      for (var q = 1; q < n; q++) {
        ctx2.fillStyle = c.primary;
        ctx2.beginPath();
        ctx2.arc(sc2.tx(u[q - 1]), sc2.ty(u[q]), 4, 0, Math.PI * 2);
        ctx2.fill();
      }

      // 3. Gauge Durbin-Watson [0..4] (n=30, k=1 al 5%: dL=1.35, dU=1.49)
      var dL = 1.35, dU = 1.49;
      var s3 = setupCanvas(cDw, 760, 108);
      var ctx3 = s3.ctx, w3 = s3.w, h3 = s3.h;
      ctx3.fillStyle = c.bg;
      ctx3.fillRect(0, 0, w3, h3);

      var barL = 28, barR = w3 - 28, barW = barR - barL, barY = 38, barH = 26;
      function bx(val) { return barL + (val / 4) * barW; }

      var zones = [
        { from: 0, to: dL, color: c.crimsonSoft, stroke: c.crimson, label: 'Rechazo H₀ (ρ > 0)' },
        { from: dL, to: dU, color: c.amberSoft, stroke: c.amber, label: 'Indecisión' },
        { from: dU, to: 4 - dU, color: c.emeraldSoft, stroke: c.emerald, label: 'Acepto H₀ (Sin autocorr.)' },
        { from: 4 - dU, to: 4 - dL, color: c.amberSoft, stroke: c.amber, label: 'Indecisión' },
        { from: 4 - dL, to: 4, color: c.crimsonSoft, stroke: c.crimson, label: 'Rechazo H₀ (ρ < 0)' }
      ];

      zones.forEach(function (z) {
        var x1 = bx(z.from), x2 = bx(z.to);
        ctx3.fillStyle = z.color;
        ctx3.fillRect(x1, barY, x2 - x1, barH);
        ctx3.strokeStyle = z.stroke;
        ctx3.lineWidth = 1.2;
        ctx3.strokeRect(x1, barY, x2 - x1, barH);
        if (x2 - x1 > 75) {
          ctx3.fillStyle = z.stroke;
          ctx3.font = '700 11px Inter, sans-serif';
          ctx3.textAlign = 'center';
          ctx3.fillText(z.label, (x1 + x2) / 2, barY + 17);
        }
      });

      // Marcas numéricas
      var ticks = [0, dL, dU, 2, 4 - dU, 4 - dL, 4];
      var tickNames = ['0', 'dL=' + dL, 'dU=' + dU, '2', '4−dU', '4−dL', '4'];
      ctx3.fillStyle = c.muted;
      ctx3.font = '11px JetBrains Mono, monospace';
      ctx3.textAlign = 'center';
      for (var tIdx = 0; tIdx < ticks.length; tIdx++) {
        var txp = bx(ticks[tIdx]);
        ctx3.fillText(tickNames[tIdx], txp, barY + barH + 17);
      }

      // Aguja DW
      var dwX = bx(Math.max(0, Math.min(4, dw)));
      ctx3.fillStyle = c.ink;
      ctx3.beginPath();
      ctx3.moveTo(dwX, barY - 2);
      ctx3.lineTo(dwX - 7, barY - 14);
      ctx3.lineTo(dwX + 7, barY - 14);
      ctx3.closePath();
      ctx3.fill();
      ctx3.font = '700 12px JetBrains Mono, monospace';
      ctx3.fillText('DW = ' + dw.toFixed(2), Math.max(55, Math.min(w3 - 55, dwX)), 16);

      // Veredicto
      var verdict;
      if (dw < dL) verdict = 'Autocorrelación positiva (ρ > 0)';
      else if (dw <= dU) verdict = 'Zona de indecisión (positiva)';
      else if (dw < 4 - dU) verdict = 'No autocorrelación (ρ = 0)';
      else if (dw <= 4 - dL) verdict = 'Zona de indecisión (negativa)';
      else verdict = 'Autocorrelación negativa (ρ < 0)';

      document.getElementById('ac-kpi-rhohat').textContent = rhoHat.toFixed(2);
      document.getElementById('ac-kpi-dw').textContent = dw.toFixed(2);
      document.getElementById('ac-kpi-verdict').textContent = verdict;
    }

    rhoSlider.addEventListener('input', draw);
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 8. Sesgo vs. Varianza / Underfitting vs. Overfitting (tema-2-5.html) ---------- */
  function initBiasVarianceLab() {
    var root = document.getElementById('bias-variance-lab');
    if (!root) return;

    var cCurve = document.getElementById('bv-curve-canvas');
    var cError = document.getElementById('bv-error-canvas');
    var degSlider = document.getElementById('bv-degree');
    var degVal = document.getElementById('bv-degree-val');

    // Función verdadera suave + ruido moderado; 10 train + 4 test
    var trainPts = [
      { x: 0.6, y: 12.8 }, { x: 1.4, y: 16.2 }, { x: 2.3, y: 24.5 }, { x: 3.1, y: 29.0 },
      { x: 4.2, y: 31.8 }, { x: 5.1, y: 33.4 }, { x: 6.2, y: 30.1 }, { x: 7.4, y: 27.9 },
      { x: 8.5, y: 27.6 }, { x: 9.4, y: 33.0 }
    ];
    var testPts = [
      { x: 1.9, y: 20.5 }, { x: 4.6, y: 32.8 }, { x: 6.8, y: 28.4 }, { x: 8.9, y: 29.8 }
    ];

    function evalMetrics(fn, pts) {
      var sumE = 0, sumE2 = 0, sumAbs = 0;
      for (var i = 0; i < pts.length; i++) {
        var e = pts[i].y - fn(pts[i].x);
        sumE += e;
        sumE2 += e * e;
        sumAbs += Math.abs(e);
      }
      var n = pts.length;
      return {
        me: sumE / n,
        mse: sumE2 / n,
        rmse: Math.sqrt(sumE2 / n),
        mae: sumAbs / n,
        scr: sumE2
      };
    }

    // Precalcular curva RMSE train/test para grados 1..9
    var trainRmseAll = [], testRmseAll = [];
    for (var d = 1; d <= 9; d++) {
      var f = fitPolyNormalized(trainPts, d, 0, 10);
      trainRmseAll.push(evalMetrics(f, trainPts).rmse);
      testRmseAll.push(Math.min(25, evalMetrics(f, testPts).rmse));
    }

    function draw() {
      var deg = parseInt(degSlider.value, 10);
      degVal.textContent = 'Grado ' + deg;
      var fn = fitPolyNormalized(trainPts, deg, 0, 10);
      var mTrain = evalMetrics(fn, trainPts);
      var mTest = evalMetrics(fn, testPts);

      // R2, R2bar, AIC, BIC sobre entrenamiento (n=10, p=deg+1)
      var meanY = 0;
      for (var i = 0; i < trainPts.length; i++) meanY += trainPts[i].y;
      meanY /= trainPts.length;
      var sct = 0;
      for (var j = 0; j < trainPts.length; j++) sct += Math.pow(trainPts[j].y - meanY, 2);
      var r2 = 1 - mTrain.scr / sct;
      var nTr = trainPts.length;
      var p = deg + 1;
      var r2bar = (nTr - p > 0) ? 1 - (1 - r2) * ((nTr - 1) / (nTr - p)) : NaN;
      var scrSafe = Math.max(0.001, mTrain.scr);
      var aic = Math.log(scrSafe / nTr) + (2 * p) / nTr;
      var bic = Math.log(scrSafe / nTr) + (p * Math.log(nTr)) / nTr;

      var c = getColors();

      // 1. Gráfico de ajuste polinómico
      var s1 = setupCanvas(cCurve, 440, 280);
      var sc1 = drawGridAxes(s1.ctx, { t: 18, r: 16, b: 36, l: 42 }, s1.w, s1.h, 0, 10, 5, 45, c, 'X', 'Y');
      var ctx1 = s1.ctx;

      ctx1.strokeStyle = c.primary;
      ctx1.lineWidth = 2.6;
      ctx1.beginPath();
      for (var s = 0; s <= 140; s++) {
        var xv = (s / 140) * 10;
        var yv = fn(xv);
        var px = sc1.tx(xv);
        var py = Math.max(18, Math.min(s1.h - 36, sc1.ty(yv)));
        if (s === 0) ctx1.moveTo(px, py);
        else ctx1.lineTo(px, py);
      }
      ctx1.stroke();

      trainPts.forEach(function (pt) {
        ctx1.fillStyle = c.primary;
        ctx1.beginPath();
        ctx1.arc(sc1.tx(pt.x), sc1.ty(pt.y), 4.5, 0, Math.PI * 2);
        ctx1.fill();
      });

      testPts.forEach(function (pt) {
        ctx1.fillStyle = c.amber;
        ctx1.beginPath();
        ctx1.arc(sc1.tx(pt.x), sc1.ty(pt.y), 5.5, 0, Math.PI * 2);
        ctx1.fill();
        ctx1.strokeStyle = c.surface;
        ctx1.lineWidth = 1.5;
        ctx1.stroke();
      });

      // 2. Curva RMSE Entrenamiento vs Validación
      var s2 = setupCanvas(cError, 440, 280);
      var sc2 = drawGridAxes(s2.ctx, { t: 18, r: 16, b: 36, l: 44 }, s2.w, s2.h, 1, 9, 0, 15, c, 'Complejidad (grado del polinomio)', 'RMSE');
      var ctx2 = s2.ctx;

      // Marcador vertical del grado seleccionado
      ctx2.save();
      ctx2.strokeStyle = c.emerald;
      ctx2.setLineDash([4, 4]);
      ctx2.lineWidth = 1.8;
      ctx2.beginPath();
      ctx2.moveTo(sc2.tx(deg), 18);
      ctx2.lineTo(sc2.tx(deg), s2.h - 36);
      ctx2.stroke();
      ctx2.restore();

      function plotErrLine(arr, color, label, lyOffset) {
        ctx2.strokeStyle = color;
        ctx2.lineWidth = 2.5;
        ctx2.beginPath();
        for (var g = 0; g < arr.length; g++) {
          var gx = sc2.tx(g + 1);
          var gy = Math.max(18, Math.min(s2.h - 36, sc2.ty(arr[g])));
          if (g === 0) ctx2.moveTo(gx, gy);
          else ctx2.lineTo(gx, gy);
        }
        ctx2.stroke();
        ctx2.fillStyle = color;
        ctx2.font = '700 11px Inter, sans-serif';
        ctx2.textAlign = 'left';
        ctx2.fillText(label, sc2.tx(1.2), 34 + lyOffset);
      }

      plotErrLine(trainRmseAll, c.primary, '● RMSE Entrenamiento', 0);
      plotErrLine(testRmseAll, c.amber, '● RMSE Prueba (Validación)', 15);

      var regime;
      if (deg <= 2) regime = 'Falta de ajuste (Underfitting)';
      else if (deg <= 5) regime = 'Equilibrio óptimo';
      else regime = 'Sobreajuste (Overfitting)';

      document.getElementById('bv-kpi-regime').textContent = regime;
      document.getElementById('bv-kpi-rmse-tr').textContent = mTrain.rmse.toFixed(2);
      document.getElementById('bv-kpi-rmse-te').textContent = mTest.rmse.toFixed(2);
      document.getElementById('bv-kpi-mae-te').textContent = mTest.mae.toFixed(2);
      document.getElementById('bv-kpi-me-te').textContent = (mTest.me >= 0 ? '+' : '') + mTest.me.toFixed(2);
      document.getElementById('bv-kpi-r2bar').textContent = isNaN(r2bar) ? 'N/A (n=p)' : r2bar.toFixed(3);
      document.getElementById('bv-kpi-aic').textContent = aic.toFixed(2);
      document.getElementById('bv-kpi-bic').textContent = bic.toFixed(2);
    }

    degSlider.addEventListener('input', draw);
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 9. Estrategias de Partición (tema-2-5.html) ---------- */
  function initCrossValLab() {
    var root = document.getElementById('crossval-lab');
    if (!root) return;

    var tabs = root.querySelectorAll('[data-cv-tab]');
    var blocksWrap = document.getElementById('cv-blocks-wrap');
    var nextBtn = document.getElementById('cv-next-step');
    var infoEl = document.getElementById('cv-info');

    var strategy = 'kfold';
    var step = 0;
    var n = 10;

    function getTestSet(strat, st) {
      if (strat === 'holdout') return [7, 8, 9];
      if (strat === 'kfold') {
        var f = st % 5;
        return [f * 2, f * 2 + 1];
      }
      if (strat === 'loo') {
        return [st % n];
      }
      // montecarlo determinista por paso
      var combos = [[1, 4, 8], [0, 3, 7], [2, 5, 9], [0, 6, 8], [2, 4, 7]];
      return combos[st % combos.length];
    }

    function render() {
      for (var i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('active', tabs[i].getAttribute('data-cv-tab') === strategy);
      }

      var testIndices = getTestSet(strategy, step);
      blocksWrap.style.gridTemplateColumns = 'repeat(' + n + ', minmax(0, 1fr))';
      blocksWrap.innerHTML = '';

      for (var idx = 0; idx < n; idx++) {
        var isTest = testIndices.indexOf(idx) !== -1;
        var div = document.createElement('div');
        div.className = 'cv-block ' + (isTest ? 'cv-test' : 'cv-train');
        div.textContent = 'Obs ' + (idx + 1);
        div.title = isTest ? 'Conjunto de prueba (validación)' : 'Conjunto de entrenamiento';
        blocksWrap.appendChild(div);
      }

      var msgs = {
        holdout: '<strong>Retención (Holdout 70/30):</strong> Una única partición fija (Entrenamiento: 7 observaciones, Prueba: 3). Muy rápida, pero solo recomendable con muestras grandes y sin duplicados repartidos.',
        kfold: '<strong>k-Iteraciones (k-Fold, k = 5) — Iteración ' + ((step % 5) + 1) + ' de 5:</strong> Todos los bloques pasan una vez por validación (2 obs) y 4 veces por entrenamiento (8 obs). Promedia los 5 errores para evitar sesgos de partición.',
        loo: '<strong>Uno fuera (Leave-One-Out, k = n = 10) — Iteración ' + ((step % 10) + 1) + ' de 10:</strong> Entrena con 9 observaciones y valida sobre 1 sola. Máximo aprovechamiento muestral y resultado determinista, pero costoso si n es grande.',
        montecarlo: '<strong>Validación Aleatoria (Monte Carlo) — Repetición ' + ((step % 5) + 1) + ':</strong> Extrae aleatoriamente bloques de prueba de tamaño fijo en cada repetición. Algunos datos pueden repetirse en prueba o no salir nunca.'
      };
      infoEl.innerHTML = msgs[strategy] + ' <span style="display:inline-block;margin-left:0.4rem;">(Azul = Entrenamiento, Ámbar = Prueba)</span>';
    }

    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        strategy = this.getAttribute('data-cv-tab');
        step = 0;
        render();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        step++;
        render();
      });
    }
    render();
  }

  /* ---------- 10. Catálogo gráfico de residuos + Papel Normal (tema-2-3.html) ---------- */
  function initResidualCatalogLab() {
    var root = document.getElementById('residual-catalog-lab');
    if (!root) return;

    var cRes = document.getElementById('rc-res-canvas');
    var cQq = document.getElementById('rc-qq-canvas');
    var btns = root.querySelectorAll('[data-rc-mode]');
    var noteEl = document.getElementById('rc-note');
    var mode = 'ok';

    // Cuantiles normales estándar aproximados para n = 24 puntos ordenados
    var zBase = [
      -1.95, -1.52, -1.24, -1.03, -0.86, -0.71, -0.57, -0.45, -0.33, -0.22, -0.11, 0.00,
      0.11, 0.22, 0.33, 0.45, 0.57, 0.71, 0.86, 1.03, 1.24, 1.52, 1.95
    ];
    // Orden determinista mezclado para dibujar residuos vs X sin correlación artificial
    var perm = [14, 3, 19, 7, 11, 0, 21, 9, 5, 16, 2, 18, 12, 6, 22, 4, 15, 1, 10, 20, 8, 13, 17];

    function buildSeries(m) {
      var n = zBase.length;
      var pts = [];
      for (var i = 0; i < n; i++) {
        var x = 1 + (i / (n - 1)) * 9;
        var z = zBase[perm[i]];
        var rt = z * 0.85;
        if (m === 'log') {
          // Asimetría positiva pronunciada (cola inferior curvada en papel normal)
          rt = (Math.exp(0.55 * z) - 1.16) * 1.95;
        } else if (m === 'two-pop') {
          // Dos poblaciones desplazadas
          var grp = i % 2 === 0 ? 1 : -1;
          rt = grp * 1.45 + z * 0.38;
        } else if (m === 'nonlinear') {
          // Curvatura en U (falta de término cuadrático)
          var xc = (x - 5.5) / 4.5;
          rt = 1.95 * (xc * xc - 0.38) + z * 0.32;
        } else if (m === 'outlier') {
          rt = z * 0.62;
          if (i === 18) rt = 3.25;
        } else if (m === 'hetero') {
          rt = z * (0.28 + 0.16 * x);
        }
        pts.push({ x: x, rt: rt, pop: (m === 'two-pop' ? (i % 2) : 0), isOut: (m === 'outlier' && i === 18) });
      }
      return pts;
    }

    function setMode(m) {
      mode = m;
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', btns[i].getAttribute('data-rc-mode') === m);
      }
      draw();
    }

    function draw() {
      var c = getColors();
      var pts = buildSeries(mode);

      // Izquierda: Residuos estudentizados rt_i vs X
      var s1 = setupCanvas(cRes, 440, 275);
      var sc1 = drawGridAxes(s1.ctx, { t: 22, r: 16, b: 38, l: 44 }, s1.w, s1.h, 0.5, 10.5, -3.6, 3.6, c, 'Valores estimados (Ŷ) / X', 'Residuo estudentizado (rtᵢ)');
      var ctx1 = s1.ctx;

      // Bandas ±2
      ctx1.save();
      ctx1.strokeStyle = c.amber;
      ctx1.setLineDash([5, 4]);
      ctx1.lineWidth = 1.4;
      ctx1.beginPath();
      ctx1.moveTo(sc1.tx(0.5), sc1.ty(2));
      ctx1.lineTo(sc1.tx(10.5), sc1.ty(2));
      ctx1.moveTo(sc1.tx(0.5), sc1.ty(-2));
      ctx1.lineTo(sc1.tx(10.5), sc1.ty(-2));
      ctx1.stroke();
      ctx1.fillStyle = c.amber;
      ctx1.font = '10px JetBrains Mono, monospace';
      ctx1.textAlign = 'right';
      ctx1.fillText('+2', sc1.tx(10.35), sc1.ty(2) - 4);
      ctx1.fillText('−2', sc1.tx(10.35), sc1.ty(-2) + 12);
      ctx1.restore();

      if (mode === 'nonlinear') {
        ctx1.save();
        ctx1.strokeStyle = c.crimson;
        ctx1.lineWidth = 2;
        ctx1.globalAlpha = 0.65;
        ctx1.beginPath();
        for (var k = 0; k <= 60; k++) {
          var xv = 1 + (k / 60) * 9;
          var xc = (xv - 5.5) / 4.5;
          var yv = 1.95 * (xc * xc - 0.38);
          if (k === 0) ctx1.moveTo(sc1.tx(xv), sc1.ty(yv));
          else ctx1.lineTo(sc1.tx(xv), sc1.ty(yv));
        }
        ctx1.stroke();
        ctx1.restore();
      }

      for (var i = 0; i < pts.length; i++) {
        var pt = pts[i];
        var col = c.primary;
        if (mode === 'two-pop') col = pt.pop === 0 ? c.emerald : c.amber;
        if (pt.isOut) col = c.crimson;
        ctx1.fillStyle = col;
        ctx1.beginPath();
        ctx1.arc(sc1.tx(pt.x), sc1.ty(Math.max(-3.5, Math.min(3.5, pt.rt))), pt.isOut ? 7 : 4.5, 0, Math.PI * 2);
        ctx1.fill();
        if (pt.isOut) {
          ctx1.strokeStyle = c.crimson;
          ctx1.lineWidth = 1.6;
          ctx1.beginPath();
          ctx1.arc(sc1.tx(pt.x), sc1.ty(Math.min(3.5, pt.rt)), 12, 0, Math.PI * 2);
          ctx1.stroke();
        }
      }

      // Derecha: Papel Probabilístico Normal (Q-Q)
      var sortedRt = pts.map(function (p) { return p.rt; }).sort(function (a, b) { return a - b; });
      var s2 = setupCanvas(cQq, 440, 275);
      var sc2 = drawGridAxes(s2.ctx, { t: 22, r: 16, b: 38, l: 44 }, s2.w, s2.h, -3.2, 3.5, -2.5, 2.5, c, 'Residuo ordenado (rt)', 'Cuantil normal teórico');
      var ctx2 = s2.ctx;

      // Recta ideal de normalidad
      var q1 = sortedRt[5], q3 = sortedRt[17];
      var z1 = zBase[5], z3 = zBase[17];
      var slope = (q3 - q1) !== 0 ? (z3 - z1) / (q3 - q1) : 1;
      var inter = z1 - slope * q1;
      ctx2.save();
      ctx2.strokeStyle = c.crimson;
      ctx2.lineWidth = 2.2;
      ctx2.globalAlpha = 0.7;
      ctx2.beginPath();
      ctx2.moveTo(sc2.tx(-3.0), sc2.ty(inter + slope * (-3.0)));
      ctx2.lineTo(sc2.tx(3.2), sc2.ty(inter + slope * 3.2));
      ctx2.stroke();
      ctx2.restore();

      for (var j = 0; j < sortedRt.length; j++) {
        var rtv = sortedRt[j];
        var zv = zBase[j];
        ctx2.fillStyle = (mode === 'outlier' && j === sortedRt.length - 1) ? c.crimson : c.primary;
        ctx2.beginPath();
        ctx2.arc(sc2.tx(Math.max(-3.1, Math.min(3.4, rtv))), sc2.ty(zv), 4.2, 0, Math.PI * 2);
        ctx2.fill();
      }

      if (mode === 'two-pop') {
        // Marcar salto/escalón entre poblaciones
        ctx2.save();
        ctx2.strokeStyle = c.amber;
        ctx2.lineWidth = 2.5;
        ctx2.beginPath();
        ctx2.moveTo(sc2.tx(-0.35), sc2.ty(-0.4));
        ctx2.lineTo(sc2.tx(-0.35), sc2.ty(0.4));
        ctx2.moveTo(sc2.tx(0.35), sc2.ty(-0.4));
        ctx2.lineTo(sc2.tx(0.35), sc2.ty(0.4));
        ctx2.stroke();
        ctx2.restore();
      }

      var notes = {
        ok: '<strong>Modelo sin problemas:</strong> Los residuos estudentizados forman una banda horizontal aleatoria contenida entre <code>−2</code> y <code>+2</code>, y en el papel probabilístico normal aparecen alineados sobre la diagonal.',
        log: '<strong>Cola curvada en papel normal → Tomar logaritmos:</strong> La asimetría hace que los residuos se curven respecto a la recta de normalidad. Una transformación logarítmica (<code>ln Y</code>) suele enderezarlos.',
        'two-pop': '<strong>Dos bandas paralelas / salto central → Separar poblaciones:</strong> Hay dos subpoblaciones mezcladas (ej. antes/después de una crisis o dos grupos). Se soluciona introduciendo <strong>variables ficticias</strong> (Apartado 2.2).',
        nonlinear: '<strong>Falta de linealidad (arco en U):</strong> Los residuos dependen sistemáticamente de <code>X</code> dibujando una parábola (como ocurre en Supermercados Consum). Solución: incluir términos cuadráticos <code>X²</code>.',
        outlier: '<strong>Observación anómala (|rtᵢ| &gt; 2):</strong> Un punto escapa claramente de la banda (<code>rt ≈ +3,25</code>). Conviene verificar si es un error de registro o aislarlo con una variable ficticia de impulso.',
        hetero: '<strong>Heterocedasticidad (efecto embudo):</strong> La varianza de los residuos crece con <code>X</code>. La solución formal y sus contrastes (Goldfeld-Quandt, Breusch-Pagan, White y MCP) se tratan en el <strong>Apartado 2.4</strong>.'
      };
      noteEl.innerHTML = notes[mode];
    }

    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        setMode(this.getAttribute('data-rc-mode'));
      });
    }
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    setMode('ok');
  }

  /* ---------- 11. Laboratorio VIF de Multicolinealidad (tema-2-3.html) ---------- */
  function initVifLab() {
    var root = document.getElementById('vif-lab');
    if (!root) return;

    var canvas = document.getElementById('vif-canvas');
    var slider = document.getElementById('vif-rho');
    var valPill = document.getElementById('vif-rho-val');
    var presetBtns = root.querySelectorAll('[data-vif-rho]');

    function draw() {
      var rho = parseFloat(slider.value);
      valPill.textContent = rho.toFixed(2);
      var r2 = rho * rho;
      var vif = 1 / Math.max(0.0001, 1 - r2);
      var seMult = Math.sqrt(vif);

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 290);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 22, r: 24, b: 40, l: 52 };
      var yMax = Math.max(26, Math.min(60, Math.ceil(vif * 1.15)));
      var sc = drawGridAxes(ctx, pad, w, h, 0, 1.0, 0, yMax, c, 'Correlación múltiple ρ_{i−resto}', 'Factor de inflación VIF = 1 / (1 − ρ²)');

      // Líneas umbral (1.96, 5.26, 10)
      var thresholds = [
        { v: 1.96, col: c.emerald, label: 'R_lim = 1,96 (ρ = 0,70)' },
        { v: 5.26, col: c.amber, label: 'R_lim = 5,26 (ρ = 0,90)' },
        { v: 10.0, col: c.crimson, label: 'R_lim = 10,00 (R² = 0,90)' }
      ];
      thresholds.forEach(function (th) {
        if (th.v > yMax) return;
        ctx.save();
        ctx.strokeStyle = th.col;
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sc.tx(0), sc.ty(th.v));
        ctx.lineTo(sc.tx(1), sc.ty(th.v));
        ctx.stroke();
        ctx.fillStyle = th.col;
        ctx.font = '600 10.5px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(th.label, sc.tx(0.02), sc.ty(th.v) - 4);
        ctx.restore();
      });

      // Curva VIF(rho)
      ctx.strokeStyle = c.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (var i = 0; i <= 160; i++) {
        var r = (i / 160) * 0.99;
        var yv = 1 / (1 - r * r);
        var px = sc.tx(r);
        var py = Math.max(pad.t, sc.ty(Math.min(yMax, yv)));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Punto actual
      var ptY = Math.min(yMax, vif);
      var ptCol = vif > 10 ? c.crimson : (vif > 5.26 ? c.amber : (vif > 1.96 ? c.primary : c.emerald));
      ctx.fillStyle = ptCol;
      ctx.beginPath();
      ctx.arc(sc.tx(rho), sc.ty(ptY), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.surface;
      ctx.lineWidth = 2;
      ctx.stroke();

      document.getElementById('vif-kpi-r2').textContent = (r2 * 100).toFixed(1) + '%';
      document.getElementById('vif-kpi-val').textContent = vif.toFixed(2);
      document.getElementById('vif-kpi-se').textContent = '×' + seMult.toFixed(2);

      var diag;
      if (vif <= 1.96) diag = 'Sin multicolinealidad relevante (≤ 1,96)';
      else if (vif <= 5.26) diag = 'Moderada (supera umbral estricto 1,96)';
      else if (vif <= 10.0) diag = 'Alta (ρ > 0,90; alerta clara)';
      else diag = 'Severa (supera límite clásico 10,00)';
      document.getElementById('vif-kpi-diag').textContent = diag;
    }

    slider.addEventListener('input', draw);
    for (var i = 0; i < presetBtns.length; i++) {
      presetBtns[i].addEventListener('click', function () {
        slider.value = this.getAttribute('data-vif-rho');
        draw();
      });
    }
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 12. Simulador de Curvas Logit y Odds Ratio (tema-3.html) ---------- */
  function initLogitCurveLab() {
    var root = document.getElementById('logit-curve-lab');
    if (!root) return;

    var canvas = document.getElementById('lg-canvas');
    var b0El = document.getElementById('lg-b0');
    var b1El = document.getElementById('lg-b1');
    var b2El = document.getElementById('lg-b2');
    var b3El = document.getElementById('lg-b3');
    var ageEl = document.getElementById('lg-age');
    var resetBtn = document.getElementById('lg-reset');
    var noteEl = document.getElementById('lg-note');

    function sigmoid(z) {
      if (z > 40) return 1;
      if (z < -40) return 0;
      var ez = Math.exp(z);
      return ez / (1 + ez);
    }

    function setDefaults() {
      b0El.value = 2.20;
      b1El.value = -0.077;
      b2El.value = 0.45;
      b3El.value = 0.076;
      ageEl.value = 37;
    }

    function draw() {
      var b0 = parseFloat(b0El.value);
      var b1 = parseFloat(b1El.value);
      var b2 = parseFloat(b2El.value);
      var b3 = parseFloat(b3El.value);
      var age = parseFloat(ageEl.value);

      document.getElementById('lg-b0-val').textContent = b0.toFixed(2);
      document.getElementById('lg-b1-val').textContent = b1.toFixed(3);
      document.getElementById('lg-b2-val').textContent = b2.toFixed(2);
      document.getElementById('lg-b3-val').textContent = b3.toFixed(3);
      document.getElementById('lg-age-val').textContent = age.toFixed(0) + ' años';

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 340);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 24, r: 22, b: 42, l: 50 };
      var sc = drawGridAxes(ctx, pad, w, h, 16, 100, 0, 1.0, c, 'Edad del sustentador principal (años)', 'Probabilidad p = P(Internet = 1)');

      // Línea vertical de edad consultada
      ctx.save();
      ctx.strokeStyle = c.amber;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sc.tx(age), pad.t);
      ctx.lineTo(sc.tx(age), pad.t + sc.ph);
      ctx.stroke();
      ctx.restore();

      function plotGroup(men16, color, label, labelAge, dy) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (var i = 0; i <= 120; i++) {
          var a = 16 + (i / 120) * 84;
          var e40 = a - 40;
          var z = b0 + b1 * e40 + b2 * men16 + b3 * e40 * men16;
          var p = sigmoid(z);
          if (i === 0) ctx.moveTo(sc.tx(a), sc.ty(p));
          else ctx.lineTo(sc.tx(a), sc.ty(p));
        }
        ctx.stroke();
        var lE40 = labelAge - 40;
        var lP = sigmoid(b0 + b1 * lE40 + b2 * men16 + b3 * lE40 * men16);
        ctx.fillStyle = color;
        ctx.font = '700 11.5px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, sc.tx(labelAge), Math.max(pad.t + 14, Math.min(pad.t + sc.ph - 8, sc.ty(lP) + dy)));
      }

      plotGroup(0, c.emerald, 'MEN16 = 0 (Sin menores)', 58, 18);
      plotGroup(1, c.primary, 'MEN16 = 1 (Con menores)', 58, -10);

      var e40Sel = age - 40;
      var p0 = sigmoid(b0 + b1 * e40Sel);
      var p1 = sigmoid((b0 + b2) + (b1 + b3) * e40Sel);

      ctx.fillStyle = c.emerald;
      ctx.beginPath(); ctx.arc(sc.tx(age), sc.ty(p0), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.primary;
      ctx.beginPath(); ctx.arc(sc.tx(age), sc.ty(p1), 6, 0, Math.PI * 2); ctx.fill();

      document.getElementById('lg-kpi-p0').textContent = (p0 * 100).toFixed(2) + '%';
      document.getElementById('lg-kpi-p1').textContent = (p1 * 100).toFixed(2) + '%';
      document.getElementById('lg-kpi-or1').textContent = Math.exp(b1).toFixed(3);
      document.getElementById('lg-kpi-or2').textContent = Math.exp(b2).toFixed(3);

      var netSlope = b1 + b3;
      noteEl.innerHTML =
        '<strong>A los ' + age.toFixed(0) + ' años:</strong> sin menores la probabilidad es <strong>' + (p0 * 100).toFixed(2) + '%</strong> y con menores es <strong>' + (p1 * 100).toFixed(2) + '%</strong>. ' +
        'Sin menores cada año multiplica los <em>odds</em> por <code>e^β₁ = ' + Math.exp(b1).toFixed(3) + '</code>; con menores la pendiente neta es <code>β₁+β₃ = ' + netSlope.toFixed(3) + '</code> (prácticamente plana si ≈ 0).';
    }

    setDefaults();
    [b0El, b1El, b2El, b3El, ageEl].forEach(function (el) { el.addEventListener('input', draw); });
    if (resetBtn) {
      resetBtn.addEventListener('click', function () { setDefaults(); draw(); });
    }
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 13. Laboratorio de Máxima Verosimilitud — Chincheta (tema-3.html) ---------- */
  function initLikelihoodLab() {
    var root = document.getElementById('likelihood-lab');
    if (!root) return;

    var canvas = document.getElementById('mv-canvas');
    var kEl = document.getElementById('mv-k');
    var fEl = document.getElementById('mv-f');
    var pEl = document.getElementById('mv-p');
    var logChk = document.getElementById('mv-log');

    function draw() {
      var k = parseInt(kEl.value, 10);
      var f = parseInt(fEl.value, 10);
      var pCand = parseFloat(pEl.value);
      var useLog = logChk.checked;
      var n = k + f;
      var pMle = k / n;

      document.getElementById('mv-k-val').textContent = k;
      document.getElementById('mv-f-val').textContent = f;
      document.getElementById('mv-p-val').textContent = pCand.toFixed(2);

      function valOf(p) {
        if (useLog) return k * Math.log(p) + f * Math.log(1 - p);
        return Math.pow(p, k) * Math.pow(1 - p, f);
      }

      var maxVal = valOf(pMle);
      var minPlot = useLog ? maxVal - Math.max(4, n * 1.1) : 0;
      var maxPlot = useLog ? maxVal + 0.45 : Math.max(0.001, maxVal * 1.18);

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 295);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 24, r: 24, b: 40, l: 58 };
      var sc = drawGridAxes(ctx, pad, w, h, 0, 1, minPlot, maxPlot, c, 'Probabilidad p (chincheta boca arriba)', useLog ? 'ln V(p)' : 'Verosimilitud V(p)');

      // Curva
      ctx.strokeStyle = c.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      var started = false;
      for (var i = 1; i < 199; i++) {
        var pv = i / 200;
        var yv = valOf(pv);
        if (yv < minPlot) continue;
        var px = sc.tx(pv), py = sc.ty(yv);
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Óptimo analítico p_MV = k/n
      ctx.save();
      ctx.strokeStyle = c.emerald;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sc.tx(pMle), pad.t);
      ctx.lineTo(sc.tx(pMle), pad.t + sc.ph);
      ctx.stroke();
      ctx.fillStyle = c.emerald;
      ctx.beginPath(); ctx.arc(sc.tx(pMle), sc.ty(maxVal), 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = '700 11.5px Inter, sans-serif';
      ctx.textAlign = pMle > 0.65 ? 'right' : 'left';
      ctx.fillText('Máximo p̂ = ' + k + '/' + n + ' = ' + pMle.toFixed(3), sc.tx(pMle) + (pMle > 0.65 ? -8 : 8), pad.t + 16);
      ctx.restore();

      // Candidato del usuario
      var yCand = Math.max(minPlot, valOf(pCand));
      ctx.fillStyle = c.amber;
      ctx.beginPath(); ctx.arc(sc.tx(pCand), sc.ty(yCand), 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c.surface; ctx.lineWidth = 1.8; ctx.stroke();

      document.getElementById('mv-kpi-mle').textContent = k + '/' + n + ' (' + pMle.toFixed(3) + ')';
      document.getElementById('mv-kpi-v').textContent = Math.pow(pCand, k) * Math.pow(1 - pCand, f) < 0.0001
        ? (Math.pow(pCand, k) * Math.pow(1 - pCand, f)).toExponential(2)
        : (Math.pow(pCand, k) * Math.pow(1 - pCand, f)).toFixed(4);
      document.getElementById('mv-kpi-lnv').textContent = (k * Math.log(pCand) + f * Math.log(1 - pCand)).toFixed(3);
    }

    [kEl, fEl, pEl].forEach(function (el) { el.addEventListener('input', draw); });
    logChk.addEventListener('change', draw);
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- 14. Punto de Corte y Matriz de Confusión (tema-3.html) ---------- */
  function initCutoffConfusionLab() {
    var root = document.getElementById('cutoff-confusion-lab');
    if (!root) return;

    var canvas = document.getElementById('cf-canvas');
    var slider = document.getElementById('cf-cutoff');
    var valPill = document.getElementById('cf-cutoff-val');

    // Tabla exacta Statgraphics diapositiva 56 (Prediction Performance - Percent Correct)
    var table = [
      [0.00, 100.00, 0.00, 70.39],
      [0.05, 99.94, 1.72, 70.85],
      [0.10, 99.60, 11.50, 73.51],
      [0.15, 99.02, 22.36, 76.32],
      [0.20, 98.45, 31.59, 78.65],
      [0.25, 97.55, 38.48, 80.06],
      [0.30, 96.53, 45.04, 81.28],
      [0.35, 95.48, 50.41, 82.13],
      [0.40, 93.94, 55.33, 82.51],
      [0.45, 92.67, 59.77, 82.93],
      [0.50, 90.96, 64.81, 83.22],
      [0.55, 89.21, 68.44, 83.06],
      [0.60, 86.34, 73.25, 82.47],
      [0.65, 83.93, 76.62, 81.77],
      [0.70, 80.67, 80.37, 80.58],
      [0.75, 75.40, 84.70, 78.15],
      [0.80, 67.72, 89.31, 74.11],
      [0.85, 61.83, 92.07, 70.79],
      [0.90, 55.07, 94.80, 66.83],
      [0.95, 39.53, 97.64, 56.73],
      [1.00, 0.00, 100.00, 29.61]
    ];
    var P = 11003, NEG = 4477;

    function draw() {
      var idx = Math.max(0, Math.min(20, Math.round(parseFloat(slider.value) * 20)));
      var row = table[idx];
      var cut = row[0];
      valPill.textContent = cut.toFixed(2);

      // En cutoff = 0.50 mostramos exactamente los enteros de la diapositiva 55
      var vp, fn, fp, vn;
      if (idx === 10) {
        vp = 9936; fn = 1067; fp = 1836; vn = 2641;
      } else {
        vp = Math.round(P * row[1] / 100);
        fn = P - vp;
        vn = Math.round(NEG * row[2] / 100);
        fp = NEG - vn;
      }

      var c = getColors();
      var setup = setupCanvas(canvas, 760, 280);
      var ctx = setup.ctx, w = setup.w, h = setup.h;
      var pad = { t: 22, r: 22, b: 40, l: 50 };
      var sc = drawGridAxes(ctx, pad, w, h, 0, 1, 0, 100, c, 'Punto de corte (cutoff)', 'Porcentaje correcto (%)');

      function plotCol(colIdx, color, label, lx, ly) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (var i = 0; i < table.length; i++) {
          var px = sc.tx(table[i][0]);
          var py = sc.ty(table[i][colIdx]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = '700 11px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, sc.tx(lx), sc.ty(ly));
      }

      plotCol(3, c.primary, '● Total (Precisión)', 0.04, 62);
      plotCol(1, c.emerald, '● TRUE (Sensibilidad)', 0.04, 92);
      plotCol(2, c.amber, '● FALSE (Especificidad)', 0.72, 95);

      // Marcador vertical de cutoff
      ctx.save();
      ctx.strokeStyle = c.crimson;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sc.tx(cut), pad.t);
      ctx.lineTo(sc.tx(cut), pad.t + sc.ph);
      ctx.stroke();
      ctx.restore();

      document.getElementById('cf-vp').textContent = vp;
      document.getElementById('cf-fn').textContent = fn;
      document.getElementById('cf-fp').textContent = fp;
      document.getElementById('cf-vn').textContent = vn;

      var prec = row[3];
      var err = 100 - prec;
      var sens = row[1];
      var spec = row[2];
      var f1 = (2 * vp + fp + fn) > 0 ? (2 * vp) / (2 * vp + fp + fn) * 100 : 0;

      document.getElementById('cf-kpi-prec').textContent = prec.toFixed(2) + '%';
      document.getElementById('cf-kpi-err').textContent = err.toFixed(2) + '%';
      document.getElementById('cf-kpi-sens').textContent = sens.toFixed(2) + '%';
      document.getElementById('cf-kpi-spec').textContent = spec.toFixed(2) + '%';
      document.getElementById('cf-kpi-f1').textContent = f1.toFixed(2) + '%';
    }

    slider.addEventListener('input', draw);
    document.addEventListener('themechange', draw);
    window.addEventListener('resize', draw);
    draw();
  }

  /* ---------- Inicialización automática según página ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    initHomeConceptMap();
    initMcoLab();
    initFunctionalForms();
    initDummyLinesLab();
    initImpulseAndMatrixLab();
    initHeteroLab();
    initAutocorrDwLab();
    initBiasVarianceLab();
    initCrossValLab();
    initResidualCatalogLab();
    initVifLab();
    initLogitCurveLab();
    initLikelihoodLab();
    initCutoffConfusionLab();
  });
})();
