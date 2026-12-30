/* experiments/lab-core.js
   Chasis de controles del laboratorio: teclado + cámara + pausa/reset,
   compartido por los experimentos. La física y el dibujo viven en cada página.

   Uso típico (al final del <script> de cada experimento):

     const input = Lab.input({
       pause: () => (running = !running),   // alterna y devuelve si está en marcha
       reset: reset,                        // reinicia la simulación
     });
     const cam = Lab.orbitCamera(input);    // o Lab.panCamera(input) en 2D

   Teclas que gestiona: espacio = pausa/seguir, R = reinicia,
   flechas = ejes X/Y, + / - = zoom. Mientras el foco esté en un control
   del panel (slider, botón), el teclado no roba sus flechas.               */
(function (global) {
  'use strict';

  const EMBED = location.search.indexOf('embed') >= 0;
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function makeInput(opts) {
    opts = opts || {};
    const held = new Set();
    const pauseBtn = document.getElementById('pause');
    const resetBtn = document.getElementById('reset');
    const hint = document.querySelector('.hint');
    const pauseLabel = opts.pauseLabel || 'Pausa';
    const resumeLabel = opts.resumeLabel || 'Seguir';

    function hideHint() { if (hint) hint.classList.add('gone'); }
    function doPause() {
      const playing = opts.pause ? opts.pause() : undefined;
      if (pauseBtn && playing !== undefined) pauseBtn.textContent = playing ? pauseLabel : resumeLabel;
    }
    function doReset() { if (opts.reset) opts.reset(); }

    if (pauseBtn) pauseBtn.addEventListener('click', doPause);
    if (resetBtn) resetBtn.addEventListener('click', doReset);

    addEventListener('keydown', function (e) {
      // no robes las flechas/espacio a un control del panel que tenga el foco
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.isContentEditable)) return;
      switch (e.key) {
        case ' ': e.preventDefault(); doPause(); break;
        case 'r': case 'R': e.preventDefault(); doReset(); break;
        case 'ArrowLeft':  held.add('left');  e.preventDefault(); hideHint(); break;
        case 'ArrowRight': held.add('right'); e.preventDefault(); hideHint(); break;
        case 'ArrowUp':    held.add('up');    e.preventDefault(); hideHint(); break;
        case 'ArrowDown':  held.add('down');  e.preventDefault(); hideHint(); break;
        case '+': case '=': held.add('zin');  e.preventDefault(); hideHint(); break;
        case '-': case '_': held.add('zout'); e.preventDefault(); hideHint(); break;
      }
    });
    addEventListener('keyup', function (e) {
      switch (e.key) {
        case 'ArrowLeft':  held.delete('left');  break;
        case 'ArrowRight': held.delete('right'); break;
        case 'ArrowUp':    held.delete('up');    break;
        case 'ArrowDown':  held.delete('down');  break;
        case '+': case '=': held.delete('zin');  break;
        case '-': case '_': held.delete('zout'); break;
      }
    });
    addEventListener('blur', function () { held.clear(); });   // suelta todo al perder foco

    if (EMBED) hideHint(); else if (hint) setTimeout(hideHint, opts.hintDelay || 6500);

    return {
      held: function (n) { return held.has(n); },
      axisX: function () { return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0); },
      axisY: function () { return (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0); },
      zoomAxis: function () { return (held.has('zin') ? 1 : 0) - (held.has('zout') ? 1 : 0); },
      pause: doPause,
      reset: doReset,
      hideHint: hideHint,
      embed: EMBED
    };
  }

  // Cámara de órbita (yaw/pitch/zoom) para escenas WEBGL. La página aplica:
  //   scale(cam.zoom); rotateY(base + cam.yaw); rotateX(base + cam.pitch)
  function orbitCamera(input, cfg) {
    cfg = cfg || {};
    const yawRate = cfg.yawRate || 1.2, pitchRate = cfg.pitchRate || 1.0, zoomRate = cfg.zoomRate || 0.9;
    const zMin = cfg.zoomMin || 0.3, zMax = cfg.zoomMax || 4;
    const cam = {
      yaw: 0, pitch: 0, zoom: 1,
      update: function (dtSec) {
        const d = dtSec || 0.016;
        cam.yaw += input.axisX() * yawRate * d;
        cam.pitch += input.axisY() * pitchRate * d;
        const z = input.zoomAxis();
        if (z > 0) cam.zoom = Math.min(zMax, cam.zoom * (1 + zoomRate * d));
        else if (z < 0) cam.zoom = Math.max(zMin, cam.zoom * (1 - zoomRate * d));
        return cam;
      },
      // rueda/pinch = zoom sobre cam.zoom (la escena hace scale(cam.zoom));
      // desactiva el zoom de rueda de orbitControl para no duplicarlo.
      attachWheel: function (el, strength) {
        const s = strength || 0.0015;
        el.addEventListener('wheel', function (e) {
          cam.zoom = clamp(cam.zoom * (1 - e.deltaY * s), zMin, zMax);
          e.preventDefault();
        }, { passive: false });
        return cam;
      }
    };
    return cam;
  }

  // Cámara de desplazamiento + zoom para escenas 2D. La página usa:
  //   sx(v) = cx + cam.panX + v * sc * cam.zoom
  //   sy(v) = cy + cam.panY - v * sc * cam.zoom
  // Llama cam.update(dt) por frame; cam.attachMouse(el) añade arrastrar/rueda.
  function panCamera(input, cfg) {
    cfg = cfg || {};
    const panRate = cfg.panRate || 320, zoomRate = cfg.zoomRate || 0.9;
    const zMin = cfg.zoomMin || 0.3, zMax = cfg.zoomMax || 6;
    const cam = {
      panX: 0, panY: 0, zoom: 1,
      reset: function () { cam.panX = 0; cam.panY = 0; cam.zoom = 1; },
      update: function (dtSec) {
        const d = dtSec || 0.016, p = panRate * d;
        cam.panX += input.axisX() * p;
        cam.panY += input.axisY() * p;
        const z = input.zoomAxis();
        if (z > 0) cam.zoom = Math.min(zMax, cam.zoom * (1 + zoomRate * d));
        else if (z < 0) cam.zoom = Math.max(zMin, cam.zoom * (1 - zoomRate * d));
        return cam;
      },
      attachMouse: function (el) {
        let drag = false, lx = 0, ly = 0;
        el.addEventListener('pointerdown', function (e) {
          drag = true; lx = e.clientX; ly = e.clientY;
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
          input.hideHint();
        });
        el.addEventListener('pointermove', function (e) {
          if (!drag) return;
          cam.panX += e.clientX - lx; cam.panY += e.clientY - ly;
          lx = e.clientX; ly = e.clientY;
        });
        function end(e) { drag = false; try { el.releasePointerCapture(e.pointerId); } catch (_) {} }
        el.addEventListener('pointerup', end);
        el.addEventListener('pointercancel', end);
        el.addEventListener('wheel', function (e) {
          cam.zoom = clamp(cam.zoom * (1 - e.deltaY * 0.001), zMin, zMax);
          e.preventDefault();
        }, { passive: false });
        return cam;
      }
    };
    return cam;
  }

  global.Lab = { input: makeInput, orbitCamera: orbitCamera, panCamera: panCamera, clamp: clamp };
})(window);
