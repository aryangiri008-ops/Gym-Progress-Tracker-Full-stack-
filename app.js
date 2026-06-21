/* ============================================================
   IRONLOG — APP.JS
   Full gym tracking logic with LocalStorage persistence
   ============================================================ */

// ===== STATE =====
let state = {
  profile: null,
  workouts: [],
  measurements: [],
  goals: [],
  prs: [],
  nutrition: [],
  theme: 'dark'
};

// ===== QUOTES =====
const quotes = [
  "The only bad workout is the one that didn't happen.",
  "Strength does not come from the body. It comes from the will of the soul.",
  "Push yourself because no one else is going to do it for you.",
  "Success is usually the culmination of controlling failure.",
  "The last three or four reps is what makes the muscle grow.",
  "No pain, no gain. Shut up and train.",
  "Take care of your body. It's the only place you have to live.",
  "Discipline is doing what needs to be done, even when you don't want to.",
  "Your only limit is you.",
  "Train insane or remain the same.",
  "Fall in love with taking care of yourself — mind, body, and soul.",
  "Motivation gets you started. Habit keeps you going.",
];

// ===== BADGES =====
const badgeDefs = [
  { id: 'first_workout', label: 'First Workout', icon: '💪', check: (s) => s.workouts.length >= 1 },
  { id: 'ten_workouts', label: '10 Workouts', icon: '🔟', check: (s) => s.workouts.length >= 10 },
  { id: 'fifty_workouts', label: '50 Workouts', icon: '⚡', check: (s) => s.workouts.length >= 50 },
  { id: 'streak_7', label: '7-Day Streak', icon: '🔥', check: (s) => calcStreak(s.workouts) >= 7 },
  { id: 'streak_30', label: '30-Day Streak', icon: '🌟', check: (s) => calcStreak(s.workouts) >= 30 },
  { id: 'logged_weight', label: 'Weight Logged', icon: '⚖️', check: (s) => s.measurements.length >= 1 },
  { id: 'first_pr', label: 'First PR', icon: '🏆', check: (s) => s.prs.length >= 1 },
  { id: 'goal_set', label: 'Goal Setter', icon: '🎯', check: (s) => s.goals.length >= 1 },
];

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  setupTabs();
  setupDateDefaults();

  if (!state.profile) {
    showModal('setupModal');
  } else {
    renderAll();
  }
});

function loadState() {
  const saved = localStorage.getItem('ironlog_state');
  if (saved) {
    try { state = { ...state, ...JSON.parse(saved) }; } catch(e) {}
  }
  applyTheme(state.theme || 'dark');
}

function saveState() {
  localStorage.setItem('ironlog_state', JSON.stringify(state));
}

function renderAll() {
  renderDashboard();
  renderTodayExercises();
  renderMeasurementHistory();
  renderGoals();
  renderHistory();
  renderPRs();
  renderNutrition();
  renderCharts();
}

function setupDateDefaults() {
  const today = new Date().toISOString().split('T')[0];
  ['exDate','mDate','prDate','nDate','goalDate','editTargetDate'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });
}

// ===== TABS =====
function setupTabs() {
  const allTabs = document.querySelectorAll('.nav-tab, .mob-tab');
  allTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      switchTab(target);
    });
  });
}

function switchTab(target) {
  document.querySelectorAll('.nav-tab, .mob-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === target);
  });
  document.querySelectorAll('.tab-section').forEach(s => {
    s.classList.toggle('active', s.id === `tab-${target}`);
  });
  if (target === 'progress') setTimeout(renderCharts, 100);
}

