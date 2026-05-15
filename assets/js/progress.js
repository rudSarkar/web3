const STORAGE_KEY = 'web3bb_progress_v2';

function getProgress() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { completed: {}, quizScores: {} }; }
  catch (e) { return { completed: {}, quizScores: {} }; }
}

function saveProgress(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch(e) {}
}

// Total lesson count
var TOTAL_LESSONS = 52;

function updateHeaderProgress() {
  var p = getProgress();
  var done = Object.keys(p.completed).filter(function(k) { return p.completed[k]; }).length;
  var el = document.getElementById('header-progress');
  if (el) {
    el.style.display = 'flex';
    var textEl = document.getElementById('progress-text');
    if (textEl) textEl.textContent = done + '/' + TOTAL_LESSONS;
    var bar = document.getElementById('progress-bar-fill');
    if (bar) bar.style.width = (done / TOTAL_LESSONS * 100) + '%';
  }
}

function applyProgressToPage() {
  var p = getProgress();

  // Sidebar items
  document.querySelectorAll('.sidebar-lesson-item[data-lesson-id]').forEach(function(el) {
    var id = el.dataset.lessonId;
    if (p.completed[id]) el.classList.add('completed');
    else el.classList.remove('completed');
  });

  // Chapter page lesson cards — status indicators
  document.querySelectorAll('[data-status]').forEach(function(el) {
    var id = el.dataset.status;
    var card = el.closest('.lesson-card');
    if (p.completed[id]) {
      el.textContent = '✓';
      el.classList.add('done');
      if (card) {
        card.classList.add('completed');
        var numEl = card.querySelector('.lesson-card-num');
        if (numEl) {
          numEl.textContent = '✓';
          numEl.classList.add('completed');
        }
      }
    } else {
      el.textContent = '→';
      el.classList.remove('done');
      if (card) {
        card.classList.remove('completed');
        var numEl = card.querySelector('.lesson-card-num');
        if (numEl && numEl.classList.contains('completed')) {
          numEl.classList.remove('completed');
          // Restore lesson number from data attribute
          var num = card.dataset.lessonNum;
          if (num) numEl.textContent = num;
        }
      }
    }
  });

  // Complete button on lesson page
  var btn = document.querySelector('.mark-complete-btn[data-lesson-id]');
  if (btn) {
    var id = btn.dataset.lessonId;
    if (p.completed[id]) {
      btn.textContent = '✓ Completed';
      btn.classList.add('is-complete');
    } else {
      btn.textContent = 'Mark Complete';
      btn.classList.remove('is-complete');
    }
  }

  // Home page: chapter progress bars
  document.querySelectorAll('[data-chapter-progress]').forEach(function(el) {
    var lessonIds;
    try { lessonIds = JSON.parse(el.dataset.lessonIds || '[]'); }
    catch(e) { lessonIds = []; }
    var done = lessonIds.filter(function(id) { return p.completed[id]; }).length;
    var total = lessonIds.length;
    var pct = total > 0 ? Math.round(done / total * 100) : 0;
    var bar = el.querySelector('.chapter-progress-fill');
    var label = el.querySelector('.chapter-progress-done');
    var pctLabel = el.querySelector('.chapter-progress-pct');
    if (bar) bar.style.width = pct + '%';
    if (label) label.textContent = done;
    if (pctLabel) pctLabel.textContent = pct + '%';
    // Update CTA button text
    var cta = el.querySelector('.chapter-cta');
    if (cta) {
      if (done === 0) { cta.textContent = 'Start Chapter →'; cta.classList.remove('completed'); }
      else if (done < total) { cta.textContent = 'Continue →'; cta.classList.remove('completed'); }
      else { cta.textContent = 'Completed ✓'; cta.classList.add('completed'); }
    }
  });

  // Quiz score badges in sidebar
  document.querySelectorAll('.sidebar-quiz-btn[data-chapter-id]').forEach(function(el) {
    var chId = parseInt(el.dataset.chapterId);
    var score = p.quizScores && p.quizScores[chId];
    if (score !== undefined) {
      el.textContent = '📝 Quiz (' + score + '/5' + (score >= 3 ? ' ✓' : '') + ')';
    }
  });
}

window.toggleComplete = function(btn) {
  var id = btn.dataset.lessonId;
  var p = getProgress();
  p.completed[id] = !p.completed[id];
  saveProgress(p);
  applyProgressToPage();
  updateHeaderProgress();
};

// Save quiz score from quiz.js
window.saveQuizScore = function(chapterId, score) {
  var p = getProgress();
  if (!p.quizScores) p.quizScores = {};
  p.quizScores[chapterId] = score;
  saveProgress(p);
  applyProgressToPage();
};

window.getStoredQuizScore = function(chapterId) {
  var p = getProgress();
  return (p.quizScores && p.quizScores[chapterId] !== undefined) ? p.quizScores[chapterId] : null;
};

document.addEventListener('DOMContentLoaded', function() {
  var resetBtn = document.getElementById('reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', function() {
      if (confirm('Reset all progress? This cannot be undone.')) {
        saveProgress({ completed: {}, quizScores: {} });
        applyProgressToPage();
        updateHeaderProgress();
      }
    });
  }
  applyProgressToPage();
  updateHeaderProgress();
});
