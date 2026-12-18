/**
 * Sparky AI — Main Application Controller
 */

(() => {
  const STORAGE_KEY = "sparky_study_buddy_v1";

  const state = {
    xp: 0,
    streak: 1,
    grade: "middle",
    subject: "all",
    theme: "light",
    voiceEnabled: false,
    hintMode: false,
    apiKey: "",
    studentName: "Student",
    messages: [],
    isBusy: false,
  };

  // DOM Elements
  const chatMessages = document.getElementById("chat-messages");
  const chatForm = document.getElementById("chat-form");
  const userInput = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");
  const xpCountEl = document.getElementById("xp-count");
  const streakCountEl = document.getElementById("streak-count");
  const gradeSelect = document.getElementById("grade-select");
  const gradeBadge = document.getElementById("grade-badge");
  const activeSubjectTitle = document.getElementById("active-subject-title");
  const subjectBtns = document.querySelectorAll(".subject-btn");
  const promptChips = document.querySelectorAll(".prompt-chip");
  const hintModeToggle = document.getElementById("hint-mode-toggle");
  const voiceToggle = document.getElementById("voice-toggle");
  const micBtn = document.getElementById("mic-btn");
  const themeToggle = document.getElementById("theme-toggle");
  const mobileThemeBtn = document.getElementById("mobile-theme-btn");
  const sidebar = document.getElementById("sidebar");
  const menuToggle = document.getElementById("menu-toggle");
  const closeSidebar = document.getElementById("close-sidebar");
  const quizBtn = document.getElementById("quiz-btn");
  const newChatBtn = document.getElementById("new-chat-btn");
  const exportBtn = document.getElementById("export-btn");
  const settingsBtn = document.getElementById("settings-btn");
  const settingsModal = document.getElementById("settings-modal");
  const closeModalBtn = document.getElementById("close-modal");
  const saveSettingsBtn = document.getElementById("save-settings-btn");
  const resetStatsBtn = document.getElementById("reset-stats-btn");
  const apiKeyInput = document.getElementById("api-key-input");
  const studentNameInput = document.getElementById("student-name-input");

  const SUBJECT_TITLES = {
    all: "✨ All Subjects Tutor",
    math: "📐 Math Tutor",
    science: "🔬 Science Tutor",
    english: "📖 English Tutor",
    history: "🌍 History Tutor",
    coding: "💻 Coding Tutor",
  };

  const GRADE_LABELS = {
    elementary: "Elementary (1–5)",
    middle: "Middle School (6–8)",
    high: "High School (9–12)",
  };

  const MASCOT_CHEERS = [
    "Fun fact: Teaching someone else what you just learned boosts memory by up to 90%! 🧠✨",
    "You're doing awesome! Every small question makes your brain stronger! 💪",
    "Need a brain break? Stretch your shoulders, sip some water, and let's tackle one problem at a time! 💧",
    "Pro tip: Try **Hint Mode** in the top bar if you want me to coach you without spoiling the answer! 💡",
  ];

  // ---------------- Persistence ----------------
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      Object.assign(state, saved);
    } catch {
      // Ignore malformed storage
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // ---------------- Safe Markdown Formatting ----------------
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRichText(raw) {
    let text = escapeHtml(raw);

    // Code blocks ```lang ... ```
    text = text.replace(/```(?:\w+)?\n([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);

    // Inline code `...`
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");

    // Bold **...** and italic *...*
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    // Simple bullet / numbered lists & paragraphs
    const lines = text.split("\n");
    const htmlParts = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) {
        htmlParts.push("</ul>");
        inUl = false;
      }
      if (inOl) {
        htmlParts.push("</ol>");
        inOl = false;
      }
    };

    for (const line of lines) {
      if (/^[-•]\s+/.test(line)) {
        if (inOl) closeLists();
        if (!inUl) {
          htmlParts.push("<ul>");
          inUl = true;
        }
        htmlParts.push(`<li>${line.replace(/^[-•]\s+/, "")}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) closeLists();
        if (!inOl) {
          htmlParts.push("<ol>");
          inOl = true;
        }
        htmlParts.push(`<li>${line.replace(/^\d+\.\s+/, "")}</li>`);
      } else {
        closeLists();
        if (line.trim() === "") {
          continue;
        }
        htmlParts.push(`<p>${line}</p>`);
      }
    }
    closeLists();
    return htmlParts.join("");
  }

  // ---------------- UI Sync ----------------
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    document.querySelectorAll(".theme-icon").forEach((el) => {
      el.textContent = theme === "dark" ? "☀️" : "🌙";
    });
  }

  function updateHeaderAndStats() {
    xpCountEl.textContent = state.xp;
    streakCountEl.textContent = state.streak;
    gradeSelect.value = state.grade;
    gradeBadge.textContent = GRADE_LABELS[state.grade] || "Middle School";
    activeSubjectTitle.textContent = SUBJECT_TITLES[state.subject] || SUBJECT_TITLES.all;
    hintModeToggle.checked = state.hintMode;
    voiceToggle.textContent = state.voiceEnabled ? "🔊 Voice On" : "🔇 Voice Off";
    voiceToggle.setAttribute("aria-pressed", String(state.voiceEnabled));

    subjectBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.subject === state.subject);
    });
  }

  function awardXP(amount) {
    if (!amount) return;
    state.xp += amount;
    xpCountEl.textContent = state.xp;
    saveState();
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // ---------------- Message Rendering ----------------
  function createMessageElement(msg) {
    const row = document.createElement("div");
    row.className = `msg-row ${msg.role}`;

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = msg.role === "user" ? "🎓" : "🤖";

    const contentWrap = document.createElement("div");
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = formatRichText(msg.text);

    if (msg.quiz) {
      bubble.appendChild(createQuizElement(msg.quiz));
    }

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.textContent = msg.time || formatTime();

    contentWrap.appendChild(bubble);
    contentWrap.appendChild(meta);
    row.appendChild(avatar);
    row.appendChild(contentWrap);

    return { row, bubble };
  }

  function createQuizElement(quiz) {
    const card = document.createElement("div");
    card.className = "quiz-card";

    const qEl = document.createElement("div");
    qEl.className = "quiz-question";
    qEl.textContent = quiz.question;
    card.appendChild(qEl);

    const optsWrap = document.createElement("div");
    optsWrap.className = "quiz-options";

    const feedback = document.createElement("div");
    feedback.className = "quiz-feedback";

    quiz.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt-btn";
      btn.textContent = `${String.fromCharCode(65 + idx)}. ${opt}`;

      btn.addEventListener("click", () => {
        const allBtns = optsWrap.querySelectorAll(".quiz-opt-btn");
        allBtns.forEach((b) => (b.disabled = true));

        if (idx === quiz.correctIndex) {
          btn.classList.add("correct");
          feedback.textContent = `🎉 Correct! +20 XP — ${quiz.explanation}`;
          feedback.style.color = "var(--success)";
          awardXP(20);
          state.streak += 1;
          updateHeaderAndStats();
          saveState();
          MascotController.setMood("celebrating", 2600);
          MascotController.launchConfetti(75);
        } else {
          btn.classList.add("wrong");
          allBtns[quiz.correctIndex].classList.add("correct");
          feedback.textContent = `💡 Good try! The right answer is "${quiz.options[quiz.correctIndex]}". ${quiz.explanation}`;
          feedback.style.color = "var(--danger)";
          MascotController.setMood("encouraging", 2400);
        }
        scrollToBottom();
      });

      optsWrap.appendChild(btn);
    });

    card.appendChild(optsWrap);
    card.appendChild(feedback);
    return card;
  }

  function formatTime() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function renderAllMessages() {
    chatMessages.innerHTML = "";
    state.messages.forEach((msg) => {
      const { row } = createMessageElement(msg);
      chatMessages.appendChild(row);
    });
    scrollToBottom();
  }

  function addThinkingBubble() {
    const row = document.createElement("div");
    row.className = "msg-row bot";
    row.id = "thinking-row";

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = "🤖";

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = `<div class="typing-dots" aria-label="Sparky is thinking"><span></span><span></span><span></span></div>`;

    row.appendChild(avatar);
    row.appendChild(bubble);
    chatMessages.appendChild(row);
    scrollToBottom();
    return row;
  }

  // Animated typewriter reveal for Sparky's response
  async function animateBotReply(replyObj) {
    const msg = {
      role: "bot",
      text: "",
      quiz: replyObj.quiz || null,
      time: formatTime(),
    };
    const { row, bubble } = createMessageElement({ ...msg, text: "" });
    chatMessages.appendChild(row);

    const words = replyObj.text.split(" ");
    let built = "";
    MascotController.setMood(replyObj.mood === "celebrating" ? "celebrating" : "speaking");

    for (let i = 0; i < words.length; i++) {
      built += (i === 0 ? "" : " ") + words[i];
      bubble.innerHTML = formatRichText(built);
      scrollToBottom();
      // Fast natural streaming rhythm
      await new Promise((r) => setTimeout(r, words.length > 60 ? 14 : 24));
    }

    if (replyObj.quiz) {
      bubble.appendChild(createQuizElement(replyObj.quiz));
      scrollToBottom();
    }

    // Persist final message
    state.messages.push({
      role: "bot",
      text: replyObj.text,
      quiz: replyObj.quiz || null,
      time: msg.time,
    });
    if (replyObj.xp) awardXP(replyObj.xp);
    if (replyObj.mood === "celebrating") {
      MascotController.launchConfetti(45);
    }
    saveState();

    MascotController.speak(replyObj.text, state.voiceEnabled);
    if (!state.voiceEnabled) {
      MascotController.setMood(replyObj.mood || "idle", 1600);
    }
  }

  // ---------------- Send Handler ----------------
  async function handleUserMessage(rawText) {
    const text = rawText.trim();
    if (!text || state.isBusy) return;

    state.isBusy = true;
    sendBtn.disabled = true;
    MascotController.stopSpeaking();

    const userMsg = { role: "user", text, time: formatTime() };
    state.messages.push(userMsg);
    const { row } = createMessageElement(userMsg);
    chatMessages.appendChild(row);
    scrollToBottom();
    saveState();

    userInput.value = "";
    userInput.style.height = "auto";

    // Thinking animation
    MascotController.setMood("thinking");
    const thinkingRow = addThinkingBubble();

    await new Promise((r) => setTimeout(r, 480));

    const reply = await window.TutorEngine.generateReply(text, {
      subject: state.subject,
      grade: state.grade,
      hintMode: state.hintMode,
      apiKey: state.apiKey,
      studentName: state.studentName,
    });

    thinkingRow.remove();
    await animateBotReply(reply);

    state.isBusy = false;
    sendBtn.disabled = false;
    userInput.focus();
  }

  // ---------------- Seed Welcome ----------------
  function seedWelcomeMessage() {
    if (state.messages.length > 0) return;
    state.messages.push({
      role: "bot",
      text: `Hi ${state.studentName}! 👋 I'm **Sparky**, your animated AI study buddy!\n\nPick your **grade level** and **subject** on the left, or try one of the quick buttons below. You can ask me math equations like \`2x + 5 = 15\`, science concepts, study tips, or click **Start Quick Quiz** to earn XP!`,
      time: formatTime(),
    });
    saveState();
  }

  // ---------------- Voice Input (Web Speech Recognition) ----------------
  function initVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      micBtn.title = "Voice input is not supported in this browser";
      micBtn.addEventListener("click", () => {
        handleUserMessage("How do I use voice input?");
      });
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    let listening = false;

    micBtn.addEventListener("click", () => {
      if (listening) {
        recognition.stop();
        return;
      }
      listening = true;
      micBtn.classList.add("listening");
      MascotController.setMood("listening");
      recognition.start();
    });

    recognition.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        userInput.value = transcript;
        handleUserMessage(transcript);
      }
    };

    recognition.onend = () => {
      listening = false;
      micBtn.classList.remove("listening");
      MascotController.setMood("idle");
    };

    recognition.onerror = () => {
      listening = false;
      micBtn.classList.remove("listening");
      MascotController.setMood("idle");
    };
  }

  // ---------------- Export Notes ----------------
  function exportStudyNotes() {
    const lines = [
      `# Sparky AI Study Notes (${new Date().toLocaleDateString()})`,
      `Student: ${state.studentName} | Grade: ${GRADE_LABELS[state.grade]} | XP: ${state.xp}`,
      "",
      ...state.messages.map((m) => `### ${m.role === "user" ? state.studentName : "Sparky"} (${m.time})\n${m.text}\n`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sparky-study-notes-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---------------- Event Listeners ----------------
  function bindEvents() {
    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleUserMessage(userInput.value);
    });

    userInput.addEventListener("input", () => {
      userInput.style.height = "auto";
      userInput.style.height = `${Math.min(130, userInput.scrollHeight)}px`;
      if (!state.isBusy) {
        MascotController.setMood(userInput.value.trim() ? "listening" : "idle");
      }
    });

    userInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleUserMessage(userInput.value);
      }
    });

    gradeSelect.addEventListener("change", () => {
      state.grade = gradeSelect.value;
      updateHeaderAndStats();
      saveState();
    });

    subjectBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.subject = btn.dataset.subject;
        updateHeaderAndStats();
        saveState();
        sidebar.classList.remove("open");
      });
    });

    promptChips.forEach((chip) => {
      chip.addEventListener("click", () => handleUserMessage(chip.dataset.prompt));
    });

    hintModeToggle.addEventListener("change", () => {
      state.hintMode = hintModeToggle.checked;
      saveState();
    });

    voiceToggle.addEventListener("click", () => {
      state.voiceEnabled = !state.voiceEnabled;
      if (!state.voiceEnabled) MascotController.stopSpeaking();
      updateHeaderAndStats();
      saveState();
    });

    const toggleTheme = () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
      saveState();
    };
    themeToggle.addEventListener("click", toggleTheme);
    mobileThemeBtn.addEventListener("click", toggleTheme);

    menuToggle.addEventListener("click", () => sidebar.classList.add("open"));
    closeSidebar.addEventListener("click", () => sidebar.classList.remove("open"));

    quizBtn.addEventListener("click", () => {
      sidebar.classList.remove("open");
      handleUserMessage("Quiz me!");
    });

    newChatBtn.addEventListener("click", () => {
      MascotController.stopSpeaking();
      state.messages = [];
      seedWelcomeMessage();
      renderAllMessages();
      sidebar.classList.remove("open");
      MascotController.setMood("celebrating", 1500);
    });

    exportBtn.addEventListener("click", exportStudyNotes);

    // Settings Modal
    settingsBtn.addEventListener("click", () => {
      apiKeyInput.value = state.apiKey || "";
      studentNameInput.value = state.studentName || "Student";
      settingsModal.hidden = false;
    });

    closeModalBtn.addEventListener("click", () => (settingsModal.hidden = true));
    settingsModal.addEventListener("click", (e) => {
      if (e.target === settingsModal) settingsModal.hidden = true;
    });

    saveSettingsBtn.addEventListener("click", () => {
      state.apiKey = apiKeyInput.value.trim();
      state.studentName = studentNameInput.value.trim() || "Student";
      saveState();
      settingsModal.hidden = true;
      MascotController.setMood("celebrating", 1600);
    });

    resetStatsBtn.addEventListener("click", () => {
      state.xp = 0;
      state.streak = 1;
      state.messages = [];
      seedWelcomeMessage();
      updateHeaderAndStats();
      renderAllMessages();
      saveState();
      settingsModal.hidden = true;
    });
  }

  // ---------------- Boot ----------------
  loadState();
  applyTheme(state.theme);
  seedWelcomeMessage();
  updateHeaderAndStats();
  renderAllMessages();
  bindEvents();
  initVoiceInput();

  MascotController.init(() => {
    const cheer = MASCOT_CHEERS[Math.floor(Math.random() * MASCOT_CHEERS.length)];
    state.messages.push({ role: "bot", text: cheer, time: formatTime() });
    renderAllMessages();
    saveState();
  });
})();