// ===== PROFILE =====
function saveProfile() {
  const name = val('setupName');
  const age = val('setupAge');
  const gender = val('setupGender');
  const height = parseFloat(val('setupHeight'));
  const weight = parseFloat(val('setupWeight'));
  const goalWeight = parseFloat(val('setupGoalWeight'));
  const goal = val('setupGoal');
  const targetDate = val('setupTargetDate');

  if (!name || !age || !weight) { notify('Please fill in name, age, and weight.', 'error'); return; }

  state.profile = { name, age, gender, height, weight, goalWeight, goal, targetDate };
  if (weight) {
    state.measurements.push({
      date: new Date().toISOString().split('T')[0],
      weight, chest: '', waist: '', arms: '', thighs: ''
    });
  }
  saveState();
  hideModal('setupModal');
  renderAll();
  notify(`Welcome to IronLog, ${name}! 💪`, 'success');
}

function openProfile() {
  if (!state.profile) return;
  const p = state.profile;
  setVal('editName', p.name);
  setVal('editAge', p.age);
  setVal('editGender', p.gender);
  setVal('editHeight', p.height);
  setVal('editWeight', p.weight);
  setVal('editGoalWeight', p.goalWeight);
  setVal('editGoal', p.goal);
  setVal('editTargetDate', p.targetDate);
  showModal('profileModal');
}

function closeProfile() { hideModal('profileModal'); }

function saveEditProfile() {
  state.profile = {
    name: val('editName'),
    age: val('editAge'),
    gender: val('editGender'),
    height: parseFloat(val('editHeight')),
    weight: parseFloat(val('editWeight')),
    goalWeight: parseFloat(val('editGoalWeight')),
    goal: val('editGoal'),
    targetDate: val('editTargetDate')
  };
  saveState();
  closeProfile();
  renderAll();
  notify('Profile updated.', 'success');
}

function clearAllData() {
  if (!confirm('Are you sure? This will delete ALL your data permanently.')) return;
  localStorage.removeItem('ironlog_state');
  location.reload();
}

// ===== DASHBOARD =====
function renderDashboard() {
  if (!state.profile) return;
  const p = state.profile;

  // Greeting
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('dashGreeting').textContent = `${greet}, ${p.name}!`;
  document.getElementById('dashDate').textContent = new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });
  document.getElementById('headerAvatar').textContent = p.name[0].toUpperCase();

  // Current weight (latest measurement)
  const latestWeight = getLatestWeight();
  document.getElementById('dashWeight').textContent = latestWeight ? latestWeight.toFixed(1) : p.weight.toFixed(1);

  // Goal progress
  const prog = calcGoalProgress();
  document.getElementById('dashProgress').textContent = prog.toFixed(0) + '%';
  document.getElementById('dashProgressBar').style.width = Math.min(prog, 100) + '%';

  // Total workouts
  document.getElementById('dashWorkouts').textContent = state.workouts.length;

  // Streak
  const streak = calcStreak(state.workouts);
  document.getElementById('streakCount').textContent = streak;
  document.getElementById('dashDaysLeft').textContent = calcDaysLeft();

  // Quote
  const qIdx = new Date().getDate() % quotes.length;
  document.getElementById('dailyQuote').innerHTML = `"${quotes[qIdx]}"`;

  // Badges
  renderBadges();
}

function renderBadges() {
  const grid = document.getElementById('badgesGrid');
  grid.innerHTML = badgeDefs.map(b => {
    const earned = b.check(state);
    return `<div class="badge ${earned ? 'earned' : ''}">
      <span class="badge-icon">${b.icon}</span>
      <span class="badge-label">${b.label}</span>
    </div>`;
  }).join('');
}

function quickLogWeight() {
  const w = parseFloat(val('quickWeight'));
  if (!w) { notify('Enter a valid weight.', 'error'); return; }
  const today = new Date().toISOString().split('T')[0];
  state.measurements.push({ date: today, weight: w, chest:'', waist:'', arms:'', thighs:'' });
  if (state.profile) state.profile.weight = w;
  saveState();
  setVal('quickWeight', '');
  renderDashboard();
  renderMeasurementHistory();
  renderCharts();
  notify('Weight logged! ⚖️', 'success');
}

