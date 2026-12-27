import JSZip from 'jszip';

export interface IpaExportOptions {
  appName: string;
  bundleId: string;
  version: string;
}

function buildStandaloneGameHtml(appName: string): string {
  const safeName = appName.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="ckb" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="${safeName}" />
  <meta name="theme-color" content="#BAE0F8" />
  <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
  <link rel="manifest" href="./manifest.json" />
  <title>${safeName}</title>
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif;
      background: #E6F2FA; color: #0F172A; touch-action: none;
    }
    #app { position: relative; width: 100%; height: 100%; }
    canvas { display: block; width: 100%; height: 100%; }
    .hud {
      position: absolute; top: 0; left: 0; right: 0;
      padding: calc(env(safe-area-inset-top, 12px) + 8px) 16px 8px;
      display: flex; align-items: center; justify-content: space-between;
      pointer-events: none; font-variant-numeric: tabular-nums;
    }
    .hud-group { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 15px; }
    .hud button {
      pointer-events: auto; min-width: 44px; min-height: 44px; border: 0;
      border-radius: 12px; background: rgba(255,255,255,0.82); color: #0F172A;
      font-weight: 700; font-size: 14px; backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px); cursor: pointer;
    }
    .overlay {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      padding: 20px; background: rgba(15,23,42,0.18); backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
    }
    .card {
      width: 100%; max-width: 340px; background: rgba(255,255,255,0.95);
      border-radius: 24px; padding: 24px; text-align: center;
      box-shadow: 0 20px 40px rgba(15,23,42,0.14);
    }
    h1 { margin: 0 0 6px; font-size: 26px; font-weight: 800; }
    p { margin: 0 0 18px; font-size: 14px; color: #475569; line-height: 1.5; }
    .modes { display: flex; gap: 8px; margin-bottom: 16px; }
    .modes button {
      flex: 1; padding: 10px 8px; border: 1px solid #CBD5E1; background: #F8FAFC;
      border-radius: 12px; font-size: 13px; font-weight: 700; color: #334155; cursor: pointer;
    }
    .modes button.active { background: #0F172A; color: #FFFFFF; border-color: #0F172A; }
    .primary {
      width: 100%; padding: 14px; border: 0; border-radius: 14px;
      background: #0F172A; color: #FFFFFF; font-size: 16px; font-weight: 700; cursor: pointer;
    }
    .controls {
      position: absolute; left: 0; right: 0;
      bottom: calc(env(safe-area-inset-bottom, 12px) + 12px);
      padding: 0 18px; display: flex; justify-content: space-between; pointer-events: none;
    }
    .ctrl-btn {
      pointer-events: auto; width: 72px; height: 64px; border-radius: 18px; border: 0;
      background: rgba(255,255,255,0.72); color: #0F172A; font-size: 26px; font-weight: 700;
      backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
    }
    .hidden { display: none !important; }
    .meta { margin-top: 12px; font-size: 12px; color: #64748B; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <div id="app">
    <canvas id="game"></canvas>
    <div class="hud">
      <div class="hud-group">
        <span id="scoreText">٠</span>
        <span style="opacity:.45">·</span>
        <span id="bestText">باشترین: ٠</span>
      </div>
      <div class="hud-group">
        <button id="muteBtn" aria-label="دەنگ">دەنگ</button>
        <button id="pauseBtn" aria-label="وەستان">وەستان</button>
      </div>
    </div>
    <div id="touchControls" class="controls hidden">
      <button id="rightBtn" class="ctrl-btn" aria-label="ڕاست">→</button>
      <button id="leftBtn" class="ctrl-btn" aria-label="چەپ">←</button>
    </div>
    <div id="menuOverlay" class="overlay">
      <div class="card">
        <h1 id="overlayTitle">${safeName}</h1>
        <p id="overlayDesc">یاریەکی سووک و خێرا بۆ تاقیکردنەوەی iPhone و وەشانی IPA.</p>
        <div class="modes">
          <button id="modeJump" class="active">بازدانی ئاسمان</button>
          <button id="modeReflex">تێستی دەستلێدان</button>
        </div>
        <button id="startBtn" class="primary">دەستپێکردن</button>
        <div class="meta" id="metaText">باشترین خاڵ: 0</div>
      </div>
    </div>
  </div>
  <script>
    (function() {
      const canvas = document.getElementById('game');
      const ctx = canvas.getContext('2d');
      const scoreText = document.getElementById('scoreText');
      const bestText = document.getElementById('bestText');
      const menuOverlay = document.getElementById('menuOverlay');
      const overlayTitle = document.getElementById('overlayTitle');
      const overlayDesc = document.getElementById('overlayDesc');
      const startBtn = document.getElementById('startBtn');
      const muteBtn = document.getElementById('muteBtn');
      const pauseBtn = document.getElementById('pauseBtn');
      const metaText = document.getElementById('metaText');
      const modeJumpBtn = document.getElementById('modeJump');
      const modeReflexBtn = document.getElementById('modeReflex');
      const touchControls = document.getElementById('touchControls');
      const leftBtn = document.getElementById('leftBtn');
      const rightBtn = document.getElementById('rightBtn');

      let W = 390, H = 740, dpr = 1;
      let mode = 'sky_jump', phase = 'menu';
      let soundOn = true;
      let bestSky = Number(localStorage.getItem('ba_best_sky') || 0);
      let bestRef = Number(localStorage.getItem('ba_best_ref') || 0);
      let score = 0, stars = 0, camY = 0, maxY = 0;
      let platforms = [], starItems = [], particles = [];
      let dir = 0, pointerX = null;
      let player = { x: 195, y: 480, vx: 0, vy: 0, r: 17 };
      let target = null, timeLeft = 30, hits = 0, totalMs = 0;
      let worldTime = 0, lastT = performance.now();
      let audioCtx = null;

      function beep(f1, f2, dur, type) {
        if (!soundOn) return;
        try {
          if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          if (audioCtx.state === 'suspended') audioCtx.resume();
          const now = audioCtx.currentTime;
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = type || 'triangle';
          o.frequency.setValueAtTime(f1, now);
          o.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
          g.gain.setValueAtTime(0.08, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + dur);
          o.connect(g); g.connect(audioCtx.destination);
          o.start(now); o.stop(now + dur + 0.02);
        } catch (e) {}
      }

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth; H = window.innerHeight;
        canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      window.addEventListener('resize', resize);
      resize();

      function updateHud() {
        const b = mode === 'sky_jump' ? bestSky : bestRef;
        scoreText.textContent = mode === 'reflex_tap' && phase === 'playing'
          ? Math.round(score) + ' · ' + Math.ceil(timeLeft) + 'چ'
          : String(Math.round(score));
        bestText.textContent = 'باشترین: ' + b;
        metaText.textContent = 'باشترین خاڵ: ' + b;
      }

      function spawnAbove(py) {
        const gap = 64 + Math.random() * 54;
        const y = py - gap;
        const w = 82;
        const x = 20 + Math.random() * Math.max(40, W - w - 40);
        const r = Math.random();
        const kind = r < 0.14 ? 'spring' : r < 0.30 ? 'fragile' : r < 0.50 ? 'moving' : 'solid';
        platforms.push({ x, y, w, h: 14, kind, vx: kind === 'moving' ? (Math.random() < 0.5 ? -95 : 95) : 0, broken: false });
        if (kind !== 'fragile' && Math.random() < 0.35) starItems.push({ x: x + w/2, y: y - 32, r: 9, got: false });
        return y;
      }

      function resetWorld() {
        score = 0; stars = 0; camY = 0; platforms = []; starItems = []; particles = [];
        player = { x: W / 2, y: H * 0.68, vx: 0, vy: -680, r: 17 };
        maxY = player.y;
        platforms.push({ x: W/2 - 58, y: H * 0.74, w: 116, h: 14, kind: 'solid', vx: 0, broken: false });
        let hy = H * 0.74;
        while (hy > -H * 0.5) hy = spawnAbove(hy);
        timeLeft = 30; hits = 0; totalMs = 0; target = null;
        updateHud();
      }

      function spawnTarget() {
        const r = 34;
        target = {
          x: 54 + Math.random() * Math.max(40, W - 108),
          y: 100 + Math.random() * Math.max(40, H - 200),
          r, t0: worldTime, life: 1.5
        };
      }

      function endGame() {
        phase = 'over';
        beep(390, 230, 0.25, 'sine');
        touchControls.classList.add('hidden');
        if (mode === 'sky_jump' && score > bestSky) { bestSky = Math.round(score); localStorage.setItem('ba_best_sky', String(bestSky)); }
        if (mode === 'reflex_tap' && score > bestRef) { bestRef = Math.round(score); localStorage.setItem('ba_best_ref', String(bestRef)); }
        overlayTitle.textContent = 'یاری تەواو بوو';
        overlayDesc.textContent = mode === 'reflex_tap' && hits > 0
          ? 'خاڵ: ' + Math.round(score) + ' · تێکڕای کاردانەوە: ' + Math.round(totalMs / hits) + ' ms'
          : 'خاڵی بەدەستهاتوو: ' + Math.round(score) + ' · ئەستێرە: ' + stars;
        startBtn.textContent = 'دووبارە';
        menuOverlay.classList.remove('hidden');
        updateHud();
      }

      modeJumpBtn.onclick = () => { mode = 'sky_jump'; modeJumpBtn.classList.add('active'); modeReflexBtn.classList.remove('active'); resetWorld(); };
      modeReflexBtn.onclick = () => { mode = 'reflex_tap'; modeReflexBtn.classList.add('active'); modeJumpBtn.classList.remove('active'); resetWorld(); };
      muteBtn.onclick = () => { soundOn = !soundOn; muteBtn.textContent = soundOn ? 'دەنگ' : 'بێدەنگ'; };
      pauseBtn.onclick = () => {
        if (phase === 'playing') { phase = 'paused'; pauseBtn.textContent = 'بەردەوام'; }
        else if (phase === 'paused') { phase = 'playing'; pauseBtn.textContent = 'وەستان'; lastT = performance.now(); }
      };
      startBtn.onclick = () => {
        resetWorld(); phase = 'playing'; menuOverlay.classList.add('hidden');
        if (mode === 'sky_jump') { touchControls.classList.remove('hidden'); beep(270, 520, 0.12); }
        else { touchControls.classList.add('hidden'); spawnTarget(); }
      };

      const bindDir = (el, d) => {
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); dir = d; pointerX = null; });
        el.addEventListener('pointerup', () => { if (dir === d) dir = 0; });
        el.addEventListener('pointercancel', () => { if (dir === d) dir = 0; });
      };
      bindDir(leftBtn, -1); bindDir(rightBtn, 1);

      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        if (phase !== 'playing') return;
        if (mode === 'reflex_tap' && target) {
          if (Math.hypot(x - target.x, y - target.y) <= target.r + 14) {
            const ms = Math.max(80, Math.round((worldTime - target.t0) * 1000));
            hits++; totalMs += ms; score += 10 + (ms < 400 ? 10 : 0);
            beep(560, 860, 0.09); spawnTarget(); updateHud();
          } else { beep(180, 110, 0.12, 'sawtooth'); }
        } else { pointerX = x; }
      });
      canvas.addEventListener('pointermove', (e) => {
        if (mode === 'sky_jump' && phase === 'playing' && pointerX !== null) pointerX = e.clientX;
      });
      canvas.addEventListener('pointerup', () => { pointerX = null; });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') dir = -1;
        if (e.key === 'ArrowRight' || e.key === 'd') dir = 1;
      });
      window.addEventListener('keyup', (e) => {
        if ((e.key === 'ArrowLeft' || e.key === 'a') && dir === -1) dir = 0;
        if ((e.key === 'ArrowRight' || e.key === 'd') && dir === 1) dir = 0;
      });

      resetWorld();
      function loop(now) {
        const dt = Math.min((now - lastT) / 1000, 0.05); lastT = now; worldTime += dt;
        if (phase === 'playing') {
          if (mode === 'reflex_tap') {
            timeLeft -= dt;
            if (timeLeft <= 0) { timeLeft = 0; endGame(); }
            else if (target && worldTime - target.t0 >= target.life) spawnTarget();
          } else {
            let tvx = dir * 370;
            if (dir === 0 && pointerX !== null) tvx = Math.max(-420, Math.min(420, (pointerX - player.x) * 7));
            player.vx += (tvx - player.vx) * Math.min(1, dt * 14);
            const prevY = player.y;
            player.x += player.vx * dt; player.vy += 1440 * dt; player.y += player.vy * dt;
            if (player.x < -17) player.x = W + 17; if (player.x > W + 17) player.x = -17;
            for (const pl of platforms) {
              if (pl.kind === 'moving' && !pl.broken) {
                pl.x += pl.vx * dt;
                if (pl.x < 8) { pl.x = 8; pl.vx = Math.abs(pl.vx); }
                if (pl.x + pl.w > W - 8) { pl.x = W - 8 - pl.w; pl.vx = -Math.abs(pl.vx); }
              }
            }
            if (player.vy > 0) {
              for (const pl of platforms) {
                if (pl.broken) continue;
                if (player.x + 12 > pl.x && player.x - 12 < pl.x + pl.w && prevY + 17 <= pl.y + 10 && player.y + 17 >= pl.y) {
                  player.y = pl.y - 17;
                  if (pl.kind === 'spring') { player.vy = -1040; beep(320, 960, 0.2); }
                  else { player.vy = -685; if (pl.kind === 'fragile') { pl.broken = true; beep(190, 80, 0.1, 'sawtooth'); } else beep(270, 510, 0.1); }
                  break;
                }
              }
            }
            for (const st of starItems) {
              if (!st.got && Math.hypot(player.x - st.x, player.y - st.y) < 32) {
                st.got = true; stars++; score += 15; beep(620, 1020, 0.12);
              }
            }
            if (player.y < maxY) { maxY = player.y; score = Math.max(score, Math.round((H * 0.74 - maxY) / 10) + stars * 15); }
            if (maxY - H * 0.42 < camY) camY += ((maxY - H * 0.42) - camY) * Math.min(1, dt * 10);
            let minY = Math.min(...platforms.map(p => p.y));
            while (minY > camY - H * 0.5) minY = spawnAbove(minY);
            platforms = platforms.filter(p => p.y < camY + H + 80);
            starItems = starItems.filter(s => !s.got && s.y < camY + H + 60);
            if (player.y - camY > H + 44) endGame();
          }
          updateHud();
        }

        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#BAE0F8'); g.addColorStop(1, '#EFF7FC');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

        if (mode === 'reflex_tap') {
          if (target) {
            const prog = Math.max(0, 1 - (worldTime - target.t0) / target.life);
            ctx.strokeStyle = '#0284C7'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(target.x, target.y, target.r + 8, -Math.PI/2, -Math.PI/2 + Math.PI*2*prog); ctx.stroke();
            ctx.fillStyle = '#0EA5E9'; ctx.beginPath(); ctx.arc(target.x, target.y, target.r, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(target.x, target.y, target.r*0.5, 0, Math.PI*2); ctx.fill();
          }
        } else {
          for (const pl of platforms) {
            if (pl.broken) continue;
            const py = pl.y - camY;
            ctx.fillStyle = pl.kind === 'moving' ? '#0EA5E9' : pl.kind === 'fragile' ? '#FB7185' : '#FFFFFF';
            ctx.beginPath(); ctx.roundRect(pl.x, py, pl.w, pl.h, 7); ctx.fill();
            if (pl.kind === 'spring') {
              ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.roundRect(pl.x + 18, py - 6, pl.w - 36, 8, 4); ctx.fill();
            }
          }
          for (const st of starItems) {
            if (st.got) continue;
            ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(st.x, st.y - camY, st.r, 0, Math.PI*2); ctx.fill();
          }
          const py = player.y - camY;
          ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(player.x, py, 17, 0, Math.PI*2); ctx.fill();
          ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.ellipse(player.x, py + 4, 11, 9, 0, 0, Math.PI*2); ctx.fill();
          ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.moveTo(player.x-4, py); ctx.lineTo(player.x+4, py); ctx.lineTo(player.x, py+6); ctx.closePath(); ctx.fill();
        }
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    })();
  </script>
