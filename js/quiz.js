/**
 * 练习与考核模块
 * 支持题型：single-choice / true-false / image-choice / match
 */

(function () {
  const practiceData = {
    mode: 'practice',
    questions: [
      {
        type: 'single-choice',
        question: '当归入药部位是哪里？',
        options: ['茎', '叶', '根', '果实'],
        answer: 2,
        explanation: '当归为伞形科植物当归的干燥根。'
      },
      {
        type: 'single-choice',
        question: '当归性状鉴定中，下面哪一项不是重点观察点？',
        options: ['形状', '颜色', '价格', '断面'],
        answer: 2,
        explanation: '价格不属于药材性状鉴定观察点，性状观察重点是形状、大小、色泽、表面、质地、断面。'
      },
      {
        type: 'true-false',
        question: '判断：只看颜色就能确定一株药材是不是当归。',
        answer: false,
        explanation: '不能只靠颜色判断。需要结合形状、表面纹理、断面等综合判断，并由老师或药典确认。'
      },
      {
        type: 'image-choice',
        question: '哪张图更可能是当归的断面？',
        options: [
          { text: 'A', image: 'assets/images/danggui-section-01.jpg' },
          { text: 'B', image: 'assets/images/danggui-whole-01.jpg' }
        ],
        answer: 0,
        explanation: '当归断面黄白色或淡黄棕色，皮部厚，可见裂隙及分泌腔。'
      },
      {
        type: 'match',
        question: '把左边的部位名称拖到右边对应的描述上。',
        pairs: [
          { key: '归头', value: '根头部，有明显环纹' },
          { key: '主根', value: '圆柱形，主体部分' },
          { key: '支根', value: '从主根分出的侧根' }
        ]
      }
    ]
  };

  const quizData = {
    mode: 'quiz',
    questions: [
      {
        type: 'single-choice',
        question: '当归的植物来源是？',
        options: ['伞形科', '豆科', '唇形科', '菊科'],
        answer: 0,
        explanation: '当归为伞形科植物当归 Angelica sinensis 的干燥根。'
      },
      {
        type: 'single-choice',
        question: '当归表面常见的颜色是？',
        options: ['鲜绿色', '黄棕色至棕褐色', '紫黑色', '纯白色'],
        answer: 1,
        explanation: '当归表面黄棕色至棕褐色。'
      },
      {
        type: 'single-choice',
        question: '当归断面最突出的特征之一是？',
        options: ['皮部厚，木部色淡', '全部是白色', '中心有黑色圆点', '质地坚硬如石'],
        answer: 0,
        explanation: '断面黄白色或淡黄棕色，皮部厚，木部色淡，形成层环黄棕色。'
      },
      {
        type: 'true-false',
        question: '判断：AI 生成的药材图片可以作为药材鉴定标准。',
        answer: false,
        explanation: 'AI 生成图只能做示意，不能作为真实药材鉴定标准。标准以药典和老师判断为准。'
      },
      {
        type: 'image-choice',
        question: '下图哪一张更符合当归整体形态？',
        options: [
          { text: 'A', image: 'assets/images/danggui-whole-01.jpg' },
          { text: 'B', image: 'assets/images/danggui-section-01.jpg' }
        ],
        answer: 0,
        explanation: '当归整体呈圆柱形，主根下部有支根。'
      },
      {
        type: 'single-choice',
        question: '下列哪项不属于当归性状鉴定的 6 个观察点？',
        options: ['形状', '大小', '产地', '质地'],
        answer: 2,
        explanation: '6 个观察点是形状、大小、色泽、表面、质地、断面。产地属于来源信息。'
      }
    ]
  };

  class QuizApp {
    constructor(container, data) {
      this.container = container;
      this.data = data;
      this.currentIndex = 0;
      this.answers = [];
      this.submitted = false;
      this.matches = {};
      this.init();
    }

    init() {
      this.renderQuestion();
    }

    renderQuestion() {
      const q = this.data.questions[this.currentIndex];
      const total = this.data.questions.length;

      let html = `
        <div class="quiz-header">
          <h3 class="quiz-title">${this.data.mode === 'practice' ? '练习' : '考核'}</h3>
          <span class="quiz-counter">${this.currentIndex + 1} / ${total}</span>
        </div>
        <div class="quiz-question">${this.renderQuestionText(q)}</div>
      `;

      if (q.type === 'single-choice') {
        html += this.renderSingleChoice(q);
      } else if (q.type === 'true-false') {
        html += this.renderTrueFalse(q);
      } else if (q.type === 'image-choice') {
        html += this.renderImageChoice(q);
      } else if (q.type === 'match') {
        html += this.renderMatch(q);
      }

      html += `<div class="quiz-feedback" id="quizFeedback" style="display:none;"></div>`;
      html += `<div class="quiz-actions" id="quizActions"></div>`;

      this.container.innerHTML = html;
      this.bindEvents(q);
    }

    renderQuestionText(q) {
      if (q.image) {
        return `${q.question}<br><img src="${q.image}" alt="题目配图">`;
      }
      return q.question;
    }

    renderSingleChoice(q) {
      return `<div class="quiz-options">
        ${q.options.map((opt, i) => `
          <div class="quiz-option" data-index="${i}">
            <span class="quiz-option-marker">${String.fromCharCode(65 + i)}</span>
            <span class="quiz-option-text">${opt}</span>
          </div>
        `).join('')}
      </div>`;
    }

    renderTrueFalse(q) {
      return `<div class="quiz-options">
        <div class="quiz-option" data-index="true">
          <span class="quiz-option-marker">T</span>
          <span class="quiz-option-text">正确</span>
        </div>
        <div class="quiz-option" data-index="false">
          <span class="quiz-option-marker">F</span>
          <span class="quiz-option-text">错误</span>
        </div>
      </div>`;
    }

    renderImageChoice(q) {
      return `<div class="quiz-options">
        ${q.options.map((opt, i) => `
          <div class="quiz-option" data-index="${i}">
            <span class="quiz-option-marker">${String.fromCharCode(65 + i)}</span>
            <img class="quiz-option-image" src="${opt.image}" alt="选项${opt.text}">
            <span class="quiz-option-text">${opt.text}</span>
          </div>
        `).join('')}
      </div>`;
    }

    renderMatch(q) {
      const keys = [...q.pairs].sort(() => Math.random() - 0.5);
      const values = [...q.pairs].sort(() => Math.random() - 0.5);
      return `
        <div class="quiz-match" id="matchArea">
          <div class="match-source">
            ${keys.map((p, i) => `
              <div class="match-item" draggable="true" data-key="${p.key}">${p.key}</div>
            `).join('')}
          </div>
          <div class="match-target">
            ${values.map((p, i) => `
              <div class="match-item" data-value="${p.value}">${p.value}</div>
            `).join('')}
          </div>
        </div>
      `;
    }

    bindEvents(q) {
      const options = this.container.querySelectorAll('.quiz-option');
      const feedbackEl = this.container.querySelector('#quizFeedback');
      const actionsEl = this.container.querySelector('#quizActions');

      if (q.type !== 'match') {
        options.forEach(opt => {
          opt.addEventListener('click', () => {
            if (this.submitted) return;
            options.forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
          });
        });
      } else {
        this.bindMatchEvents(q);
      }

      // 提交 / 下一题 按钮
      actionsEl.innerHTML = `<button class="btn btn-primary" id="quizNextBtn">提交</button>`;
      actionsEl.querySelector('#quizNextBtn').addEventListener('click', () => {
        if (!this.submitted) {
          this.submit(q, feedbackEl);
        } else {
          this.next();
        }
      });
    }

    bindMatchEvents(q) {
      const sources = this.container.querySelectorAll('.match-source .match-item');
      const targets = this.container.querySelectorAll('.match-target .match-item');

      sources.forEach(src => {
        src.addEventListener('dragstart', e => {
          e.dataTransfer.setData('text/plain', src.dataset.key);
          src.style.opacity = '0.5';
        });
        src.addEventListener('dragend', () => {
          src.style.opacity = '1';
        });
      });

      targets.forEach(target => {
        target.addEventListener('dragover', e => e.preventDefault());
        target.addEventListener('drop', e => {
          e.preventDefault();
          const key = e.dataTransfer.getData('text/plain');
          target.textContent = `${key} → ${target.dataset.value}`;
          target.dataset.dropped = key;
          target.classList.add('dropped');
          this.matches[target.dataset.value] = key;
        });
      });
    }

    submit(q, feedbackEl) {
      let selected = null;
      let isCorrect = false;

      if (q.type === 'match') {
        const pairs = q.pairs;
        const targets = this.container.querySelectorAll('.match-target .match-item');
        let correct = 0;
        targets.forEach(t => {
          const droppedKey = t.dataset.dropped;
          const expectedKey = pairs.find(p => p.value === t.dataset.value)?.key;
          if (droppedKey && droppedKey === expectedKey) correct++;
        });
        isCorrect = correct === pairs.length;
        selected = isCorrect;
      } else {
        const selectedEl = this.container.querySelector('.quiz-option.selected');
        if (!selectedEl) {
          alert('请先选择一个答案');
          return;
        }
        selected = selectedEl.dataset.index;
        if (q.type === 'true-false') {
          selected = selected === 'true';
          isCorrect = selected === q.answer;
        } else {
          selected = parseInt(selected, 10);
          isCorrect = selected === q.answer;
        }
      }

      this.submitted = true;
      this.answers.push({ question: q, selected, isCorrect });

      // 标记对错
      if (q.type !== 'match') {
        const options = this.container.querySelectorAll('.quiz-option');
        options.forEach(opt => {
          const idx = opt.dataset.index;
          let optValue;
          if (q.type === 'true-false') {
            optValue = idx === 'true';
          } else {
            optValue = parseInt(idx, 10);
          }
          if (optValue === q.answer) {
            opt.classList.add('correct');
          } else if (opt.classList.contains('selected')) {
            opt.classList.add('wrong');
          }
        });
      }

      feedbackEl.style.display = 'block';
      feedbackEl.className = `quiz-feedback ${isCorrect ? 'correct' : 'wrong'}`;
      feedbackEl.innerHTML = `
        <strong>${isCorrect ? '回答正确' : '回答错误'}</strong>
        <p>${q.explanation || ''}</p>
      `;

      const nextBtn = this.container.querySelector('#quizNextBtn');
      if (this.currentIndex < this.data.questions.length - 1) {
        nextBtn.textContent = '下一题';
      } else {
        nextBtn.textContent = '查看结果';
      }
    }

    next() {
      this.currentIndex++;
      this.submitted = false;
      if (this.currentIndex < this.data.questions.length) {
        this.renderQuestion();
      } else {
        this.showResult();
      }
    }

    showResult() {
      const total = this.data.questions.length;
      const correct = this.answers.filter(a => a.isCorrect).length;
      const score = Math.round((correct / total) * 100);

      let level = '';
      if (score >= 80) level = '已掌握';
      else if (score >= 60) level = '需要复习';
      else level = '易错点较多，建议重学';

      let mistakes = '';
      const wrongAnswers = this.answers.filter(a => !a.isCorrect);
      if (wrongAnswers.length > 0) {
        mistakes = `<div class="quiz-result-list">
          <strong>错题回顾：</strong>
          ${wrongAnswers.map((a, i) => `
            <div class="quiz-result-item">
              <span>${a.question.question}</span>
              <span style="color: var(--color-accent);">错</span>
            </div>
          `).join('')}
        </div>`;
      }

      this.container.innerHTML = `
        <div class="quiz-result">
          <div class="quiz-result-score">${score}<span style="font-size: 24px;">分</span></div>
          <div class="quiz-result-label">${level}</div>
          <p>答对 ${correct} / ${total} 题</p>
          ${mistakes}
          <button class="btn btn-primary" onclick="location.reload()">重新答题</button>
        </div>
      `;
    }
  }

  // 初始化练习和考核
  document.querySelectorAll('.quiz-app').forEach(app => {
    const mode = app.dataset.mode;
    const data = mode === 'quiz' ? quizData : practiceData;
    new QuizApp(app, data);
  });
})();
