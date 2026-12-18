/**
 * Sparky Tutor Engine
 * - 100% offline school tutor with safe arithmetic parser, step-by-step algebra solver,
 *   geometry & percentage calculator, curriculum Q&A, study tips, and interactive quizzes.
 * - Optional live Gemini API support when the user provides a key in Settings.
 */

window.TutorEngine = (() => {
  // ---------------- Safe Arithmetic Expression Parser (No eval) ----------------
  function evaluateMathExpression(expr) {
    const cleaned = expr
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/\s+/g, "");

    if (!/^[0-9+\-*/().^]+$/.test(cleaned)) return null;

    let pos = 0;

    function peek() {
      return cleaned[pos];
    }

    function consume() {
      return cleaned[pos++];
    }

    function parseExpression() {
      let left = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const op = consume();
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() === "*" || peek() === "/") {
        const op = consume();
        const right = parsePower();
        if (op === "/" && right === 0) throw new Error("Division by zero");
        left = op === "*" ? left * right : left / right;
      }
      return left;
    }

    function parsePower() {
      let base = parseFactor();
      if (peek() === "^") {
        consume();
        const exp = parsePower();
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parseFactor() {
      if (peek() === "+") {
        consume();
        return parseFactor();
      }
      if (peek() === "-") {
        consume();
        return -parseFactor();
      }
      if (peek() === "(") {
        consume();
        const val = parseExpression();
        if (peek() !== ")") throw new Error("Mismatched parentheses");
        consume();
        return val;
      }
      const start = pos;
      while (/[0-9.]/.test(peek() || "")) pos++;
      if (start === pos) throw new Error("Invalid number");
      const num = Number(cleaned.slice(start, pos));
      if (Number.isNaN(num)) throw new Error("Invalid number");
      return num;
    }

    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return Math.round(result * 1e8) / 1e8;
  }

  // ---------------- Linear Equation Solver (ax + b = cx + d) ----------------
  function parseLinearSide(side) {
    const normalized = side
      .replace(/\s+/g, "")
      .replace(/−/g, "-")
      .replace(/(?!^)-/g, "+-");
    const terms = normalized.split("+").filter(Boolean);
    let coeff = 0;
    let constant = 0;

    for (const term of terms) {
      if (/[a-zA-Z]/.test(term)) {
        const match = term.match(/^([+-]?\d*(?:\.\d+)?)([a-zA-Z])$/);
        if (!match) return null;
        const raw = match[1];
        const c = raw === "" || raw === "+" ? 1 : raw === "-" ? -1 : Number(raw);
        if (Number.isNaN(c)) return null;
        coeff += c;
      } else {
        const num = Number(term);
        if (Number.isNaN(num)) return null;
        constant += num;
      }
    }
    return { coeff, constant };
  }

  function solveLinearEquation(text, hintMode) {
    const sidePattern = "([+-]?\\s*(?:\\d+(?:\\.\\d+)?[a-zA-Z]?|[a-zA-Z])(?:\\s*[+-]\\s*(?:\\d+(?:\\.\\d+)?[a-zA-Z]?|[a-zA-Z]))*)";
    const eqRegex = new RegExp(`${sidePattern}\\s*=\\s*${sidePattern}`);
    const eqMatch = text.match(eqRegex);
    if (!eqMatch) return null;

    const lhsRaw = eqMatch[1].trim();
    const rhsRaw = eqMatch[2].trim();
    const varMatch = (lhsRaw + rhsRaw).match(/[a-zA-Z]/);
    if (!varMatch) return null;
    const variable = varMatch[0];

    const lhs = parseLinearSide(lhsRaw);
    const rhs = parseLinearSide(rhsRaw);
    if (!lhs || !rhs) return null;

    const netCoeff = lhs.coeff - rhs.coeff;
    const netConst = rhs.constant - lhs.constant;

    if (hintMode) {
      return {
        text: `💡 **Hint Mode — Let's solve \`${lhsRaw} = ${rhsRaw}\` together!**\n\n1. First, try to get all the \`${variable}\` terms on the left side and plain numbers on the right side.\n2. Remember: whatever you add or subtract on one side, do the exact same thing to the other side!\n\nWhat do you get after moving the number term? Reply with your step or turn off **Hint Mode** if you'd like the full solution.`,
        mood: "encouraging",
      };
    }

    if (netCoeff === 0) {
      if (netConst === 0) {
        return { text: `In \`${lhsRaw} = ${rhsRaw}\`, both sides are identical — so **any number** works (infinite solutions)!`, mood: "speaking" };
      }
      return { text: `In \`${lhsRaw} = ${rhsRaw}\`, the \`${variable}\` terms cancel out leaving \`0 = ${netConst}\`, which has **no solution**.`, mood: "speaking" };
    }

    const answer = Math.round((netConst / netCoeff) * 1e6) / 1e6;
    const steps = [`**Let's solve \`${lhsRaw} = ${rhsRaw}\` step by step:**`];

    if (rhs.coeff !== 0) {
      steps.push(`1. Move \`${rhs.coeff}${variable}\` to the left side by subtracting it from both sides → \`${netCoeff}${variable} ${lhs.constant >= 0 ? "+" : "-"} ${Math.abs(lhs.constant)} = ${rhs.constant}\``);
    }
    if (lhs.constant !== 0) {
      const action = lhs.constant > 0 ? `Subtract ${lhs.constant} from` : `Add ${Math.abs(lhs.constant)} to`;
      steps.push(`${steps.length}. ${action} both sides → \`${netCoeff}${variable} = ${netConst}\``);
    }
    if (netCoeff !== 1) {
      steps.push(`${steps.length}. Divide both sides by \`${netCoeff}\` → \`${variable} = ${netConst} / ${netCoeff}\``);
    }
    steps.push(`\n✅ **Final Answer:** \`${variable} = ${answer}\``);

    return { text: steps.join("\n"), mood: "celebrating", xp: 15 };
  }

  // ---------------- Interactive Quiz Bank ----------------
  const QUIZ_BANK = [
    {
      subject: "math",
      grade: "elementary",
      question: "What is 7 × 8?",
      options: ["54", "56", "58", "64"],
      correctIndex: 1,
      explanation: "7 × 8 = 56! A fun trick: 5, 6, 7, 8 → 56 = 7 × 8.",
    },
    {
      subject: "math",
      grade: "middle",
      question: "If 3x + 4 = 19, what is the value of x?",
      options: ["3", "4", "5", "6"],
      correctIndex: 2,
      explanation: "Subtract 4 from both sides to get 3x = 15, then divide by 3: x = 5!",
    },
    {
      subject: "math",
      grade: "high",
      question: "What is the sum of the interior angles of any triangle?",
      options: ["90°", "180°", "270°", "360°"],
      correctIndex: 1,
      explanation: "Every triangle's three interior angles always add up to 180°.",
    },
    {
      subject: "science",
      grade: "elementary",
      question: "Which gas do plants take in from the air for photosynthesis?",
      options: ["Oxygen", "Nitrogen", "Carbon Dioxide", "Helium"],
      correctIndex: 2,
      explanation: "Plants absorb Carbon Dioxide (CO₂), water, and sunlight to make sugar and release Oxygen!",
    },
    {
      subject: "science",
      grade: "middle",
      question: "Which organelle is known as the 'powerhouse of the cell'?",
      options: ["Nucleus", "Mitochondria", "Ribosome", "Vacuole"],
      correctIndex: 1,
      explanation: "Mitochondria turn nutrients into usable cellular energy (ATP).",
    },
    {
      subject: "science",
      grade: "high",
      question: "According to Newton's Second Law, Force equals what?",
      options: ["Mass ÷ Acceleration", "Mass × Velocity", "Mass × Acceleration", "Velocity ÷ Time"],
      correctIndex: 2,
      explanation: "Newton's Second Law is F = m × a (Force = mass × acceleration).",
    },
    {
      subject: "english",
      grade: "middle",
      question: "Which figure of speech compares two things using 'like' or 'as'?",
      options: ["Metaphor", "Simile", "Personification", "Hyperbole"],
      correctIndex: 1,
      explanation: "A simile compares using 'like' or 'as' (e.g., 'fast as lightning'). A metaphor compares directly without them.",
    },
    {
      subject: "english",
      grade: "elementary",
      question: "Which word in this sentence is an adjective? 'The tall giraffe ate green leaves.'",
      options: ["giraffe", "ate", "tall", "leaves"],
      correctIndex: 2,
      explanation: "'Tall' (and 'green') are adjectives because they describe nouns!",
    },
    {
      subject: "history",
      grade: "middle",
      question: "Which ancient civilization built the pyramids of Giza?",
      options: ["Ancient Greece", "Ancient Egypt", "Roman Empire", "Mesopotamia"],
      correctIndex: 1,
      explanation: "The Great Pyramids of Giza were built by Ancient Egyptians over 4,500 years ago.",
    },
    {
      subject: "history",
      grade: "high",
      question: "In which year did Apollo 11 first land humans on the Moon?",
      options: ["1961", "1965", "1969", "1972"],
      correctIndex: 2,
      explanation: "Apollo 11 landed on the Moon on July 20, 1969.",
    },
    {
      subject: "coding",
      grade: "middle",
      question: "In programming, what does a 'for loop' let you do?",
      options: [
        "Delete variables permanently",
        "Repeat a block of code multiple times",
        "Turn off the computer",
        "Create only one image",
      ],
      correctIndex: 1,
      explanation: "Loops repeat a block of instructions automatically until a condition or count finishes.",
    },
    {
      subject: "coding",
      grade: "high",
      question: "What is the decimal value of the binary number 1010?",
      options: ["8", "10", "12", "14"],
      correctIndex: 1,
      explanation: "1010 in binary = (1×8) + (0×4) + (1×2) + (0×1) = 10!",
    },
  ];

  // ---------------- Knowledge Base Topics ----------------
  const KNOWLEDGE_TOPICS = [
    {
      keywords: ["photosynthesis", "plants make food", "chlorophyll"],
      subject: "science",
      answer: {
        elementary:
          "🌱 **Photosynthesis** is how plants cook their own food!\n\nThey use three ingredients:\n- ☀️ **Sunlight** (energy)\n- 💧 **Water** (from their roots)\n- 🌬️ **Carbon dioxide** (from the air)\n\nIn return, they make sugar to grow and give us fresh **oxygen** to breathe!",
        middle:
          "🌱 **Photosynthesis** is the process plants use to convert light energy into chemical energy (glucose).\n\n**Equation:** `6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂`\n\n- Happens inside **chloroplasts** using the green pigment **chlorophyll**.\n- Takes in carbon dioxide and water, producing glucose (food) and oxygen.",
        high:
          "🌱 **Photosynthesis** occurs in chloroplasts via two main stages:\n\n1. **Light-Dependent Reactions (Thylakoid membranes):** Chlorophyll absorbs photons, splits H₂O (releasing O₂), and generates ATP + NADPH.\n2. **Calvin Cycle (Stroma):** Uses ATP, NADPH, and CO₂ (via RuBisCO) to synthesize G3P / glucose.\n\n**Overall:** `6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂`",
      },
    },
    {
      keywords: ["newton", "laws of motion", "inertia", "force"],
      subject: "science",
      answer: {
        elementary:
          "🚀 **Newton's 3 Laws of Motion** explain how things move!\n1. **First Law:** Things stay still or keep moving unless a push or pull (force) changes them.\n2. **Second Law:** Heavier things need a stronger push to speed up (`F = m × a`).\n3. **Third Law:** Every push has an equal push back in the opposite direction (like a rocket blasting off!).",
        middle:
          "🚀 **Newton's Three Laws of Motion:**\n1. **Law of Inertia:** An object at rest stays at rest, and an object in motion stays in motion at constant velocity unless acted on by a net external force.\n2. **F = m × a:** Acceleration depends on net force and mass.\n3. **Action-Reaction:** For every action force, there is an equal and opposite reaction force.",
        high:
          "🚀 **Newton's Laws of Motion:**\n1. **Inertia:** Net force `ΣF = 0 ⇔ dv/dt = 0` in an inertial reference frame.\n2. **Dynamics:** `ΣF = m·a` (or more generally `ΣF = dp/dt`).\n3. **Interaction Pairs:** `F_AB = -F_BA` — forces always act on two different bodies simultaneously.",
      },
    },
    {
      keywords: ["pythagorean", "pythagoras", "right triangle", "hypotenuse"],
      subject: "math",
      answer: {
        elementary:
          "📐 The **Pythagorean Theorem** is a neat rule for right-angled triangles!\nIf the two shorter sides are `a` and `b`, and the longest side is `c`, then:\n`a² + b² = c²`\n\nFor example, if `a = 3` and `b = 4`, then `9 + 16 = 25`, so `c = 5`!",
        middle:
          "📐 **Pythagorean Theorem:**\nIn any right triangle with legs `a`, `b` and hypotenuse `c`:\n`a² + b² = c²`\n\n**Example:** Find `c` when `a = 6`, `b = 8`:\n1. `6² + 8² = 36 + 64 = 100`\n2. `c = √100 = 10`",
        high:
          "📐 **Pythagorean Theorem (`a² + b² = c²`):**\nRelates the legs `a, b` of a Euclidean right triangle to its hypotenuse `c`.\n\n- Solving for a leg: `a = √(c² - b²)`\n- Distance formula in 2D: `d = √((x₂ - x₁)² + (y₂ - y₁)²)`\n- Trigonometric identity: `sin²(θ) + cos²(θ) = 1`",
      },
    },
    {
      keywords: ["loop", "for loop", "while loop", "python"],
      subject: "coding",
      answer: {
        elementary:
          "💻 A **loop** tells a computer to repeat something without you typing it over and over!\n\n```python\nfor i in range(5):\n    print('Hello!')\n```\nThis prints `'Hello!'` 5 times in a row!",
        middle:
          "💻 **Loops in Python** repeat a block of code:\n- **`for` loop:** Best when you know how many times to repeat.\n```python\nfor num in range(1, 6):\n    print(num)\n```\n- **`while` loop:** Keeps running as long as a condition is `True`.\n```python\ncount = 3\nwhile count > 0:\n    print(count)\n    count -= 1\n```",
        high:
          "💻 **Iteration in Python (`for` vs `while`):**\n- **`for x in iterable:`** Iterates over sequences, ranges, generators (`O(n)` traversal).\n- **`while condition:`** Condition-controlled loop; remember to update loop state to avoid infinite loops.\n- Use `break` to exit early and `continue` to skip to the next iteration.",
      },
    },
    {
      keywords: ["study tip", "study better", "exam", "memorize", "focus", "procrastinat"],
      subject: "all",
      answer: {
        elementary:
          "🌟 **5 Awesome Study Superpowers:**\n1. **20-Minute Focus:** Study for 20 minutes, then take a 5-minute stretch break.\n2. **Teach It Out Loud:** Explain what you learned to a parent, friend, or even a stuffed toy!\n3. **Draw Pictures:** Sketch diagrams or doodles for science and history.\n4. **Quiz Yourself:** Try answering questions without peeking first.\n5. **Sleep Well:** Your brain saves memories while you sleep!",
        middle:
          "🌟 **5 Science-Backed Study Tips for Exams:**\n1. **Pomodoro Technique:** 25 min focused study + 5 min break.\n2. **Active Recall:** Close your book and write down everything you remember, then check gaps.\n3. **Spaced Repetition:** Review notes on Day 1, Day 3, and Day 7 instead of cramming.\n4. **Practice Problems:** Especially for math and science, solving problems beats just re-reading.\n5. **No-Phone Zone:** Put distracting notifications away during study blocks.",
        high:
          "🌟 **High-Efficiency Exam Strategy:**\n1. **Active Recall + Practice Tests:** Simulate exam conditions early to expose weak spots.\n2. **Spaced Repetition:** Use flashcards (Anki/Leitner) across multiple days.\n3. **Feynman Technique:** Explain complex concepts in plain language; wherever you stall, revisit the source.\n4. **Interleaving:** Mix problem types instead of blocking only one formula.\n5. **Prioritize Sleep:** Memory consolidation happens during REM & slow-wave sleep.",
      },
    },
    {
      keywords: ["essay", "thesis", "paragraph", "writing", "simile", "metaphor"],
      subject: "english",
      answer: {
        elementary:
          "📖 **How to Write a Great Paragraph (Hamburger Method!):**\n- 🍞 **Top Bun (Topic Sentence):** Tell the reader your main idea.\n- 🥬🧀🍖 **Fillings (Details):** Give 2–3 facts or examples.\n- 🍞 **Bottom Bun (Closing Sentence):** Wrap up your thought nicely!",
        middle:
          "📖 **Classic 5-Paragraph Essay Blueprint:**\n1. **Introduction:** Hook the reader + brief background + clear **Thesis Statement** (your main claim).\n2. **Body Paragraphs (1–3):** Start with a topic sentence, include evidence/quote, and explain why it matters.\n3. **Conclusion:** Restate your thesis in fresh words and leave a memorable final thought.",
        high:
          "📖 **Strong Academic Essay Tips:**\n- **Thesis Statement:** Make it specific, arguable, and clear (`Claim + Reasoning`).\n- **PEEL Body Paragraphs:** Point → Evidence → Explanation → Link back to thesis.\n- **Style:** Prefer active voice, vary sentence length, and check transitions between ideas.",
      },
    },
    {
      keywords: ["solar system", "planet", "planets", "space", "mars", "jupiter"],
      subject: "science",
      answer: {
        elementary:
          "🪐 **Our 8 Planets (from closest to the Sun):**\n**M**ercury, **V**enus, **E**arth, **M**ars, **J**upiter, **S**aturn, **U**ranus, **N**eptune!\n\nMemory trick: **M**y **V**ery **E**ducated **M**other **J**ust **S**erved **U**s **N**oodles!",
        middle:
          "🪐 **Solar System Quick Guide:**\n- **Inner Rocky Planets:** Mercury, Venus, Earth, Mars (small, solid surfaces).\n- **Outer Gas/Ice Giants:** Jupiter, Saturn (gas giants); Uranus, Neptune (ice giants).\n- Between Mars and Jupiter lies the **Asteroid Belt**.",
        high:
          "🪐 **Solar System Structure:**\n- **Terrestrial Planets (0.39–1.52 AU):** High density, silicate/metallic cores (Mercury–Mars).\n- **Jovian Planets (5.2–30 AU):** Gas giants (Jupiter, Saturn: H/He) & ice giants (Uranus, Neptune: H₂O/CH₄/NH₃ ices).\n- Beyond Neptune sits the **Kuiper Belt** (including Pluto) and the distant **Oort Cloud**.",
      },
    },
    {
      keywords: ["world war", "industrial revolution", "egypt", "renaissance", "history"],
      subject: "history",
      answer: {
        elementary:
          "🌍 **History Spotlight:** History is the story of how people lived, invented things, and shaped our world!\nTell me which era you're studying—like **Ancient Egypt**, the **Renaissance**, or **Space Exploration**—and we can explore it or take a quick quiz!",
        middle:
          "🌍 **Key Turning Points in World History:**\n- **Ancient Civilizations:** Mesopotamia, Egypt, Greece, Rome developed writing, law, and architecture.\n- **Renaissance (14th–17th c.):** Rebirth of art, science, and humanism in Europe.\n- **Industrial Revolution (18th–19th c.):** Steam power and factories transformed work and cities.\n\nAsk about a specific event or click **Start Quick Quiz** to test yourself!",
        high:
          "🌍 **Connecting Historical Themes:**\nWhen analyzing historical eras (e.g., Industrialization, WWI/WWII, Cold War), try the **CAUSE** framework:\n- **C**ontext (political, economic, social conditions)\n- **A**ctors & ideologies\n- **U**nderlying causes vs. immediate triggers\n- **S**hort-term & long-term consequences\n- **E**vidence from primary sources.",
      },
    },
  ];

  // ---------------- Geometry & Percent Helpers ----------------
  function tryGeometryOrPercent(lower, hintMode) {
    // Percentage: "25% of 80"
    const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/);
    if (pctMatch) {
      const pct = Number(pctMatch[1]);
      const base = Number(pctMatch[2]);
      const ans = Math.round(((pct / 100) * base) * 1e6) / 1e6;
      if (hintMode) {
        return {
          text: `💡 **Hint:** To find \`${pct}% of ${base}\`, convert \`${pct}%\` to a decimal by dividing by \`100\` (\`${pct / 100}\`), then multiply by \`${base}\`!`,
          mood: "encouraging",
        };
      }
      return {
        text: `**Finding ${pct}% of ${base}:**\n1. Convert percent to decimal: \`${pct} ÷ 100 = ${pct / 100}\`\n2. Multiply by ${base}: \`${pct / 100} × ${base} = ${ans}\`\n\n✅ **Answer:** \`${ans}\``,
        mood: "celebrating",
        xp: 10,
      };
    }

    // Area of circle: "area of circle radius 5"
    const circleMatch = lower.match(/area\s+of\s+(?:a\s+)?circle.*?(?:r|radius)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/);
    if (circleMatch) {
      const r = Number(circleMatch[1]);
      const area = Math.round(Math.PI * r * r * 100) / 100;
      return {
        text: `🔵 **Area of a Circle (r = ${r}):**\n1. Formula: \`A = π × r²\`\n2. Plug in \`r = ${r}\`: \`A ≈ 3.14159 × ${r}² = 3.14159 × ${r * r}\`\n\n✅ **Answer:** \`≈ ${area}\` square units`,
        mood: "celebrating",
        xp: 10,
      };
    }

    return null;
  }

  // ---------------- Quiz Picker ----------------
  function getQuiz(subject = "all", grade = "middle") {
    let pool = QUIZ_BANK;
    if (subject !== "all") {
      const bySub = pool.filter((q) => q.subject === subject);
      if (bySub.length) pool = bySub;
    }
    const byGrade = pool.filter((q) => q.grade === grade);
    const finalPool = byGrade.length ? byGrade : pool;
    const item = finalPool[Math.floor(Math.random() * finalPool.length)];
    return {
      text: `🎯 **Quick ${item.subject.toUpperCase()} Challenge!** Pick the best answer below:`,
      quiz: item,
      mood: "speaking",
    };
  }

  // ---------------- Optional Live Gemini API ----------------
  async function callGeminiAPI({ apiKey, prompt, subject, grade, hintMode, studentName }) {
    const gradeLabel =
      grade === "elementary"
        ? "Elementary school (Grades 1–5), using simple, friendly words and fun analogies"
        : grade === "high"
          ? "High school (Grades 9–12), using clear academic rigor and step-by-step explanations"
          : "Middle school (Grades 6–8), using clear, encouraging explanations";

    const systemInstruction = `You are Sparky, an enthusiastic, encouraging animated AI school tutor helping ${studentName || "a student"} (${gradeLabel}). Subject focus: ${subject}. ${
      hintMode
        ? "IMPORTANT: Hint Mode is ON. Do NOT give the final answer right away; give a clear guiding hint and ask the student to try the next step."
        : "Explain clearly step by step using short paragraphs or bullet points."
    } Keep responses safe, age-appropriate, and concise.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 600 },
      }),
    });

    if (!res.ok) {
      throw new Error(`API status ${res.status}`);
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) throw new Error("Empty API reply");
    return { text: reply, mood: "speaking", xp: 10 };
  }

  // ---------------- Main Reply Dispatcher ----------------
  async function generateReply(userText, options = {}) {
    const { subject = "all", grade = "middle", hintMode = false, apiKey = "", studentName = "Student" } = options;
    const trimmed = userText.trim();
    const lower = trimmed.toLowerCase();

    // 1. Quiz trigger works instantaneously in all modes
    if (/\b(quiz me|give me a quiz|start quiz|test me|quick quiz)\b/i.test(lower)) {
      return getQuiz(subject, grade);
    }

    // 2. If user provided a Gemini API key, try live AI first
    if (apiKey && apiKey.trim().length > 10) {
      try {
        return await callGeminiAPI({ apiKey: apiKey.trim(), prompt: trimmed, subject, grade, hintMode, studentName });
      } catch (err) {
        const fallback = generateLocalReply(trimmed, lower, { subject, grade, hintMode, studentName });
        fallback.text = `*(Live API couldn't be reached — using offline Sparky Tutor!)*\n\n${fallback.text}`;
        return fallback;
      }
    }

    // 3. Offline Local Tutor Engine
    return generateLocalReply(trimmed, lower, { subject, grade, hintMode, studentName });
  }

  function generateLocalReply(trimmed, lower, { subject, grade, hintMode, studentName }) {
    // Greetings
    if (/^(hi|hello|hey|good morning|good afternoon|yo|hiya)\b/i.test(lower)) {
      return {
        text: `Hey ${studentName}! 👋 I'm **Sparky**, your animated study buddy! Ask me to:\n- Solve math equations like \`2x + 5 = 15\` or \`25% of 80\`\n- Explain **Science, History, English, or Coding** topics\n- Start an interactive **Quick Quiz**!`,
        mood: "celebrating",
      };
    }

    // Linear equation solver (e.g. "solve 2x + 5 = 15")
    if (trimmed.includes("=") && /[a-zA-Z]/.test(trimmed)) {
      const solved = solveLinearEquation(trimmed, hintMode);
      if (solved) return solved;
    }

    // Geometry / Percentage helper
    const geoOrPct = tryGeometryOrPercent(lower, hintMode);
    if (geoOrPct) return geoOrPct;

    // Pure arithmetic expression (e.g. "what is (12 + 8) * 3?" or "45 * 6")
    const mathExtract = trimmed
      .replace(/what is|calculate|solve|evaluate|=|\?/gi, "")
      .trim();
    if (mathExtract && /^[0-9+\-*/().^\s×÷−]+$/.test(mathExtract) && /\d/.test(mathExtract)) {
      try {
        const val = evaluateMathExpression(mathExtract);
        if (val !== null) {
          if (hintMode) {
            return {
              text: `💡 **Hint Mode:** For \`${mathExtract}\`, remember **PEMDAS / BODMAS** (Parentheses, Exponents, Multiply/Divide left-to-right, Add/Subtract left-to-right). Try solving one piece at a time!`,
              mood: "encouraging",
            };
          }
          return {
            text: `🧮 **Calculation:** \`${mathExtract}\`\n\n✅ **Answer:** \`${val}\``,
            mood: "celebrating",
            xp: 10,
          };
        }
      } catch (e) {
        return { text: `Hmm, I noticed a math issue (${e.message}). Double-check dividing by zero or parentheses!`, mood: "encouraging" };
      }
    }

    // Knowledge base lookup
    for (const topic of KNOWLEDGE_TOPICS) {
      if (topic.keywords.some((kw) => lower.includes(kw))) {
        const text = topic.answer[grade] || topic.answer.middle;
        return {
          text: hintMode
            ? `💡 **Quick Hint First:** Think about the key parts of this concept before reading on:\n\n${text}`
            : text,
          mood: "speaking",
          xp: 10,
        };
      }
    }

    // Subject-aware helpful fallback
    const subjectHints = {
      math: "Try typing an equation like `3x - 7 = 14`, a calculation like `(18 + 6) / 4`, a percentage like `15% of 200`, or ask about the **Pythagorean theorem**!",
      science: "Ask me about **photosynthesis**, **Newton's laws**, or the **solar system**, or click **Start Quick Quiz**!",
      english: "Ask me how to structure an **essay**, what a **thesis statement** is, or test yourself with an English quiz!",
      history: "Ask about **Ancient Egypt**, the **Renaissance**, **Industrial Revolution**, or try a History quiz!",
      coding: "Ask me about **Python loops**, binary numbers, or click **Start Quick Quiz** for a coding challenge!",
      all: "Try asking me a math equation (`2x + 5 = 15`), a science topic (`Explain photosynthesis`), `Study tips`, or type **`Quiz me`**! *(Tip: you can also add a free Gemini API key in ⚙️ Settings to ask about anything at all!)*",
    };

    return {
      text: `Great curiosity, ${studentName}! 🤔 My built-in offline brain doesn't have a specific lesson saved for "${trimmed}" yet.\n\nHere's what I can do right away:\n${subjectHints[subject] || subjectHints.all}`,
      mood: "encouraging",
    };
  }

  return {
    generateReply,
    getQuiz,
    evaluateMathExpression,
  };
})();
