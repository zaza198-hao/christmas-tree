/* ============================================================
 * pinch-zoom.js — 捏合放大照片（带“从树上飞出来”的动画）
 * ------------------------------------------------------------
 * 这个项目的仓库里只有编译产物，改不到 React/Three 内部，所以：
 *   · 手势事件由打包代码派发（window 事件 "xmas:gesture"）
 *   · 放大效果用一层 DOM 覆盖实现，起点取“缩略图位置”或“指尖位置”，
 *     所以视觉上照片是从那片区域飞出来、再飞回去。
 *
 * 选哪张：
 *   1) 捏合点附近（屏幕短边 28% 内）有相册缩略图 → 放那张，并从缩略图飞出
 *   2) 附近没有 → 依次轮换 photos/01..11.jpg，从指尖位置飞出
 * 松手约 260ms 后飞回起点。
 * 左下角读数按 G 开关。
 * ============================================================ */
(() => {
  const PHOTOS = [];
  const RELEASE_GRACE = 260;
  const PINCH_FRESH = 120;

  // 用户通过「回忆相册」上传的图片（读成 dataURL 存在内存里，刷新即失效，无需服务器）
  const uploads = [];
  // photos/ 目录是否存在（空白版没有这个目录，就不要去请求）
  let photosReady = false;
  if (PHOTOS.length) {
    const probeImg = new Image();
    probeImg.onload = () => { photosReady = true; };
    probeImg.onerror = () => { photosReady = false; };
    probeImg.src = PHOTOS[0];
  }
  document.addEventListener("change", (e) => {
    const input = e.target;
    if (!input || input.type !== "file" || !input.files || !input.files.length) return;
    for (const f of Array.from(input.files)) {
      if (!/^image\//.test(f.type || "")) continue;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") uploads.push(reader.result);
      };
      reader.readAsDataURL(f);
    }
  }, true);

  let lastPinchAt = 0;
  let pinching = false;
  let shown = false;
  let index = 0;
  let currentSrc = "";
  let latest = { gesture: "IDLE", x: 0.5, y: 0.5 };
  let origin = { x: 0, y: 0, w: 64 };     // 飞入/飞回的原点
  let anim = null;

  const style = document.createElement("style");
  style.textContent = `
    #xpz { position: fixed; inset: 0; display: grid; place-items: center;
           pointer-events: none; z-index: 60; opacity: 0;
           transition: opacity 260ms ease; }
    #xpz.on { opacity: 1; }
    #xpz .veil { position: absolute; inset: 0;
           background: radial-gradient(ellipse at center, rgba(6,9,20,.5), rgba(4,6,14,.84));
           -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); }
    #xpz .card { position: relative; padding: 10px; border-radius: 6px;
           background: linear-gradient(145deg, #fff3d6, #d9b370 55%, #9a7742);
           box-shadow: 0 0 0 1px rgba(255,231,178,.55), 0 24px 70px rgba(0,0,0,.6),
                       0 0 70px rgba(255,214,138,.32);
           transform-origin: center center; will-change: transform, opacity; }
    #xpz img { display: block; height: 38vh; max-height: 38vh; width: auto; max-width: 68vw;
           object-fit: contain; border-radius: 3px; }
    #xpz-probe { position: fixed; left: 16px; bottom: 16px; z-index: 61;
      padding: 6px 10px; border-radius: 8px; background: rgba(10,12,26,.72);
      border: 1px solid rgba(255,217,138,.22); color: rgba(255,240,214,.82);
      font-family: ui-monospace, Consolas, monospace; font-size: 11px; line-height: 1.4;
      pointer-events: none; letter-spacing: .02em; }
    #xpz-probe.off { display: none; }
  `;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "xpz";
  root.innerHTML = '<div class="veil"></div><div class="card"><img alt="回忆照片"></div>';
  document.body.appendChild(root);
  const card = root.querySelector(".card");
  const img = root.querySelector("img");

  const probe = document.createElement("div");
  probe.id = "xpz-probe";
  probe.textContent = "手势数据等待中…";
  document.body.appendChild(probe);
  document.addEventListener("keydown", (e) => {
    if ((e.key || "").toLowerCase() === "g") probe.classList.toggle("off");
  });

  window.addEventListener("xmas:gesture", (e) => {
    const d = e && e.detail;
    if (!d) return;
    latest = d;
    if (d.gesture === "PINCH") lastPinchAt = performance.now();
    probe.textContent =
      `捏 ${(d.te ?? 0).toFixed(2)}（进入 ${(d.pen ?? 0).toFixed(2)} / 保持 ${(d.pex ?? 0).toFixed(2)}）`
      + ` · 开 ${(d.open ?? 0).toFixed(2)}（张开 ${(d.opT ?? 0).toFixed(2)}）`
      + ` · 中 ${(d.mid ?? 0).toFixed(2)} · 食伸 ${(d.reach ?? 0).toFixed(2)}`
      + ` · 转 ${(window.__xmasROT?.sp ?? 0).toFixed(2)}`
      + ` · 掌 ${(d.span ?? 0).toFixed(3)} · 缩放 ${(window.__xmasDZ?.s ?? 1).toFixed(2)} · ${d.gesture}`;
  });

  /** 找捏合点附近的相册缩略图；没有就轮换本地照片 */
  function pickTarget() {
    const px = latest.x * window.innerWidth;
    const py = latest.y * window.innerHeight;
    const limit = Math.min(window.innerWidth, window.innerHeight) * 0.28;
    let best = null;
    let bestD = Infinity;
    for (const el of document.querySelectorAll("img")) {
      if (el === img) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 28 || r.height < 28) continue;
      const src = el.getAttribute("src");
      if (!src) continue;
      const d = Math.hypot(r.x + r.width / 2 - px, r.y + r.height / 2 - py);
      if (d < limit && d < bestD) {
        bestD = d;
        best = { src, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
      }
    }
    if (best) return best;
    if (uploads.length) {
      index = (index + 1) % uploads.length;
      return { src: uploads[index], x: px, y: py, w: 64 };
    }
    if (photosReady) {
      index = (index + 1) % PHOTOS.length;
      return { src: PHOTOS[index], x: px, y: py, w: 64 };
    }
    return null;
  }

  function show(target) {
    if (target.src !== currentSrc) { currentSrc = target.src; img.src = target.src; }
    origin = { x: target.x, y: target.y, w: target.w };

    root.classList.add("on");
    shown = true;

    // 起点：从原点位置、缩小、略旋转、带虚焦 → 飞到画面中央
    const dx = target.x - window.innerWidth / 2;
    const dy = target.y - window.innerHeight / 2;
    const rect = card.getBoundingClientRect();
    const s = Math.max(0.06, Math.min(0.55, target.w / Math.max(rect.width, 1)));

    if (anim) { try { anim.cancel(); } catch (e) { /* 忽略 */ } }
    anim = card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(-8deg)`, filter: "blur(7px)", opacity: 0.2 },
      { transform: "translate(0px, 0px) scale(1.02) rotate(0deg)", filter: "blur(0px)", opacity: 1, offset: 0.82 },
      { transform: "translate(0px, 0px) scale(1) rotate(0deg)", filter: "blur(0px)", opacity: 1 },
    ], { duration: 620, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" });
  }

  function hide() {
    if (!shown) return;
    shown = false;
    root.classList.remove("on");

    const dx = origin.x - window.innerWidth / 2;
    const dy = origin.y - window.innerHeight / 2;
    const w = card.getBoundingClientRect().width || 1;
    const s = Math.max(0.06, Math.min(0.55, origin.w / w));

    if (anim) { try { anim.cancel(); } catch (e) { /* 忽略 */ } }
    anim = card.animate([
      { transform: "translate(0px, 0px) scale(1) rotate(0deg)", filter: "blur(0px)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(6deg)`, filter: "blur(6px)", opacity: 0 },
    ], { duration: 420, easing: "cubic-bezier(.4,0,1,1)", fill: "both" });
  }

  function loop() {
    const fresh = performance.now() - lastPinchAt < PINCH_FRESH;
    const pinchingNow = latest.gesture === "PINCH" && fresh;

    if (pinchingNow && !pinching) {
      pinching = true;
      const target = pickTarget();
      if (target) show(target);
    } else if (!pinchingNow) {
      pinching = false;
      if (shown && performance.now() - lastPinchAt > RELEASE_GRACE) hide();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