</body>
</html>`;
}

function buildGithubWorkflowYml(bundleId: string, appName: string, version: string): string {
  const safeName = appName.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'BazdaniAsman';
  const safeVer = version.replace(/[^0-9.]/g, '') || '1.0.0';
  const ipaFile = `${safeName.replace(/\s+/g, '-')}-unsigned.ipa`;
  const apkFile = `${safeName.replace(/\s+/g, '-')}.apk`;
  return `name: Build Android APK & iPhone ESign IPA

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-ios-ipa:
    runs-on: macos-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Install Capacitor dependencies
        run: npm install

      - name: Generate and sync iOS project
        run: |
          if [ ! -d "ios" ]; then
            npx cap add ios
          fi
          npx cap sync ios

      - name: Embed App Icon into Xcode AppIcon set
        run: |
          ICON_DIR="ios/App/App/Assets.xcassets/AppIcon.appiconset"
          if [ -f "www/pwa-512x512.png" ] && [ -d "$ICON_DIR" ]; then
            sips -z 1024 1024 www/pwa-512x512.png --out "$ICON_DIR/AppIcon-512@2x.png"
          fi

      - name: Build unsigned iOS archive
        run: |
          cd ios/App
          if [ -d "App.xcworkspace" ]; then
            TARGET_FLAG="-workspace App.xcworkspace"
          else
            TARGET_FLAG="-project App.xcodeproj"
          fi
          rm -rf "$PWD/App.xcarchive"
          xcodebuild clean archive $TARGET_FLAG \\
            -scheme App \\
            -configuration Release \\
            -sdk iphoneos \\
            -destination 'generic/platform=iOS' \\
            -archivePath "$PWD/App.xcarchive" \\
            CODE_SIGN_IDENTITY="" \\
            CODE_SIGNING_REQUIRED=NO \\
            CODE_SIGNING_ALLOWED=NO

      - name: Package clean ESign-ready IPA
        run: |
          rm -rf Payload "${ipaFile}"
          mkdir -p Payload
          cp -R ios/App/App.xcarchive/Products/Applications/App.app Payload/App.app
          PLIST="Payload/App.app/Info.plist"
          /usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName '${safeName}'" "$PLIST" || /usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string '${safeName}'" "$PLIST"
          /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString '${safeVer}'" "$PLIST" || true
          /usr/libexec/PlistBuddy -c "Set :CFBundleVersion '1'" "$PLIST" || true
          find Payload/App.app -name "_CodeSignature" -type d -exec rm -rf {} +
          rm -f Payload/App.app/embedded.mobileprovision
          chmod +x Payload/App.app/App
          zip -qry "${ipaFile}" Payload
          ls -lh "${ipaFile}"

      - name: Upload ESign IPA Artifact
        uses: actions/upload-artifact@v4
        with:
          name: iPhone-ESign-IPA
          path: "${ipaFile}"

  build-android-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Setup Java 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Install Capacitor dependencies
        run: npm install

      - name: Generate and sync Android project
        run: |
          if [ ! -d "android" ]; then
            npx cap add android
          fi
          npx cap sync android

      - name: Build installable Android APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
          cp app/build/outputs/apk/debug/app-debug.apk "../${apkFile}"
          ls -lh "../${apkFile}"

      - name: Upload Android APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Android-APK
          path: "${apkFile}"
