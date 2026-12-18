/* The main site's snowfall (hero-prototype/src/snow.ts), as a plain script for this page.
   Three depths: fine distant flakes, mid flakes, and big out-of-focus flakes in front of the camera.
   Each flake is a small irregular clump of soft specks, stretched a little along its fall, pushed by a breeze with gusts. */
(function () {
  'use strict';
  window.startSnow = function (canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0, intensity = 1, size = 1, raf = 0, last = performance.now(), time = 0, still = false, tint = 0.55;
    var COUNT = 420;
    var flakes = [];
    for (var i = 0; i < COUNT; i++) {
      var z = i < 240 ? Math.random() * 0.35 : i < 380 ? 0.35 + Math.random() * 0.4 : 0.8 + Math.random() * 0.2;
      flakes.push({
        x: Math.random(), y: Math.random(), z: z,
        r: 0.7 + z * z * 3.6 + Math.random() * (0.35 + z * 0.9),
        fall: 0.025 + z * 0.12 + Math.random() * 0.02,
        ph: Math.random() * Math.PI * 2, sway: 0.3 + Math.random() * 0.8,
        rot: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 1.6,
        k: Math.floor(Math.random() * 6)
      });
    }
    function makeFlakes(rgb) {
      var out = [];
      for (var s = 0; s < 6; s++) {
        var c = document.createElement('canvas'); c.width = c.height = 48;
        var b = c.getContext('2d'), n = 3 + Math.floor(Math.random() * 4);
        for (var j = 0; j < n; j++) {
          var ang = Math.random() * Math.PI * 2, d = Math.random() * 9;
          var cx = 24 + Math.cos(ang) * d * 1.25, cy = 24 + Math.sin(ang) * d * 0.8, r = 5 + Math.random() * 8;
          var g = b.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, 'rgba(' + rgb + ',1)'); g.addColorStop(0.5, 'rgba(' + rgb + ',0.6)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
          b.fillStyle = g; b.fillRect(0, 0, 48, 48);
        }
        out.push(c);
      }
      return out;
    }
    var flakesWhite = makeFlakes('255,255,255');
    var flakesBlue = makeFlakes('174,190,216'); // light greyish blue, so the snow reads on white

    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      size = Math.min(1, Math.sqrt(w / 1200));
    }
    resize();
    window.addEventListener('resize', resize);

    function wind(t) {
      var gust = Math.pow(Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1.3)), 2);
      return 0.035 + gust * 0.22 + Math.sin(t * 1.7) * 0.01;
    }
    function tick(now) {
      var dt = still ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now; time += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (intensity > 0.01) {
        var wd = wind(time);
        for (var i = 0; i < COUNT; i++) {
          var f = flakes[i];
          f.ph += dt * f.sway * (1 + f.z);
          f.y += f.fall * dt;
          f.x += (wd * (0.4 + f.z) + (Math.sin(f.ph) + Math.sin(f.ph * 2.3 + 1) * 0.5) * 0.014 * (0.5 + f.z)) * dt;
          if (f.y > 1.05) { f.y = -0.05; f.x = Math.random() * 1.2 - 0.2; }
          if (f.x > 1.08) { f.x = -0.08; f.y = Math.random(); }
          var px = f.x * w, py = f.y * h;
          f.rot += f.spin * dt;
          var a = (f.z > 0.8 ? 0.7 : 0.75 + f.z * 0.25) * Math.min(1, intensity * 1.4);
          var vx = wd * (0.4 + f.z);
          var dir = Math.atan2(f.fall, vx);
          var stretch = 1 + Math.min(1.4, (Math.hypot(vx, f.fall) * 2.2 + wd * 2.5) * (0.4 + f.z));
          var sc = (f.r * size * 4.4) / 48;
          var cos = Math.cos(dir), sin = Math.sin(dir), wob = Math.sin(f.rot) * 0.5;
          var c2 = Math.cos(dir + wob), s2 = Math.sin(dir + wob);
          ctx.setTransform(dpr * sc * stretch * c2, dpr * sc * stretch * s2, -dpr * sc * sin, dpr * sc * cos, dpr * px, dpr * py);
          if (tint > 0.02) { ctx.globalAlpha = a * tint; ctx.drawImage(flakesBlue[f.k], -24, -24); }
          if (tint < 0.98) { ctx.globalAlpha = a * (1 - tint); ctx.drawImage(flakesWhite[f.k], -24, -24); }
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return {
      setIntensity: function (v) { intensity = v; },
      setTint: function (v) { tint = v; },
      setStill: function (v) { still = v; },
      stop: function () { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
    };
  };
})();
