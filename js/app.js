/*
      Stakes & Ladders — Single-file app
      - Questions stored in localStorage under key: 'sl_questions'
      - Configs in localStorage: 'sl_config'
    */

    const DEFAULT_QUESTIONS_KEY = 'sl_questions';
    const CONFIG_KEY = 'sl_config';

    // Sample starter question set (2 items) - fallback if sample_questions.json or localStorage fails
    const SAMPLE = [
      {
        id: genId(),
        q: 'I am the largest planet in our solar system. Who am I?',
        clues: [
          {text: 'I have a Great Red Spot', points: 15},
          {text: 'I am a gas giant', points: 10},
          {text: 'I am named after the king of the Roman gods', points: 5}
        ],
        answer: 'jupiter'
      },
      {
        id: genId(),
        q: 'I power most smartphones. Name the component.',
        clues: [
          {text: 'I store energy chemically', points: 15},
          {text: 'I can be Li-ion or LiPo', points: 10},
          {text: 'Im often measured in mAh', points: 5}
        ],
        answer: 'battery'
      }
    ];

    function genId() {
      return 'id_' + Math.random().toString(36).slice(2, 9);
    }

    function saveQuestions(arr) {
      localStorage.setItem(DEFAULT_QUESTIONS_KEY, JSON.stringify(arr));
    }

    function loadQuestions() {
      const raw = localStorage.getItem(DEFAULT_QUESTIONS_KEY);
      if (raw) {
        try {
          return JSON.parse(raw);
        } catch (e) {
          console.error('Failed to parse localStorage questions:', e);
        }
      }
      // Try to load sample_questions.json
      try {
        fetch('assets/sample_questions.json')
          .then(response => {
            if (!response.ok) throw new Error('Failed to fetch sample_questions.json');
            return response.json();
          })
          .then(data => {
            if (Array.isArray(data)) {
              data.forEach(it => {
                if (!it.id) it.id = genId();
                if (!it.clues) it.clues = [{text: '', points: 15}, {text: '', points: 10}, {text: '', points: 5}];
              });
              questions = data;
              saveQuestions(questions);
              renderManageList();
            }
          })
          .catch(e => {
            console.warn('Falling back to SAMPLE questions:', e);
            saveQuestions(SAMPLE);
            return SAMPLE.slice();
          });
      } catch (e) {
        console.warn('Fetch not available, using SAMPLE questions:', e);
        saveQuestions(SAMPLE);
        return SAMPLE.slice();
      }
      return SAMPLE.slice();
    }

    function saveConfig(cfg) {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    }

    function loadConfig() {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (!raw) return {minStake: 5, totalQuestions: 20};
      try {
        return JSON.parse(raw);
      } catch (e) {
        return {minStake: 5, totalQuestions: 20};
      }
    }

    // App state
    let questions = loadQuestions();
    let config = loadConfig();
    let currentIndex = 0;
    let score = 0;
    let stakes = {};
    let revealed = {};
    let timers = {};

    // DOM refs
    const quizArea = document.getElementById('quizArea');
    const manageArea = document.getElementById('manageArea');
    const manageBtn = document.getElementById('manageBtn');
    const startBtn = document.getElementById('startBtn');
    const scoreDisplay = document.getElementById('scoreDisplay');
    const totalQuestionsSelect = document.getElementById('totalQuestionsSelect');
    const minStakeInput = document.getElementById('minStakeInput');
    const questionsList = document.getElementById('questionsList');

    // init
    minStakeInput.value = config.minStake;
    totalQuestionsSelect.value = config.totalQuestions || 20;
    renderManageList();

    manageBtn.addEventListener('click', () => {
      manageArea.style.display = manageArea.style.display === 'none' ? 'block' : 'none';
      quizArea.style.display = 'none';
    });

    startBtn.addEventListener('click', () => {
      config.minStake = Math.max(1, parseInt(minStakeInput.value) || 5);
      config.totalQuestions = parseInt(totalQuestionsSelect.value) || 20;
      saveConfig(config);

      if (questions.length < config.totalQuestions) {
        const cloned = [];
        for (let i = 0; i < config.totalQuestions; i++) cloned.push(JSON.parse(JSON.stringify(questions[i % questions.length])));
        questions = cloned;
      } else if (questions.length > config.totalQuestions) {
        questions = questions.slice(0, config.totalQuestions);
      }

      currentIndex = 0;
      score = 100;
      stakes = {};
      revealed = {};
      timers = {};
      scoreDisplay.textContent = score;
      manageArea.style.display = 'none';
      quizArea.style.display = 'block';
      renderQuestion();
    });

    function startTimer(clueDiv, clueIdx, questionId, points) {
      if (timers[questionId]?.[clueIdx]) return; // Prevent multiple timers for same clue
      timers[questionId] = timers[questionId] || {};
      let timeLeft = 45;
      const timerDisplay = document.createElement('div');
      timerDisplay.className = 'small';
      timerDisplay.style.marginTop = '8px';
      timerDisplay.textContent = `Time left: ${timeLeft}s`;
      clueDiv.appendChild(timerDisplay);

      const timer = setInterval(() => {
        timeLeft--;
        timerDisplay.textContent = `Time left: ${timeLeft}s`;
        if (timeLeft <= 0) {
          clearInterval(timer);
          delete timers[questionId][clueIdx];
          const submitBtn = clueDiv.closest('.card').querySelector('#submitAnswer');
          if (submitBtn) submitBtn.disabled = true;
          revealed[questionId] = revealed[questionId] || new Set();
          if (!revealed[questionId].has(clueIdx)) {
            revealed[questionId].add(clueIdx);
            score -= points;
            scoreDisplay.textContent = score;
          }
        }
      }, 1000);
      timers[questionId][clueIdx] = timer;
    }

    function renderQuestion() {
      const Q = questions[currentIndex];
      quizArea.innerHTML = '';
      const header = document.createElement('div');
      header.className = 'row';
      header.innerHTML = `<div class="small">Question ${currentIndex + 1} / ${questions.length}</div><div class="space"></div><div class="small">Stakes placed: ${Object.keys(stakes).length}</div>`;
      quizArea.appendChild(header);

      const qbox = document.createElement('div');
      qbox.className = 'card';
      qbox.innerHTML = `<div style="margin-bottom:8px"><strong>Stake before seeing the question</strong></div>`;
      const stakeRow = document.createElement('div');
      stakeRow.className = 'row';
      const stakeInput = document.createElement('input');
      stakeInput.type = 'number';
      stakeInput.value = config.minStake;
      stakeInput.style.width = '110px';
      const stakeBtn = document.createElement('button');
      stakeBtn.textContent = 'Place Stake & Show Question';
      stakeRow.appendChild(stakeInput);
      stakeRow.appendChild(stakeBtn);
      qbox.appendChild(stakeRow);

      const questionDiv = document.createElement('div');
      questionDiv.style.display = 'none';
      questionDiv.style.marginTop = '12px';
      questionDiv.innerHTML = `<div style="font-weight:600;margin-bottom:8px">${escapeHtml(Q.q)}</div>`;

      const cluesWrap = document.createElement('div');
      Q.clues.forEach((c, idx) => {
        const cl = document.createElement('div');
        cl.className = 'clue';
        cl.innerHTML = `<div class='row'><div class='small'>Clue ${idx + 1} — ${c.points} pts</div><div class='space'></div><button class='ghost' data-idx='${idx}'>Reveal</button></div>`;
        const textDiv = document.createElement('div');
        textDiv.className = 'small';
        textDiv.style.display = 'none';
        textDiv.style.marginTop = '8px';
        textDiv.textContent = c.text;
        cl.appendChild(textDiv);
        cl.querySelector('button').addEventListener('click', () => {
          textDiv.style.display = 'block';
          revealed[Q.id] = revealed[Q.id] || new Set();
          if (!revealed[Q.id].has(idx)) {
            revealed[Q.id].add(idx);
            score -= c.points; // Deduct clue points from score
            scoreDisplay.textContent = score;
            startTimer(cl, idx, Q.id, c.points); // Start 45s timer
          }
          cl.className = 'clue revealed';
        });
        cluesWrap.appendChild(cl);
      });
      questionDiv.appendChild(cluesWrap);

      const ansRow = document.createElement('div');
      ansRow.style.marginTop = '12px';
      ansRow.innerHTML = `<input id='answerInput' placeholder='Type your answer here' style='width:60%'/><button id='submitAnswer'>Submit Answer</button>`;
      questionDiv.appendChild(ansRow);

      const nav = document.createElement('div');
      nav.className = 'row';
      nav.style.marginTop = '12px';
      const prevBtn = document.createElement('button');
      prevBtn.textContent = 'Previous';
      prevBtn.className = 'ghost';
      const nextBtn = document.createElement('button');
      nextBtn.textContent = 'Next';
      const finishBtn = document.createElement('button');
      finishBtn.textContent = 'Finish Round';
      finishBtn.className = 'danger ghost';
      nav.appendChild(prevBtn);
      nav.appendChild(nextBtn);
      nav.appendChild(finishBtn);

      questionDiv.appendChild(nav);
      qbox.appendChild(questionDiv);
      quizArea.appendChild(qbox);

      stakeBtn.addEventListener('click', () => {
        const stakeVal = Math.max(config.minStake, parseInt(stakeInput.value) || config.minStake);
        stakes[Q.id] = {stake: stakeVal, usedClues: new Set(), answered: false, correct: false};
        questionDiv.style.display = 'block';
        stakeInput.disabled = true;
        stakeBtn.disabled = true;
      });

      questionDiv.querySelector('#submitAnswer').addEventListener('click', () => {
        if (!stakes[Q.id]) {
          alert('You must place a stake before answering.');
          return;
        }
        const ans = questionDiv.querySelector('#answerInput').value.trim().toLowerCase();
        if (ans.length === 0) {
          alert('Answer cannot be empty.');
          return;
        }
        stakes[Q.id].answered = true;
        const used = Array.from(revealed[Q.id] || []);
        stakes[Q.id].usedClues = new Set(used);
        const cluePoints = used.reduce((s, i) => s + (Q.clues[i]?.points || 0),0);
        const stakeAmt = stakes[Q.id].stake;
        const correct = ans === (Q.answer || '').toLowerCase();
        stakes[Q.id].correct = correct;
        if (correct) {
          const gain = (stakeAmt * 2) - cluePoints; // Add doubled stake, subtract clue points
          score += gain;
          alert('Correct! You gained ' + (stakeAmt * 2) + ' points for the stake, but lost ' + cluePoints + ' for clues used. Net: ' + gain + ' points.');
        } else {
          score -= stakeAmt; // Deduct stake only, clue points already deducted on reveal
          alert('Incorrect. You lost ' + stakeAmt + ' points. The correct answer was: ' + Q.answer);
        }
        scoreDisplay.textContent = score;
        if (currentIndex < questions.length - 1) {
          currentIndex++;
          renderQuestion();
        } else {
          renderQuestion();
        }
      });

      prevBtn.addEventListener('click', () => {
        if (currentIndex > 0) {
          currentIndex--;
          renderQuestion();
        }
      });
      nextBtn.addEventListener('click', () => {
        if (currentIndex < questions.length - 1) {
          currentIndex++;
          renderQuestion();
        }
      });
      finishBtn.addEventListener('click', () => {
        const stakedCount = Object.keys(stakes).length;
        const required = Math.ceil(questions.length * 0.5);
        if (stakedCount < required) {
          alert('You must stake on at least 50% of questions. Currently staked: ' + stakedCount + '. Required: ' + required);
          return;
        }
        let correctCount = 0, wrongCount = 0, net = score;
        for (const id in stakes) {
          if (stakes[id].answered) {
            if (stakes[id].correct) correctCount++;
            else wrongCount++;
          }
        }
        alert('Round finished. Final score: ' + net + '\nCorrect: ' + correctCount + '\nIncorrect: ' + wrongCount + '\nStaked on: ' + stakedCount + '\n(You can continue to review questions.)');
      });
    }

    // Manage questions UI
    const newQuestionBtn = document.getElementById('newQuestionBtn');
    const importBtn = document.getElementById('importBtn');
    const exportBtn = document.getElementById('exportBtn');
    newQuestionBtn.addEventListener('click', () => {
      const q = { id: genId(), q: 'New question...', clues: [{text: 'Clue A', points: 15}, {text: 'Clue B', points: 10}, {text: 'Clue C', points: 5}], answer: '' };
      questions.unshift(q);
      saveQuestions(questions);
      renderManageList();
    });
    importBtn.addEventListener('click', () => {
      const txt = prompt('Paste questions JSON here (array of questions)');
      if (!txt) return;
      try {
        const arr = JSON.parse(txt);
        if (!Array.isArray(arr)) throw new Error('JSON must be an array');
        arr.forEach(it => {
          if (!it.id) it.id = genId();
          if (!it.clues) it.clues = [{text: '', points: 15}, {text: '', points: 10}, {text: '', points: 5}];
        });
        questions = arr;
        saveQuestions(questions);
        renderManageList();
        alert('Imported ' + arr.length + ' questions.');
      } catch (e) {
        alert('Invalid JSON: ' + e.message);
      }
    });
    exportBtn.addEventListener('click', () => {
      const data = JSON.stringify(questions, null, 2);
      const blob = new Blob([data], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'questions.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    function renderManageList() {
      questionsList.innerHTML = '';
      if (questions.length === 0) questionsList.innerHTML = '<div class="small">No questions yet</div>';
      questions.forEach((Q, idx) => {
        const row = document.createElement('div');
        row.className = 'card';
        const html = `
          <div style="display:flex;gap:12px;align-items:center">
            <div style='flex:1'>
              <input data-id='${Q.id}' class='qtext' value='${escapeHtmlAttr(Q.q)}' style='width:100%' />
              <div class='small'>Answer: <input data-aid='${Q.id}' class='ans' value='${escapeHtmlAttr(Q.answer || '')}' /></div>
            </div>
            <div style='width:160px'>
              <button data-save='${Q.id}'>Save</button>
              <button data-del='${Q.id}' class='ghost'>Delete</button>
            </div>
          </div>
          <div style='margin-top:8px'>
            ${Q.clues.map((c, i) => `<div style='display:flex;gap:8px;align-items:center;margin-top:6px'><input data-clue-text='${Q.id}_${i}' value='${escapeHtmlAttr(c.text)}' style='flex:1' /><input data-clue-points='${Q.id}_${i}' value='${c.points}' style='width:70px' /></div>`).join('')}
          </div>
        `;
        row.innerHTML = html;
        questionsList.appendChild(row);
      });

      questionsList.querySelectorAll('[data-save]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-save');
        const qInput = questionsList.querySelector(`input.qtext[data-id='${id}']`);
        const aInput = questionsList.querySelector(`input.ans[data-aid='${id}']`);
        const qObj = questions.find(x => x.id === id);
        if (qObj) {
          qObj.q = qInput.value;
          qObj.answer = aInput.value;
          qObj.clues.forEach((c, i) => {
            const t = questionsList.querySelector(`input[data-clue-text='${id}_${i}']`).value;
            const p = parseInt(questionsList.querySelector(`input[data-clue-points='${id}_${i}']`).value) || c.points;
            c.text = t;
            c.points = p;
          });
          saveQuestions(questions);
          renderManageList();
          alert('Saved');
        }
      }));

      questionsList.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del');
        if (!confirm('Delete this question?')) return;
        questions = questions.filter(q => q.id !== id);
        saveQuestions(questions);
        renderManageList();
      }));
    }

    function escapeHtml(s) {
      if (!s) return '';
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function escapeHtmlAttr(s) {
      if (!s) return '';
      return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    }

    // Load sample questions if localStorage is empty
    (function () {
      if (!localStorage.getItem(DEFAULT_QUESTIONS_KEY)) {
        try {
          fetch('assets/sample_questions.json')
            .then(response => {
              if (!response.ok) throw new Error('Failed to fetch sample_questions.json');
              return response.json();
            })
            .then(data => {
              if (Array.isArray(data)) {
                data.forEach(it => {
                  if (!it.id) it.id = genId();
                  if (!it.clues) it.clues = [{text: '', points: 15}, {text: '', points: 10}, {text: '', points: 5}];
                });
                saveQuestions(data);
                questions = data;
                renderManageList();
              }
            })
            .catch(e => {
              console.warn('Falling back to SAMPLE questions:', e);
              saveQuestions(SAMPLE);
              questions = SAMPLE.slice();
              renderManageList();
            });
        } catch (e) {
          console.warn('Fetch not available, using SAMPLE questions:', e);
          saveQuestions(SAMPLE);
          questions = SAMPLE.slice();
          renderManageList();
        }
      }
    })();
 