// ===== WORKOUTS =====
function logWorkout() {
  const name = val('exName');
  const category = val('exCategory');
  const sets = parseInt(val('exSets'));
  const reps = parseInt(val('exReps'));
  const weight = parseFloat(val('exWeight'));
  const duration = parseInt(val('exDuration'));
  const date = val('exDate');
  const notes = val('exNotes');

  if (!name || !sets || !reps) { notify('Fill in exercise, sets, and reps.', 'error'); return; }

  const entry = {
    id: Date.now(),
    name, category, sets, reps,
    weight: weight || 0, duration: duration || 0,
    date: date || new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' }),
    notes
  };

  state.workouts.push(entry);
  checkAutoPR(entry);
  saveState();
  clearInputs(['exName','exSets','exReps','exWeight','exDuration','exNotes']);
  renderTodayExercises();
  renderDashboard();
  renderHistory();
  notify(`${name} logged! 💪`, 'success');
}

function renderTodayExercises() {
  const today = new Date().toISOString().split('T')[0];
  const todayEx = state.workouts.filter(w => w.date === today);
  const container = document.getElementById('todayExercises');

  if (!todayEx.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🏋️</div><div>No exercises logged today yet. Get moving!</div></div>`;
    return;
  }

  container.innerHTML = todayEx.map(ex => `
    <div class="exercise-item">
      <span class="ex-category-badge cat-${ex.category.toLowerCase().replace(' ','-')}">${ex.category}</span>
      <div class="ex-info">
        <div class="ex-name">${ex.name}</div>
        <div class="ex-details">${ex.sets}×${ex.reps} ${ex.weight ? `@ ${ex.weight}kg` : ''} ${ex.duration ? `• ${ex.duration}min` : ''} ${ex.notes ? `• ${ex.notes}` : ''}</div>
      </div>
      <div class="ex-actions">
        <button class="btn-icon" onclick="openEditWorkout(${ex.id})" title="Edit">✏️</button>
        <button class="btn-icon" onclick="deleteWorkout(${ex.id})" title="Delete">🗑️</button>
      </div>
    </div>
  `).join('');
}

function deleteWorkout(id) {
  state.workouts = state.workouts.filter(w => w.id !== id);
  saveState();
  renderTodayExercises();
  renderHistory();
  renderDashboard();
  notify('Workout entry deleted.', 'success');
}

function openEditWorkout(id) {
  const ex = state.workouts.find(w => w.id === id);
  if (!ex) return;
  setVal('ewName', ex.name);
  setVal('ewCategory', ex.category);
  setVal('ewSets', ex.sets);
  setVal('ewReps', ex.reps);
  setVal('ewWeight', ex.weight);
  setVal('ewDuration', ex.duration);
  setVal('ewNotes', ex.notes);
  setVal('ewIndex', id);
  showModal('editWorkoutModal');
}

function closeEditWorkout() { hideModal('editWorkoutModal'); }

function saveEditWorkout() {
  const id = parseInt(val('ewIndex'));
  const idx = state.workouts.findIndex(w => w.id === id);
  if (idx === -1) return;
  state.workouts[idx] = {
    ...state.workouts[idx],
    name: val('ewName'),
    category: val('ewCategory'),
    sets: parseInt(val('ewSets')),
    reps: parseInt(val('ewReps')),
    weight: parseFloat(val('ewWeight')) || 0,
    duration: parseInt(val('ewDuration')) || 0,
    notes: val('ewNotes')
  };
  saveState();
  closeEditWorkout();
  renderTodayExercises();
  renderHistory();
  notify('Workout updated.', 'success');
}

// ===== MEASUREMENTS =====
function logMeasurement() {
  const weight = parseFloat(val('mWeight'));
  const chest = parseFloat(val('mChest')) || '';
  const waist = parseFloat(val('mWaist')) || '';
  const arms = parseFloat(val('mArms')) || '';
  const thighs = parseFloat(val('mThighs')) || '';
  const date = val('mDate') || new Date().toISOString().split('T')[0];

  if (!weight) { notify('At least enter your weight.', 'error'); return; }

  state.measurements.push({ date, weight, chest, waist, arms, thighs });
  if (state.profile) state.profile.weight = weight;
  saveState();
  clearInputs(['mWeight','mChest','mWaist','mArms','mThighs']);
  renderMeasurementHistory();
  renderDashboard();
  renderCharts();
  updateBMI(weight);
  notify('Measurements saved! 📏', 'success');
}

function updateBMI(weight) {
  if (!state.profile?.height) return;
  const h = state.profile.height / 100;
  const bmi = weight / (h * h);
  let status = '';
  if (bmi < 18.5) status = 'Underweight';
  else if (bmi < 25) status = 'Normal weight ✓';
  else if (bmi < 30) status = 'Overweight';
  else status = 'Obese';
  document.getElementById('bmiValue').textContent = bmi.toFixed(1);
  document.getElementById('bmiStatus').textContent = status;
}

function renderMeasurementHistory() {
  const container = document.getElementById('measurementHistory');
  const sorted = [...state.measurements].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 20);

  if (!sorted.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📏</div><div>No measurements yet.</div></div>`;
    return;
  }

  container.innerHTML = `<table class="meas-table">
    <thead><tr>
      <th>Date</th><th>Weight</th><th>Chest</th><th>Waist</th><th>Arms</th><th>Thighs</th>
    </tr></thead>
    <tbody>
      ${sorted.map(m => `<tr>
        <td>${formatDate(m.date)}</td>
        <td>${m.weight ? m.weight + ' kg' : '—'}</td>
        <td>${m.chest ? m.chest + ' cm' : '—'}</td>
        <td>${m.waist ? m.waist + ' cm' : '—'}</td>
        <td>${m.arms ? m.arms + ' cm' : '—'}</td>
        <td>${m.thighs ? m.thighs + ' cm' : '—'}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;

  // Update BMI with latest
  const latest = sorted[0];
  if (latest?.weight) updateBMI(latest.weight);
}