`;
}

function buildReadmeKu(appName: string, bundleId: string): string {
  return `# ${appName} — پرۆژەی یەکخراوی ئەندرۆید (APK) و ئایفۆن (IPA)

ئەم پاکێجە **یەک پرۆژەیە** بۆ دروستکردنی هەردوو فایلی:
- **\`Android-APK\`** — ڕاستەوخۆ دادەبەزێتە سەر ئەندرۆید
- **\`iPhone-ESign-IPA\`** — ئامادەیە بۆ واژۆکردن لەسەر **ESign (ئیسیگن)** لە ئایفۆن

## هەنگاوەکان (بە GitHub Actions — بێبەرامبەر)
1. لە **GitHub.com** ڕیپۆزیتۆرییەکی نوێ دروست بکە.
2. هەموو فایلەکانی ناو ئەم \`.zip\`ـە (بە فۆڵدەری \`.github/\`ـەوە) بەرزی بکەرەوە بۆ ڕیپۆزیتۆرییەکە.
3. بچۆ بۆ بەشی **Actions** لە GitHub؛ دوای نزیکەی ٣ خولەک دوو فایل دەردەکەوێت:
   - **\`Android-APK\`** → دابەزاندن و کردنەوە لەسەر مۆبایلی ئەندرۆید
   - **\`iPhone-ESign-IPA\`** → Import بۆ ناو **ESign** → Sign & Install لەسەر ئایفۆن

Bundle ID: \`${bundleId}\`
`;
}

