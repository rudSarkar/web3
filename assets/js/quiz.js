// Quiz module — initialized from chapter pages with embedded data
var Quiz = (function() {
  var questions = [];
  var chapterId = null;
  var current = 0;
  var answers = {};
  var finished = false;

  function getEl() { return document.getElementById('quiz-container'); }

  function start() {
    var el = getEl();
    if (!el) return;
    try { questions = JSON.parse(el.dataset.quiz || '[]'); }
    catch(e) { questions = []; }
    chapterId = parseInt(el.dataset.chapterId);
    current = 0; answers = {}; finished = false;
    // Check if quiz was previously completed
    var existingScore = window.getStoredQuizScore ? window.getStoredQuizScore(chapterId) : null;
    render();
  }

  function render() {
    var el = getEl();
    if (!el) return;

    if (finished) {
      var correct = Object.values(answers).filter(function(a) { return a.correct; }).length;
      var passed = correct >= 3;
      if (window.saveQuizScore) window.saveQuizScore(chapterId, correct);
      var nextChId = chapterId + 1;
      var nextLink = nextChId <= 6
        ? '<a href="/chapter-' + nextChId + '/" class="btn-primary">Next Chapter &rarr;</a>'
        : '<a href="/case-studies/" class="btn-primary">&#9760; View Case Studies</a>';
      el.innerHTML =
        '<div class="quiz-result">' +
        '<div class="quiz-score-big">' + correct + '/' + questions.length + '</div>' +
        '<div class="quiz-verdict ' + (passed ? 'pass' : 'fail') + '">' + (passed ? '&#x1F389; Passed!' : '&#x1F4AA; Keep Practicing') + '</div>' +
        '<p>' + (passed ? 'Great work! You have a solid grasp of this chapter.' : 'You need 3/5 to pass. Review the lessons and try again.') + '</p>' +
        '<div class="quiz-actions">' +
        '<button class="btn-secondary" onclick="Quiz.start()">&#x1F504; Try Again</button>' +
        nextLink +
        '</div>' +
        '</div>';
      return;
    }

    var q = questions[current];
    var answered = answers[current];
    var letters = ['A', 'B', 'C', 'D'];
    var pct = (current / questions.length) * 100;

    var optionsHtml = q.options.map(function(opt, i) {
      var cls = '';
      if (answered !== undefined) {
        if (i === q.correct) cls = 'correct';
        else if (i === answered.chosen) cls = 'wrong';
      }
      return '<button class="quiz-option ' + cls + ' ' + (answered !== undefined ? 'answered' : '') + '" ' +
             'onclick="Quiz.answer(' + i + ')" ' + (answered !== undefined ? 'disabled' : '') + '>' +
             '<span class="option-letter">' + letters[i] + '</span>' +
             '<span>' + opt + '</span>' +
             '</button>';
    }).join('');

    var explanationHtml = '';
    if (answered !== undefined) {
      var expClass = answered.correct ? 'correct-exp' : 'wrong-exp';
      var expLabel = answered.correct ? '&#x2705; Correct!' : '&#x274C; Incorrect.';
      explanationHtml =
        '<div class="quiz-explanation ' + expClass + '">' +
        '<strong>' + expLabel + '</strong> ' + q.explanation +
        '</div>' +
        '<button class="quiz-next-btn" onclick="Quiz.next()">' +
        (current < questions.length - 1 ? 'Next Question &rarr;' : 'See Results &rarr;') +
        '</button>';
    }

    el.innerHTML =
      '<div class="quiz-header-row">' +
      '<span>Question ' + (current + 1) + '/' + questions.length + '</span>' +
      '<div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:' + pct + '%"></div></div>' +
      '</div>' +
      '<div class="question-text">' + q.q + '</div>' +
      '<div class="quiz-options">' + optionsHtml + '</div>' +
      explanationHtml;
  }

  function answer(chosen) {
    if (answers[current] !== undefined) return;
    var q = questions[current];
    answers[current] = { chosen: chosen, correct: chosen === q.correct };
    render();
  }

  function next() {
    if (current < questions.length - 1) {
      current++;
    } else {
      finished = true;
    }
    render();
  }

  return { start: start, answer: answer, next: next };
})();

window.Quiz = Quiz;