// ===== PROGRESS CHARTS =====
let charts = {};

function renderCharts() {
  renderWeightChart();
  renderStrengthChart();
  renderFrequencyChart();
  renderMonthlyChart();
}

function getChartDefaults() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
    textColor: isDark ? '#8b8fa8' : '#555c72'
  };
}

function destroyChart(key) {
  if (charts[key]) { charts[key].destroy(); delete charts[key]; }
}

function renderWeightChart() {
  destroyChart('weight');
  const ctx = document.getElementById('weightChart');
  if (!ctx) return;
  const data = [...state.measurements]
    .filter(m => m.weight)
    .sort((a,b) => a.date.localeCompare(b.date))
    .slice(-30);
  const { gridColor, textColor } = getChartDefaults();

  charts.weight = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(m => formatDateShort(m.date)),
      datasets: [{
        label: 'Weight (kg)',
        data: data.map(m => m.weight),
        borderColor: '#ff6b2b',
        backgroundColor: 'rgba(255,107,43,0.1)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#ff6b2b',
        pointRadius: 4
      }, state.profile?.goalWeight ? {
        label: 'Goal',
        data: data.map(() => state.profile.goalWeight),
        borderColor: '#22c55e',
        borderDash: [6,4],
        pointRadius: 0,
        fill: false,
        tension: 0
      } : null].filter(Boolean)
    },
    options: chartOptions(gridColor, textColor)
  });
}