async function tryFetchBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function downloadIpaProjectZip(options: IpaExportOptions): Promise<string> {
  const cleanName = options.appName.trim() || 'Bazdani Asman';
  const cleanBundle =
    options.bundleId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '') || 'com.kurdish.testgame';
  const cleanVersion = options.version.trim() || '1.0.0';

  const zip = new JSZip();

  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: 'bazdani-asman-mobile',
        version: cleanVersion,
        private: true,
        scripts: {
          'ios:add': 'cap add ios',
          'ios:sync': 'cap sync ios',
          'ios:open': 'cap open ios',
          'android:add': 'cap add android',
          'android:sync': 'cap sync android',
          'android:open': 'cap open android',
        },
        dependencies: {
          '@capacitor/android': '^6.1.0',
          '@capacitor/core': '^6.1.0',
          '@capacitor/ios': '^6.1.0',
        },
        devDependencies: {
          '@capacitor/cli': '^6.1.0',
        },
      },
      null,
      2
    )
  );

  zip.file(
    'capacitor.config.json',
    JSON.stringify(
      {
        appId: cleanBundle,
        appName: cleanName,
        webDir: 'www',
        ios: {
          contentInset: 'never',
          scrollEnabled: false,
          preferredContentMode: 'mobile',
        },
      },
      null,
      2
    )
  );

  zip.file(
    '.github/workflows/build-mobile.yml',
    buildGithubWorkflowYml(cleanBundle, cleanName, cleanVersion)
  );
  zip.file('README-KU.md', buildReadmeKu(cleanName, cleanBundle));
  zip.file('www/index.html', buildStandaloneGameHtml(cleanName));
  zip.file(
    'www/manifest.json',
    JSON.stringify(
      {
        id: '/',
        name: cleanName,
        short_name: cleanName.slice(0, 12),
        display: 'standalone',
        start_url: './index.html',
        background_color: '#E6F2FA',
        theme_color: '#BAE0F8',
        icons: [
          { src: './pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: './pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      null,
      2
    )
  );

  const [appleIcon, icon192, icon512] = await Promise.all([
    tryFetchBlob('/apple-touch-icon.png'),
    tryFetchBlob('/pwa-192x192.png'),
    tryFetchBlob('/pwa-512x512.png'),
  ]);

  if (appleIcon) zip.file('www/apple-touch-icon.png', appleIcon);
  if (icon192) zip.file('www/pwa-192x192.png', icon192);
  if (icon512) zip.file('www/pwa-512x512.png', icon512);

  const blob = await zip.generateAsync({ type: 'blob' });
  const fileName = `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'BazdaniAsman'}-Android-iOS-Project.zip`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return fileName;
}

export function downloadStandaloneHtmlFile(appName: string): string {
  const cleanName = appName.trim() || 'Bazdani Asman';
  const html = buildStandaloneGameHtml(cleanName);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const fileName = `${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'BazdaniAsman'}-Offline.html`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return fileName;
}

