/**
 * Sparky Mascot & Celebration Controller
 * - Cursor-following eyes & natural blinking
 * - State machine: idle, listening, thinking, speaking, celebrating, encouraging
 * - Confetti particle celebration canvas
 * - Web Speech API read-aloud synced with speaking animation
 */

window.MascotController = (() => {
  const stage = document.getElementById("mascot-stage");
  const statusText = document.getElementById("mascot-status-text");
  const pupilLeft = document.getElementById("pupil-left");
  const pupilRight = document.getElementById("pupil-right");
  const confettiCanvas = document.getElementById("confetti-canvas");
  const ctx = confettiCanvas ? confettiCanvas.getContext("2d") : null;

  let moodTimer = null;
  let particles = [];
  let animFrameId = null;

  const STATUS_LABELS = {
    idle: "Ready to help you learn!",
    listening: "Listening carefully...",
    thinking: "Thinking about your question...",
    speaking: "Explaining step by step!",
    celebrating: "Awesome job! Keep shining!",
    encouraging: "You've got this! Let's try together!",
  };

  function setMood(mood, autoResetMs = 0) {
    if (!stage) return;
    clearTimeout(moodTimer);
    stage.dataset.mood = mood;
    if (statusText) {
      statusText.textContent = STATUS_LABELS[mood] || STATUS_LABELS.idle;
    }
    if (autoResetMs > 0) {
      moodTimer = setTimeout(() => setMood("idle"), autoResetMs);
    }
  }

  // ---------------- Natural Random Blinking ----------------
  function scheduleBlink() {
    const delay = 2200 + Math.random() * 3200;
    setTimeout(() => {
      if (stage && stage.dataset.mood !== "celebrating") {
        stage.classList.add("is-blinking");
        setTimeout(() => stage.classList.remove("is-blinking"), 130);
      }
      scheduleBlink();
    }, delay);
  }

  // ---------------- Eye Tracking ----------------
  function movePupils(clientX, clientY) {
    if (!stage || !pupilLeft || !pupilRight) return;
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const angle = Math.atan2(dy, dx);
    const dist = Math.min(3.5, Math.hypot(dx, dy) / 55);
    const ox = Math.cos(angle) * dist;
    const oy = Math.sin(angle) * dist;

    pupilLeft.setAttribute("cx", (88 + ox).toFixed(2));
    pupilLeft.setAttribute("cy", (84 + oy).toFixed(2));
    pupilRight.setAttribute("cx", (132 + ox).toFixed(2));
    pupilRight.setAttribute("cy", (84 + oy).toFixed(2));
  }

  // ---------------- Confetti Particle System ----------------
  function resizeCanvas() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function launchConfetti(count = 65) {
    if (!ctx || !confettiCanvas) return;
    resizeCanvas();
    const colors = ["#4f46e5", "#f59e0b", "#10b981", "#ec4899", "#38bdf8", "#a855f7"];
    const originX = window.innerWidth / 2;
    const originY = window.innerHeight * 0.35;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8;
      particles.push({
        x: originX + (Math.random() - 0.5) * 140,
        y: originY + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        size: 5 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        life: 1,
      });
    }

    if (!animFrameId) {
      tickConfetti();
    }
  }

  function tickConfetti() {
    if (!ctx || !confettiCanvas) return;
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

    particles = particles.filter((p) => p.life > 0.02);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24; // gravity
      p.vx *= 0.99;
      p.rot += p.vRot;
      p.life -= 0.014;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }

    if (particles.length > 0) {
      animFrameId = requestAnimationFrame(tickConfetti);
    } else {
      animFrameId = null;
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  // ---------------- Web Speech Voice Read-Aloud ----------------
  function speak(text, enabled) {
    if (!enabled || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/```[\s\S]*?```/g, "code example")
      .replace(/[`*_#]/g, "")
      .replace(/\n+/g, ". ");

    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.03;
    utter.pitch = 1.12;
    utter.onstart = () => setMood("speaking");
    utter.onend = () => setMood("idle");
    utter.onerror = () => setMood("idle");
    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // ---------------- Init Listeners ----------------
  function init(onMascotClick) {
    scheduleBlink();
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("pointermove", (e) => movePupils(e.clientX, e.clientY));

    if (stage) {
      stage.addEventListener("click", () => {
        setMood("celebrating", 1800);
        if (typeof onMascotClick === "function") onMascotClick();
      });
    }
  }

  return {
    init,
    setMood,
    launchConfetti,
    speak,
    stopSpeaking,
  };
})();