function renderStrengthChart() {
  destroyChart('strength');
  const ctx = document.getElementById('strengthChart');
  if (!ctx) return;
  const { gridColor, textColor } = getChartDefaults();

  // Group total volume (sets*reps*weight) by date
  const byDate = {};
  state.workouts.forEach(w => {
    if (!byDate[w.date]) byDate[w.date] = 0;
    byDate[w.date] += (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
  });
  const dates = Object.keys(byDate).sort().slice(-20);

  charts.strength = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: dates.map(formatDateShort),
      datasets: [{
        label: 'Total Volume (kg)',
        data: dates.map(d => Math.round(byDate[d])),
        backgroundColor: 'rgba(255,107,43,0.7)',
        borderColor: '#ff6b2b',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: chartOptions(gridColor, textColor)
  });
}

function renderFrequencyChart() {
  destroyChart('frequency');
  const ctx = document.getElementById('frequencyChart');
  if (!ctx) return;
  const { gridColor, textColor } = getChartDefaults();

  // Count workouts by day of week
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const counts = new Array(7).fill(0);
  state.workouts.forEach(w => {
    const d = new Date(w.date + 'T00:00:00').getDay();
    counts[d]++;
  });

  charts.frequency = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        label: 'Workouts',
        data: counts,
        backgroundColor: counts.map((_, i) => i === new Date().getDay() ? '#ff6b2b' : 'rgba(255,107,43,0.35)'),
        borderRadius: 6
      }]
    },
    options: chartOptions(gridColor, textColor)
  });
}

function renderMonthlyChart() {
  destroyChart('monthly');
  const ctx = document.getElementById('monthlyChart');
  if (!ctx) return;
  const { gridColor, textColor } = getChartDefaults();

  // Workouts per month
  const monthly = {};
  state.workouts.forEach(w => {
    const key = w.date.substring(0, 7);
    monthly[key] = (monthly[key] || 0) + 1;
  });
  const keys = Object.keys(monthly).sort().slice(-12);

  charts.monthly = new Chart(ctx, {
    type: 'line',
    data: {
      labels: keys.map(k => {
        const [y,m] = k.split('-');
        return new Date(y,m-1).toLocaleString('en-US',{month:'short'}) + ' ' + y.slice(2);
      }),
      datasets: [{
        label: 'Sessions/month',
        data: keys.map(k => monthly[k]),
        borderColor: '#f0b429',
        backgroundColor: 'rgba(240,180,41,0.1)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#f0b429',
        pointRadius: 4
      }]
    },
    options: chartOptions(gridColor, textColor)
  });
}

function chartOptions(gridColor, textColor) {
  return {
    responsive: true,
    plugins: {
      legend: { labels: { color: textColor, font: { family: 'Space Grotesk' } } }
    },
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: textColor, font: { family: 'Space Grotesk', size: 11 } } },
      y: { grid: { color: gridColor }, ticks: { color: textColor, font: { family: 'Space Grotesk', size: 11 } } }
    }
  };
}

// ===== GOALS =====
function addGoal() {
  const title = val('goalTitle');
  const target = parseFloat(val('goalTarget'));
  const current = parseFloat(val('goalCurrent'));
  const unit = val('goalUnit');
  const date = val('goalDate');

  if (!title || !target) { notify('Add a title and target value.', 'error'); return; }

  state.goals.push({ id: Date.now(), title, target, current: current || 0, unit, date, created: new Date().toISOString() });
  saveState();
  clearInputs(['goalTitle','goalTarget','goalCurrent','goalUnit']);
  renderGoals();
  notify('Goal set! 🎯', 'success');
}

function renderGoals() {
  const container = document.getElementById('goalsList');
  if (!state.goals.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><div>No goals yet. Set your first one!</div></div>`;
    return;
  }
  container.innerHTML = state.goals.map(g => {
    const pct = Math.min((g.current / g.target) * 100, 100);
    const done = pct >= 100;
    const daysLeft = g.date ? Math.max(0, Math.ceil((new Date(g.date) - new Date()) / 86400000)) : null;
    return `<div class="goal-item ${done ? 'goal-complete' : ''}">
      <div class="goal-header">
        <span class="goal-title">${done ? '✅ ' : ''}${g.title}</span>
        <span class="goal-pct">${pct.toFixed(0)}%</span>
      </div>
      <div class="goal-progress-wrap"><div class="goal-progress-bar" style="width:${pct}%"></div></div>
      <div class="goal-meta">
        <span>${g.current} / ${g.target} ${g.unit}</span>
        ${daysLeft !== null ? `<span>${daysLeft} days left</span>` : ''}
      </div>
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        <input type="number" placeholder="Update current" id="goalUpdate_${g.id}" style="width:160px;padding:7px 10px;font-size:0.85rem">
        <button class="btn-ghost" onclick="updateGoalProgress(${g.id})">Update</button>
        <button class="btn-icon" onclick="deleteGoal(${g.id})">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

function updateGoalProgress(id) {
  const g = state.goals.find(g => g.id === id);
  if (!g) return;
  const newVal = parseFloat(document.getElementById(`goalUpdate_${id}`)?.value);
  if (isNaN(newVal)) { notify('Enter a valid number.', 'error'); return; }
  g.current = newVal;
  saveState();
  renderGoals();
  if (newVal >= g.target) notify(`🎉 Goal "${g.title}" completed!`, 'success');
  else notify('Goal progress updated.', 'success');
}

function deleteGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id);
  saveState();
  renderGoals();
}

