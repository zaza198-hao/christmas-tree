/* 圣诞倒计时：顶部居中，四组大数字 */
(() => {
  if (document.getElementById("xmas-countdown")) return;

  const style = document.createElement("style");
  style.textContent = `
    #xmas-countdown {
      position: fixed;
      top: clamp(14px, 2.2vh, 26px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 20;
      display: flex;
      align-items: flex-start;
      gap: clamp(10px, 1.6vw, 26px);
      padding: clamp(8px, 1vw, 14px) clamp(14px, 1.8vw, 26px);
      border-radius: 18px;
      background: rgba(8, 12, 26, 0.55);
      border: 1px solid rgba(255, 217, 138, 0.22);
      box-shadow: 0 10px 34px rgba(0, 0, 0, 0.45), inset 0 0 22px rgba(255, 217, 138, 0.06);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      pointer-events: none;
      user-select: none;
      font-family: 'Playfair Display', 'Noto Serif SC', serif;
      opacity: 0;
      transition: opacity 0.6s ease;
    }
    #xmas-countdown.cd-in { opacity: 1; }
    #xmas-countdown .cd-title {
      position: absolute;
      top: -17px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 9px;
      letter-spacing: 0.4em;
      text-indent: 0.4em;
      color: rgba(255, 217, 138, 0.55);
      white-space: nowrap;
    }
    #xmas-countdown .cd-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: clamp(38px, 3.4vw, 64px);
    }
    #xmas-countdown .cd-num {
      font-size: clamp(26px, 3vw, 46px);
      line-height: 1;
      font-weight: 600;
      color: #ffd98a;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 0 18px rgba(255, 200, 110, 0.55), 0 0 42px rgba(255, 160, 80, 0.25);
    }
    #xmas-countdown .cd-unit {
      margin-top: clamp(3px, 0.5vh, 6px);
      font-size: 9px;
      letter-spacing: 0.3em;
      text-indent: 0.3em;
      color: rgba(255, 217, 138, 0.5);
      white-space: nowrap;
    }
    #xmas-countdown .cd-sep {
      align-self: center;
      margin-top: -10px;
      font-size: clamp(14px, 1.4vw, 20px);
      color: rgba(255, 217, 138, 0.28);
    }
    #xmas-countdown.cd-done .cd-cell, #xmas-countdown.cd-done .cd-sep { display: none; }
    #xmas-countdown .cd-greet {
      display: none;
      font-size: clamp(20px, 2.2vw, 32px);
      font-weight: 600;
      letter-spacing: 0.22em;
      color: #ffd98a;
      text-shadow: 0 0 24px rgba(255, 200, 110, 0.5);
    }
    #xmas-countdown.cd-done .cd-greet { display: block; }
    @media (max-width: 760px) {
      #xmas-countdown { gap: 8px; padding: 8px 12px; border-radius: 14px; }
      #xmas-countdown .cd-unit { font-size: 8px; letter-spacing: 0.15em; }
    }
  `;
  document.head.appendChild(style);

  const box = document.createElement("div");
  box.id = "xmas-countdown";
  box.innerHTML =
    '<div class="cd-title">CHRISTMAS COUNTDOWN</div>' +
    '<div class="cd-cell"><span class="cd-num" data-k="d">--</span><span class="cd-unit">DAYS</span></div>' +
    '<div class="cd-sep">:</div>' +
    '<div class="cd-cell"><span class="cd-num" data-k="h">--</span><span class="cd-unit">HRS</span></div>' +
    '<div class="cd-sep">:</div>' +
    '<div class="cd-cell"><span class="cd-num" data-k="m">--</span><span class="cd-unit">MIN</span></div>' +
    '<div class="cd-sep">:</div>' +
    '<div class="cd-cell"><span class="cd-num" data-k="s">--</span><span class="cd-unit">SEC</span></div>' +
    '<div class="cd-greet">MERRY CHRISTMAS</div>';
  document.body.appendChild(box);

  const nums = {};
  box.querySelectorAll(".cd-num").forEach((el) => (nums[el.dataset.k] = el));
  const pad = (n) => String(n).padStart(2, "0");

  function nextTarget() {
    const now = new Date();
    let t = new Date(now.getFullYear(), 11, 25, 0, 0, 0);
    if (t - now <= 0) t = new Date(now.getFullYear() + 1, 11, 25, 0, 0, 0);
    return t;
  }
  let tgt = nextTarget();

  function tick() {
    const now = new Date();
    const isXmas = now.getMonth() === 11 && now.getDate() === 25;
    if (isXmas) {
      box.classList.add("cd-done", "cd-in");
      return;
    }
    const left = Math.max(0, tgt - now.getTime());
    const day = Math.floor(left / 864e5);
    const hour = Math.floor((left % 864e5) / 36e5);
    const min = Math.floor((left % 36e5) / 6e4);
    const sec = Math.floor((left % 6e4) / 1e3);
    nums.d.textContent = day;
    nums.h.textContent = pad(hour);
    nums.m.textContent = pad(min);
    nums.s.textContent = pad(sec);
    if (left <= 0) tgt = nextTarget();
    box.classList.add("cd-in");
  }

  tick();
  setInterval(tick, 1000);
})();