// ===== HISTORY =====
function renderHistory() {
  const container = document.getElementById('historyList');
  const search = val('historySearch').toLowerCase();
  const category = val('historyCategory');

  let filtered = [...state.workouts].filter(w => {
    const matchSearch = !search || w.name.toLowerCase().includes(search);
    const matchCat = !category || w.category === category;
    return matchSearch && matchCat;
  }).sort((a,b) => b.date.localeCompare(a.date) || b.id - a.id);

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><div>No workouts found.</div></div>`;
    return;
  }

  // Group by date
  const grouped = {};
  filtered.forEach(w => {
    if (!grouped[w.date]) grouped[w.date] = [];
    grouped[w.date].push(w);
  });

  container.innerHTML = Object.keys(grouped).sort((a,b) => b.localeCompare(a)).map(date => `
    <div class="history-group">
      <div class="history-date">${formatDate(date)}</div>
      ${grouped[date].map(ex => `
        <div class="exercise-item" style="margin-bottom:8px">
          <span class="ex-category-badge cat-${ex.category.toLowerCase().replace(' ','-')}">${ex.category}</span>
          <div class="ex-info">
            <div class="ex-name">${ex.name}</div>
            <div class="ex-details">${ex.sets}×${ex.reps} ${ex.weight ? `@ ${ex.weight}kg` : ''} ${ex.duration ? `• ${ex.duration}min` : ''} ${ex.notes ? `• ${ex.notes}` : ''}</div>
          </div>
          <div class="ex-actions">
            <button class="btn-icon" onclick="openEditWorkout(${ex.id})">✏️</button>
            <button class="btn-icon" onclick="deleteWorkout(${ex.id})">🗑️</button>
          </div>
        </div>
      `).join('')}
    </div>
  `).join('');
}

// ===== PERSONAL RECORDS =====
function addPR() {
  const exercise = val('prExercise');
  const weight = parseFloat(val('prWeight'));
  const reps = parseInt(val('prReps')) || 1;
  const date = val('prDate') || new Date().toISOString().split('T')[0];

  if (!exercise || !weight) { notify('Enter exercise and weight.', 'error'); return; }

  // Check if existing PR for this exercise
  const existing = state.prs.find(p => p.exercise.toLowerCase() === exercise.toLowerCase());
  if (existing) {
    if (weight > existing.weight) {
      existing.weight = weight;
      existing.reps = reps;
      existing.date = date;
      notify(`New PR for ${exercise}! 🏆`, 'success');
    } else {
      notify(`Existing PR (${existing.weight}kg) is higher. Keep pushing!`, 'success');
      return;
    }
  } else {
    state.prs.push({ id: Date.now(), exercise, weight, reps, date });
    notify(`PR logged for ${exercise}! 🏆`, 'success');
  }

  saveState();
  clearInputs(['prExercise','prWeight','prReps']);
  renderPRs();
}

function checkAutoPR(entry) {
  if (!entry.weight) return;
  const existing = state.prs.find(p => p.exercise.toLowerCase() === entry.name.toLowerCase());
  if (!existing) {
    state.prs.push({ id: Date.now(), exercise: entry.name, weight: entry.weight, reps: entry.reps, date: entry.date });
    notify(`First PR recorded for ${entry.name}! 🏆`, 'success');
  } else if (entry.weight > existing.weight) {
    existing.weight = entry.weight;
    existing.reps = entry.reps;
    existing.date = entry.date;
    notify(`New PR for ${entry.name}! 🏆🔥`, 'success');
  }
}

function renderPRs() {
  const container = document.getElementById('prGrid');
  if (!state.prs.length) {
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🏆</div><div>No personal records yet. Start lifting!</div></div>`;
    return;
  }
  container.innerHTML = state.prs.sort((a,b) => b.weight - a.weight).map(pr => `
    <div class="pr-card">
      <div class="pr-exercise">${pr.exercise}</div>
      <div class="pr-weight">${pr.weight}</div>
      <div class="pr-unit">kg</div>
      <div class="pr-reps">${pr.reps} rep${pr.reps !== 1 ? 's' : ''}</div>
      <div class="pr-date">${formatDate(pr.date)}</div>
    </div>
  `).join('');
}

// ===== NUTRITION =====
function logNutrition() {
  const calories = parseInt(val('nCalories')) || 0;
  const protein = parseInt(val('nProtein')) || 0;
  const carbs = parseInt(val('nCarbs')) || 0;
  const fats = parseInt(val('nFats')) || 0;
  const water = parseInt(val('nWater')) || 0;
  const date = val('nDate') || new Date().toISOString().split('T')[0];

  if (!calories && !protein && !water) { notify('Enter at least one value.', 'error'); return; }

  state.nutrition.push({ id: Date.now(), date, calories, protein, carbs, fats, water });
  saveState();
  clearInputs(['nCalories','nProtein','nCarbs','nFats','nWater']);
  renderNutrition();
  notify('Nutrition logged! 🥗', 'success');
}

function renderNutrition() {
  const today = new Date().toISOString().split('T')[0];
  const todayLog = state.nutrition.filter(n => n.date === today);

  const totals = todayLog.reduce((acc, n) => ({
    calories: acc.calories + n.calories,
    protein: acc.protein + n.protein,
    carbs: acc.carbs + n.carbs,
    fats: acc.fats + n.fats,
    water: acc.water + n.water
  }), { calories: 0, protein: 0, carbs: 0, fats: 0, water: 0 });

  document.getElementById('nutritionRings').innerHTML = [
    { label: 'Calories', value: totals.calories, unit: 'kcal', color: '#ff6b2b' },
    { label: 'Protein', value: totals.protein, unit: 'g', color: '#3b82f6' },
    { label: 'Carbs', value: totals.carbs, unit: 'g', color: '#f0b429' },
    { label: 'Fats', value: totals.fats, unit: 'g', color: '#ef4444' },
    { label: 'Water', value: totals.water, unit: 'ml', color: '#22c55e' }
  ].map(r => `
    <div class="ring-card">
      <div class="ring-label">${r.label}</div>
      <div class="ring-value" style="color:${r.color}">${r.value}</div>
      <div class="ring-unit">${r.unit}</div>
    </div>
  `).join('');

  const histEl = document.getElementById('nutritionHistory');
  const sorted = [...state.nutrition].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 20);
  if (!sorted.length) {
    histEl.innerHTML = `<div class="empty-state"><div class="empty-icon">🥗</div><div>No nutrition logs yet.</div></div>`;
    return;
  }
  histEl.innerHTML = sorted.map(n => `
    <div class="exercise-item" style="margin-bottom:8px">
      <div class="ex-info">
        <div class="ex-name">${formatDate(n.date)}</div>
        <div class="ex-details">
          ${n.calories ? `🔥 ${n.calories} kcal` : ''}
          ${n.protein ? `• 🥩 ${n.protein}g protein` : ''}
          ${n.carbs ? `• 🍞 ${n.carbs}g carbs` : ''}
          ${n.fats ? `• 🥑 ${n.fats}g fats` : ''}
          ${n.water ? `• 💧 ${n.water}ml` : ''}
        </div>
      </div>
      <button class="btn-icon" onclick="deleteNutrition(${n.id})">🗑️</button>
    </div>
  `).join('');
}

function deleteNutrition(id) {
  state.nutrition = state.nutrition.filter(n => n.id !== id);
  saveState();
  renderNutrition();
}

// ===== HELPERS =====
function calcGoalProgress() {
  if (!state.profile) return 0;
  const { weight: startWeight, goalWeight } = state.profile;
  if (!goalWeight || !startWeight) return 0;
  const latestWeight = getLatestWeight() || startWeight;
  const total = Math.abs(startWeight - goalWeight);
  const done = Math.abs(startWeight - latestWeight);
  return total > 0 ? (done / total) * 100 : 0;
}

function getLatestWeight() {
  const withWeight = state.measurements.filter(m => m.weight);
  if (!withWeight.length) return null;
  return withWeight.sort((a,b) => b.date.localeCompare(a.date))[0].weight;
}

function calcStreak(workouts) {
  if (!workouts.length) return 0;
  const days = [...new Set(workouts.map(w => w.date))].sort().reverse();
  if (!days.length) return 0;
  let streak = 0;
  const today = new Date().toISOString().split('T')[0];
  let check = today;
  for (const day of days) {
    if (day === check) {
      streak++;
      const d = new Date(check);
      d.setDate(d.getDate() - 1);
      check = d.toISOString().split('T')[0];
    } else if (day < check) break;
  }
  return streak;
}

function calcDaysLeft() {
  if (!state.profile?.targetDate) return '—';
  const diff = Math.ceil((new Date(state.profile.targetDate) - new Date()) / 86400000);
  return diff > 0 ? diff : 0;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateShort(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function val(id) {
  return (document.getElementById(id)?.value || '').trim();
}

function setVal(id, v) {
  const el = document.getElementById(id);
  if (el) el.value = v ?? '';
}

function clearInputs(ids) {
  ids.forEach(id => setVal(id, ''));
}

// ===== MODALS =====
function showModal(id) { document.getElementById(id).classList.add('active'); }
function hideModal(id) { document.getElementById(id).classList.remove('active'); }

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && overlay.id !== 'setupModal') {
      overlay.classList.remove('active');
    }
  });
});

// ===== THEME =====
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  state.theme = next;
  saveState();
  setTimeout(renderCharts, 100);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.querySelector('.icon-btn[onclick="toggleTheme()"]');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

// ===== NOTIFICATION =====
function notify(msg, type = 'success') {
  const el = document.getElementById('notification');
  el.textContent = msg;
  el.className = `notification ${type} show`;
  setTimeout(() => el.classList.remove('show'), 3000);
}

// ===== EXPORT =====
function exportData() {
  const exportObj = {
    exportDate: new Date().toISOString(),
    profile: state.profile,
    workouts: state.workouts,
    measurements: state.measurements,
    goals: state.goals,
    personalRecords: state.prs,
    nutrition: state.nutrition
  };

  // CSV: workouts
  let csv = 'IRONLOG EXPORT\n\n';
  csv += 'WORKOUTS\nDate,Exercise,Category,Sets,Reps,Weight(kg),Duration(min),Notes\n';
  state.workouts.forEach(w => {
    csv += `${w.date},"${w.name}",${w.category},${w.sets},${w.reps},${w.weight},${w.duration},"${w.notes||''}"\n`;
  });
  csv += '\nMEASUREMENTS\nDate,Weight(kg),Chest(cm),Waist(cm),Arms(cm),Thighs(cm)\n';
  state.measurements.forEach(m => {
    csv += `${m.date},${m.weight},${m.chest||''},${m.waist||''},${m.arms||''},${m.thighs||''}\n`;
  });
  csv += '\nPERSONAL RECORDS\nExercise,Weight(kg),Reps,Date\n';
  state.prs.forEach(p => {
    csv += `"${p.exercise}",${p.weight},${p.reps},${p.date}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ironlog_export_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  notify('Data exported as CSV! ⬇️', 'success');
}