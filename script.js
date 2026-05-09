/* =========================================================
   Mahmoud Hilal Smart Casio Calculator 2026
   Main JavaScript Logic
   ---------------------------------------------------------
   هذا الملف يحتوي على جميع وظائف المشروع الأساسية:
   1) إدارة الواجهة والتحميل وفتح/إغلاق الآلة
   2) الآلة الحاسبة العلمية + دعم لوحة المفاتيح
   3) السجل + النسخ + التصدير PDF
   4) الوظائف المتقدمة: معادلات، رسم، مصفوفات، مركبات، إحصاء، وحدات
   5) الأنظمة العددية مع شرح الخطوات
   6) التكامل والتفاضل + MathJax + الرسوم البيانية
   7) مساعد ذكي محلي + جلب معلومات عبر الإنترنت
   8) مولد أكواد Templates حسب الوصف
   9) الإعدادات والثيمات والصوت واللغة وLocalStorage
   ========================================================= */

'use strict';

/* =========================
   Global State
   ========================= */
const APP_STORAGE_KEYS = {
  history: 'mh_calc_history_v2026',
  settings: 'mh_calc_settings_v2026',
  chat: 'mh_calc_chat_v2026',
  lastResult: 'mh_calc_last_result_v2026'
};

const state = {
  expression: '',
  lastResult: localStorage.getItem(APP_STORAGE_KEYS.lastResult) || '0',
  history: JSON.parse(localStorage.getItem(APP_STORAGE_KEYS.history) || '[]'),
  chatMessages: JSON.parse(localStorage.getItem(APP_STORAGE_KEYS.chat) || '[]'),
  settings: {
    themeColor: '#00e5ff',
    soundEnabled: true,
    soundVolume: 0.4,
    fontSize: 16,
    language: 'ar'
  },
  charts: {
    functionChart: null,
    calculusChart: null
  },
  calculatorOpen: false,
  audioContext: null
};

/* =========================
   Helpers
   ========================= */
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function safeText(value) {
  return String(value ?? '').replace(/[<>]/g, '');
}

function saveStateChunk(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function setStorageValue(key, value) {
  localStorage.setItem(key, value);
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = 'history-item';
  toast.style.position = 'fixed';
  toast.style.left = '20px';
  toast.style.bottom = '20px';
  toast.style.zIndex = '99999';
  toast.style.minWidth = '240px';
  toast.style.maxWidth = '380px';
  toast.style.background = type === 'error'
    ? 'linear-gradient(135deg, rgba(255,77,109,0.22), rgba(80,8,24,0.9))'
    : type === 'success'
      ? 'linear-gradient(135deg, rgba(16,209,150,0.22), rgba(4,57,42,0.9))'
      : 'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(17,35,69,0.92))';
  toast.innerHTML = `<strong>${type === 'error' ? 'تنبيه' : type === 'success' ? 'نجاح' : 'معلومة'}</strong>${safeText(message)}`;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'all .35s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
  }, 2400);
  setTimeout(() => toast.remove(), 2900);
}

function updateScreen(message = 'Ready') {
  $('#calcExpression').textContent = state.expression || '0';
  $('#calcResult').textContent = state.lastResult || '0';
  $('#screenMessage').textContent = message;
}

function addToHistory(expression, result, source = 'Scientific') {
  const item = {
    expression,
    result,
    source,
    time: new Date().toLocaleString('ar-EG')
  };
  state.history.unshift(item);
  state.history = state.history.slice(0, 60);
  saveStateChunk(APP_STORAGE_KEYS.history, state.history);
  renderHistory();
}

function renderHistory() {
  const historyList = $('#historyList');
  historyList.innerHTML = '';

  if (!state.history.length) {
    historyList.innerHTML = `<div class="history-item"><strong>لا يوجد سجل حتى الآن</strong>ابدأ أي عملية حسابية ليظهر السجل هنا.</div>`;
    return;
  }

  state.history.forEach((item) => {
    const row = document.createElement('article');
    row.className = 'history-item';
    row.innerHTML = `
      <strong>${safeText(item.source)} • ${safeText(item.time)}</strong>
      <div dir="ltr">${safeText(item.expression)}</div>
      <div dir="ltr">= ${safeText(item.result)}</div>
    `;
    row.addEventListener('click', () => {
      state.expression = item.expression;
      state.lastResult = item.result;
      setStorageValue(APP_STORAGE_KEYS.lastResult, String(item.result));
      updateScreen('Loaded From History');
      showToast('تم تحميل العملية من السجل', 'success');
    });
    historyList.appendChild(row);
  });
}

function initAudio() {
  if (!window.AudioContext && !window.webkitAudioContext) return;
  if (!state.audioContext) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    state.audioContext = new Ctx();
  }
}

function playClickSound(freq = 540) {
  try {
    if (!state.settings.soundEnabled) return;
    initAudio();
    if (!state.audioContext) return;

    const ctx = state.audioContext;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.value = freq;
    gainNode.gain.value = state.settings.soundVolume * 0.08;

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start();
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    oscillator.stop(ctx.currentTime + 0.08);
  } catch (error) {
    console.warn('Audio error:', error);
  }
}

function debounce(fn, delay = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* =========================
   Settings / Theme / Language
   ========================= */
function loadSettings() {
  const saved = JSON.parse(localStorage.getItem(APP_STORAGE_KEYS.settings) || 'null');
  if (saved) {
    state.settings = { ...state.settings, ...saved };
  }
  applySettings();
}

function applyThemeColor(hex) {
  document.documentElement.style.setProperty('--accent', hex);
  const rgb = hexToRgb(hex) || { r: 0, g: 229, b: 255 };
  document.documentElement.style.setProperty('--accent-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
}

function applySettings() {
  applyThemeColor(state.settings.themeColor);
  document.documentElement.style.setProperty('--base-font-size', `${state.settings.fontSize}px`);

  $('#themeColorPicker').value = state.settings.themeColor;
  $('#soundVolumeRange').value = state.settings.soundVolume;
  $('#fontSizeRange').value = state.settings.fontSize;
  document.documentElement.lang = state.settings.language === 'ar' ? 'ar' : 'en';
  document.documentElement.dir = state.settings.language === 'ar' ? 'rtl' : 'ltr';
  applyLanguageTexts();
}

function saveSettings() {
  saveStateChunk(APP_STORAGE_KEYS.settings, state.settings);
  $('#settingsOutput').innerHTML = '<span class="text-success">تم حفظ الإعدادات بنجاح في LocalStorage.</span>';
  showToast('تم حفظ الإعدادات', 'success');
}

function resetSettings() {
  state.settings = {
    themeColor: '#00e5ff',
    soundEnabled: true,
    soundVolume: 0.4,
    fontSize: 16,
    language: 'ar'
  };
  applySettings();
  saveSettings();
}

function applyLanguageTexts() {
  const lang = state.settings.language;
  $$('[data-lang-ar]').forEach((node) => {
    node.textContent = lang === 'ar' ? node.dataset.langAr : node.dataset.langEn;
  });

  $('#screenModeLabel').textContent = lang === 'ar' ? 'الوضع العلمي' : 'Scientific Mode';
  $('#chatInput').placeholder = lang === 'ar' ? 'اكتب سؤالك هنا...' : 'Type your question here...';
}

function hexToRgb(hex) {
  const cleanHex = hex.replace('#', '');
  const matched = cleanHex.length === 3
    ? cleanHex.split('').map((c) => c + c).join('')
    : cleanHex;
  const num = parseInt(matched, 16);
  if (Number.isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

/* =========================
   Loading + Background
   ========================= */
function initLoadingScreen() {
  window.addEventListener('load', () => {
    setTimeout(() => {
      $('#loadingScreen').classList.add('hidden');
    }, 1650);
  });
}

function initParticles() {
  if (!window.particlesJS) return;
  window.particlesJS('particles-js', {
    particles: {
      number: { value: 52, density: { enable: true, value_area: 800 } },
      color: { value: ['#00e5ff', '#8b5cf6', '#ffffff'] },
      shape: { type: 'circle' },
      opacity: { value: 0.4, random: true },
      size: { value: 3, random: true },
      line_linked: { enable: true, distance: 140, color: '#00e5ff', opacity: 0.25, width: 1 },
      move: { enable: true, speed: 1.4, out_mode: 'bounce' }
    },
    interactivity: {
      detect_on: 'canvas',
      events: {
        onhover: { enable: true, mode: 'repulse' },
        onclick: { enable: true, mode: 'push' },
        resize: true
      }
    },
    retina_detect: true
  });
}

/* =========================
   Live Widgets
   ========================= */
function updateClockAndDate() {
  const now = new Date();
  $('#digitalClock').textContent = now.toLocaleTimeString(state.settings.language === 'ar' ? 'ar-EG' : 'en-US');
  $('#todayDate').textContent = now.toLocaleDateString(state.settings.language === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

async function initBattery() {
  const batteryEl = $('#batteryLevel');
  try {
    if (!navigator.getBattery) {
      batteryEl.textContent = 'N/A';
      return;
    }
    const battery = await navigator.getBattery();
    const refresh = () => {
      const value = Math.round(battery.level * 100);
      batteryEl.textContent = `${value}%${battery.charging ? ' ⚡' : ''}`;
    };
    refresh();
    battery.addEventListener('levelchange', refresh);
    battery.addEventListener('chargingchange', refresh);
  } catch {
    batteryEl.textContent = 'N/A';
  }
}

/* =========================
   Tabs + Device Open/Close
   ========================= */
function initTabs() {
  $$('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClickSound(620);
      $$('.tab-btn').forEach((b) => b.classList.remove('active'));
      $$('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`#tab-${btn.dataset.tab}`).classList.add('active');
      $('#screenModeLabel').textContent = btn.textContent.trim();
    });
  });
}

function toggleCalculatorPower() {
  state.calculatorOpen = !state.calculatorOpen;
  $('#calculatorDevice').classList.toggle('closed', !state.calculatorOpen);
  $('#screenMessage').textContent = state.calculatorOpen ? 'System Online' : 'Standby';
  playClickSound(state.calculatorOpen ? 760 : 240);
}

function toggleFullscreen() {
  const target = document.documentElement;
  if (!document.fullscreenElement) {
    target.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

/* =========================
   Scientific Calculator Core
   ========================= */
function normalizeExpression(expr) {
  let normalized = String(expr || '').trim();
  if (!normalized) return '';

  normalized = normalized
    .replace(/÷/g, '/')
    .replace(/×/g, '*')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/Ans/g, String(state.lastResult))
    .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)')
    .replace(/\bmod\(/g, 'mod(');

  return normalized;
}

function safeEvaluate(expression) {
  try {
    const expr = normalizeExpression(expression);
    if (!expr) throw new Error('يرجى إدخال تعبير صالح');

    const scope = {
      pi: Math.PI,
      e: Math.E,
      Ans: Number(state.lastResult) || 0,
      log10: (x) => math.log10(x),
      mod: (a, b) => a % b
    };

    const result = math.evaluate(expr, scope);
    if (typeof result === 'object' && result?.entries) {
      return math.format(result, { precision: 14 });
    }
    return math.format(result, { precision: 14 });
  } catch (error) {
    throw new Error(error.message || 'فشل في الحساب');
  }
}

function handleCalcInsert(value) {
  state.expression += value;
  updateScreen('Typing...');
}

function evaluateExpression() {
  try {
    const result = safeEvaluate(state.expression);
    state.lastResult = String(result);
    setStorageValue(APP_STORAGE_KEYS.lastResult, state.lastResult);
    updateScreen('Calculated Successfully');
    addToHistory(state.expression, state.lastResult, 'Scientific');
  } catch (error) {
    $('#calcResult').textContent = 'Error';
    $('#screenMessage').textContent = error.message;
    showToast(error.message, 'error');
  }
}

function handleCalcAction(action) {
  switch (action) {
    case 'clear':
      state.expression = '';
      state.lastResult = '0';
      setStorageValue(APP_STORAGE_KEYS.lastResult, '0');
      updateScreen('Cleared');
      break;
    case 'backspace':
      state.expression = state.expression.slice(0, -1);
      updateScreen('Deleted Last');
      break;
    case 'evaluate':
      evaluateExpression();
      break;
    case 'ans':
      state.expression += String(state.lastResult);
      updateScreen('Inserted Ans');
      break;
    case 'fraction':
      state.expression += '/';
      updateScreen('Fraction Inserted');
      break;
    default:
      break;
  }
}

function initScientificCalculator() {
  $('#calcKeyboard').addEventListener('click', (event) => {
    const btn = event.target.closest('.calc-btn');
    if (!btn) return;
    playClickSound(520);

    const insert = btn.dataset.insert;
    const action = btn.dataset.action;

    if (insert) handleCalcInsert(insert);
    if (action) handleCalcAction(action);
  });

  updateScreen('Ready');
}

/* =========================
   Keyboard Support
   ========================= */
function initKeyboardSupport() {
  document.addEventListener('keydown', (event) => {
    const activeTag = document.activeElement?.tagName?.toLowerCase();
    const isTypingField = ['input', 'textarea', 'select'].includes(activeTag);
    if (isTypingField && event.key !== 'Enter') return;

    const key = event.key;
    const allowed = '0123456789+-*/().%^';

    if (allowed.includes(key)) {
      handleCalcInsert(key);
      playClickSound(480);
    } else if (key === 'Enter') {
      event.preventDefault();
      evaluateExpression();
      playClickSound(760);
    } else if (key === 'Backspace' && !isTypingField) {
      handleCalcAction('backspace');
      playClickSound(340);
    } else if (key.toLowerCase() === 'c' && event.ctrlKey) {
      copyToClipboard(state.lastResult);
    }
  });
}

/* =========================
   Copy / PDF / Clear History
   ========================= */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(String(text));
    showToast('تم نسخ النص بنجاح', 'success');
  } catch {
    showToast('تعذر النسخ في هذا المتصفح', 'error');
  }
}

function exportHistoryToPDF() {
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFont('helvetica');
    doc.setFontSize(16);
    doc.text('Mahmoud Hilal Smart Casio Calculator 2026', 14, 18);
    doc.setFontSize(12);

    let y = 30;
    state.history.slice(0, 20).forEach((item, index) => {
      const line = `${index + 1}. [${item.source}] ${item.expression} = ${item.result}`;
      doc.text(line.slice(0, 180), 14, y);
      y += 8;
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
    });

    if (!state.history.length) {
      doc.text('No history available yet.', 14, 30);
    }

    doc.save('Mahmoud-Hilal-Calculator-History.pdf');
    showToast('تم تصدير PDF بنجاح', 'success');
  } catch (error) {
    console.error(error);
    showToast('فشل في تصدير PDF', 'error');
  }
}

/* =========================
   Advanced Tools
   ========================= */
function solveEquation() {
  const input = $('#equationInput').value.trim();
  const output = $('#equationOutput');

  try {
    if (!input.includes('=')) throw new Error('أدخل معادلة تحتوي على =');
    const [left, right] = input.split('=').map((v) => v.trim());
    const equation = `${left}-(${right})`;
    const solutions = nerdamer.solveEquations(`${equation}=0`);

    let resultText = '';
    if (Array.isArray(solutions) && solutions.length) {
      resultText = solutions.map((sol) => Array.isArray(sol) ? `${sol[0]} = ${sol[1]}` : String(sol)).join('<br>');
    } else {
      const fallback = nerdamer(`solve(${equation}, x)`).toString();
      resultText = fallback;
    }

    output.innerHTML = `<strong>الحل:</strong><br>${resultText}`;
    addToHistory(input, resultText.replace(/<br>/g, ' | '), 'Equation Solver');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message || 'تعذر حل المعادلة')}</span>`;
  }
}

function plotFunction(canvasId, fnExpression, minX, maxX, label = 'f(x)') {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext('2d');
  const points = [];
  const step = (maxX - minX) / 100;

  for (let x = minX; x <= maxX; x += step) {
    try {
      const y = math.evaluate(normalizeExpression(fnExpression), { x });
      if (Number.isFinite(y)) points.push({ x, y });
    } catch {
      // تجاهل النقاط غير الصالحة
    }
  }

  const existingChart = canvasId === 'functionChart' ? state.charts.functionChart : state.charts.calculusChart;
  existingChart?.destroy();

  const chart = new Chart(ctx, {
    type: 'line',
    data: {
      datasets: [{
        label,
        data: points,
        parsing: false,
        borderColor: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
        backgroundColor: 'rgba(0, 229, 255, 0.18)',
        borderWidth: 2.5,
        tension: 0.2,
        pointRadius: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#eef6ff' } } },
      scales: {
        x: { ticks: { color: '#b8c4d8' }, grid: { color: 'rgba(255,255,255,0.06)' } },
        y: { ticks: { color: '#b8c4d8' }, grid: { color: 'rgba(255,255,255,0.06)' } }
      }
    }
  });

  if (canvasId === 'functionChart') state.charts.functionChart = chart;
  else state.charts.calculusChart = chart;
}

function handlePlotFunction() {
  try {
    const expr = $('#plotFunctionInput').value.trim();
    const minX = parseFloat($('#plotMinX').value);
    const maxX = parseFloat($('#plotMaxX').value);
    if (!expr) throw new Error('أدخل دالة للرسم');
    if (!Number.isFinite(minX) || !Number.isFinite(maxX) || minX >= maxX) throw new Error('نطاق X غير صالح');
    plotFunction('functionChart', expr, minX, maxX, `f(x) = ${expr}`);
    $('#plotOutput').innerHTML = `<span class="text-success">تم رسم الدالة بنجاح على المجال [${minX}, ${maxX}]</span>`;
  } catch (error) {
    $('#plotOutput').innerHTML = `<span class="text-danger">${safeText(error.message)}</span>`;
  }
}

function parseMatrixInput(text) {
  return text
    .trim()
    .split(';')
    .map((row) => row.split(',').map((value) => Number(value.trim())));
}

function handleMatrixAction(type) {
  const input = $('#matrixInput').value.trim();
  const output = $('#matrixOutput');

  try {
    if (!input) throw new Error('أدخل المصفوفة أولًا');
    const matrix = parseMatrixInput(input);
    let result;
    let title = '';

    switch (type) {
      case 'det':
        result = math.det(matrix);
        title = 'Determinant';
        break;
      case 'inv':
        result = math.inv(matrix);
        title = 'Inverse';
        break;
      case 'transpose':
        result = math.transpose(matrix);
        title = 'Transpose';
        break;
      default:
        throw new Error('عملية غير معروفة');
    }

    output.innerHTML = `<strong>${title}:</strong><br><pre>${safeText(JSON.stringify(result, null, 2))}</pre>`;
    addToHistory(`${title}(${input})`, JSON.stringify(result), 'Matrix');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message || 'فشلت عملية المصفوفة')}</span>`;
  }
}

function analyzeComplexNumber() {
  const input = $('#complexInput').value.trim().replace(/i/g, 'i');
  const output = $('#complexOutput');

  try {
    if (!input) throw new Error('أدخل عددًا مركبًا');
    const z = math.complex(input);
    const abs = math.abs(z);
    const arg = math.arg(z);
    output.innerHTML = `
      <strong>الصيغة الجبرية:</strong> ${safeText(z.toString())}<br>
      <strong>الجزء الحقيقي:</strong> ${z.re}<br>
      <strong>الجزء التخيلي:</strong> ${z.im}<br>
      <strong>المقدار:</strong> ${abs}<br>
      <strong>الزاوية (rad):</strong> ${arg}
    `;
    addToHistory(input, z.toString(), 'Complex');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message || 'صيغة غير صحيحة')}</span>`;
  }
}

function analyzeStats() {
  const input = $('#statsInput').value.trim();
  const output = $('#statsOutput');

  try {
    const values = input.split(',').map((v) => Number(v.trim())).filter((n) => Number.isFinite(n));
    if (values.length < 2) throw new Error('أدخل على الأقل قيمتين صالحَتين');

    const mean = math.mean(values);
    const median = math.median(values);
    const min = math.min(values);
    const max = math.max(values);
    const variance = math.variance(values);
    const std = math.std(values);

    output.innerHTML = `
      <strong>Count:</strong> ${values.length}<br>
      <strong>Mean:</strong> ${mean}<br>
      <strong>Median:</strong> ${median}<br>
      <strong>Min:</strong> ${min}<br>
      <strong>Max:</strong> ${max}<br>
      <strong>Variance:</strong> ${variance}<br>
      <strong>Standard Deviation:</strong> ${std}
    `;
    addToHistory(input, `mean=${mean}, median=${median}`, 'Statistics');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message)}</span>`;
  }
}

function convertUnit() {
  const value = $('#unitValueInput').value.trim();
  const from = $('#unitFromInput').value.trim();
  const to = $('#unitToInput').value.trim();
  const output = $('#unitOutput');

  try {
    if (!value || !from || !to) throw new Error('أدخل القيمة ووحدتي التحويل');
    const result = math.unit(`${value} ${from}`).to(to);
    output.innerHTML = `<strong>النتيجة:</strong> ${safeText(result.toString())}`;
    addToHistory(`${value} ${from} -> ${to}`, result.toString(), 'Unit Conversion');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message || 'تحويل غير صالح')}</span>`;
  }
}

/* =========================
   Number Systems
   ========================= */
function baseLabel(base) {
  return ({ 2: 'Binary', 8: 'Octal', 10: 'Decimal', 16: 'Hexadecimal' }[base] || `Base ${base}`);
}

function parseBigIntFromBase(value, base) {
  const clean = value.trim().toUpperCase();
  if (!clean) throw new Error('أدخل قيمة صالحة');
  const digits = '0123456789ABCDEF';
  let result = 0n;
  for (const ch of clean) {
    const digit = BigInt(digits.indexOf(ch));
    if (digit < 0n || digit >= BigInt(base)) throw new Error(`الرقم ${ch} غير صالح للنظام ${base}`);
    result = result * BigInt(base) + digit;
  }
  return result;
}

function convertBigIntToBase(number, base) {
  return number.toString(base).toUpperCase();
}

function convertBaseWithSteps() {
  const value = $('#baseValueInput').value.trim();
  const from = Number($('#baseFromSelect').value);
  const to = Number($('#baseToSelect').value);
  const output = $('#baseConvertOutput');

  try {
    const decimalValue = parseBigIntFromBase(value, from);
    const converted = convertBigIntToBase(decimalValue, to);
    output.innerHTML = `
      <strong>النتيجة:</strong> ${safeText(converted)}<br><br>
      <strong>شرح الخطوات:</strong><br>
      1) تم تفسير القيمة <span dir="ltr">${safeText(value)}</span> على أنها من نظام ${baseLabel(from)}.<br>
      2) تم تحويلها أولًا إلى Decimal: <span dir="ltr">${decimalValue.toString()}</span><br>
      3) ثم إعادة تمثيلها في نظام ${baseLabel(to)} لتصبح: <span dir="ltr">${safeText(converted)}</span>
    `;
    addToHistory(`${value} [${baseLabel(from)} -> ${baseLabel(to)}]`, converted, 'Number Systems');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message)}</span>`;
  }
}

function operateBaseNumbers() {
  const a = $('#baseOperand1').value.trim();
  const b = $('#baseOperand2').value.trim();
  const op = $('#baseOperationSelect').value;
  const base = Number($('#baseCalcSystemSelect').value);
  const output = $('#baseOperationOutput');

  try {
    const A = parseBigIntFromBase(a, base);
    const B = parseBigIntFromBase(b, base);
    let resultDecimal;
    let sign = '';

    switch (op) {
      case 'add': resultDecimal = A + B; sign = '+'; break;
      case 'sub': resultDecimal = A - B; sign = '-'; break;
      case 'mul': resultDecimal = A * B; sign = '×'; break;
      case 'div':
        if (B === 0n) throw new Error('لا يمكن القسمة على صفر');
        resultDecimal = A / B; sign = '÷';
        break;
      default:
        throw new Error('عملية غير معروفة');
    }

    const resultInBase = convertBigIntToBase(resultDecimal, base);
    output.innerHTML = `
      <strong>الناتج:</strong> <span dir="ltr">${safeText(resultInBase)}</span><br><br>
      <strong>التفاصيل:</strong><br>
      • ${safeText(a)} = ${A.toString()} بالعشري<br>
      • ${safeText(b)} = ${B.toString()} بالعشري<br>
      • العملية: ${A.toString()} ${sign} ${B.toString()} = ${resultDecimal.toString()}<br>
      • ثم تحويل الناتج مرة أخرى إلى ${baseLabel(base)} = <span dir="ltr">${safeText(resultInBase)}</span>
    `;
    addToHistory(`${a} ${sign} ${b} [Base ${base}]`, resultInBase, 'Base Operation');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message)}</span>`;
  }
}

/* =========================
   Calculus Engine
   ========================= */
function buildCalculusExplanation(mode, expr, variable, lower, upper) {
  const explanations = [];
  explanations.push(`المسألة المدخلة: ${expr}`);

  if (mode === 'derivative') {
    explanations.push('الطريقة 1: استخدام قواعد الاشتقاق الأساسية مثل قاعدة القوة وقاعدة السلسلة عند الحاجة.');
    if (/sin|cos|tan/.test(expr)) explanations.push('الطريقة 2: تحليل الدالة كمركبة مثلثية وتطبيق قاعدة السلسلة على الجزء الداخلي.');
    if (/\^/.test(expr)) explanations.push('تم التعرف على أسس؛ لذلك يتم تطبيق قاعدة القوة أو إعادة كتابة التعبير لتبسيط الاشتقاق.');
  }

  if (mode === 'integral' || mode === 'definite' || mode === 'improper') {
    explanations.push('الطريقة 1: محاولة التكامل الرمزي المباشر.');
    if (/x\*|\*x|x\^\d+\*sin|x\^\d+\*cos/.test(expr)) explanations.push('الطريقة 2: التعبير يوحي بإمكانية استخدام Integration by Parts.');
    if (/\//.test(expr) || /1\//.test(expr)) explanations.push('الطريقة 3: وجود كسر قد يوحي باستخدام Partial Fractions أو Substitution حسب الشكل.');
    if (/sin|cos|tan/.test(expr)) explanations.push('الطريقة 4: لأن التعبير يحتوي على دوال مثلثية، فقد تنجح Trigonometric Integrals أو Substitution.');
    if (mode !== 'integral') explanations.push(`تم استخدام الحدود: من ${lower || '?'} إلى ${upper || '?'}`);
  }

  if (mode === 'differential') {
    explanations.push('تم تحليل الإدخال باعتباره Differential Equation بشكل رمزي أولي.');
    explanations.push('إذا كانت المعادلة من النوع القابل للفصل أو الخطي البسيط، فسيتم إظهار صورة حل رمزية عند الإمكان.');
  }

  return explanations.map((line, index) => `${index + 1}) ${line}`).join('<br>');
}

function renderMathExpression() {
  const expr = $('#calculusExpressionInput').value.trim();
  const variable = $('#calculusVariableInput').value.trim() || 'x';
  const container = $('#calculusRenderedMath');
  if (!expr) {
    container.innerHTML = '<span class="text-warning">أدخل التعبير الرياضي أولًا.</span>';
    return;
  }

  container.innerHTML = `$$${expr.replaceAll(variable, variable)}$$`;
  if (window.MathJax?.typesetPromise) {
    window.MathJax.typesetPromise([container]).catch(console.error);
  }
}

function solveCalculus() {
  const mode = $('#calculusModeSelect').value;
  const variable = ($('#calculusVariableInput').value.trim() || 'x').replace(/[^a-zA-Z]/g, '') || 'x';
  const expr = $('#calculusExpressionInput').value.trim();
  const lower = $('#lowerBoundInput').value.trim();
  const upper = $('#upperBoundInput').value.trim();
  const output = $('#calculusOutput');

  try {
    if (!expr) throw new Error('أدخل التعبير الرياضي أولًا');
    let result = '';
    let latex = '';

    if (mode === 'derivative') {
      result = nerdamer.diff(expr, variable).toString();
      latex = `\\frac{d}{d${variable}}\left(${expr}\right) = ${result}`;
    } else if (mode === 'integral') {
      result = nerdamer.integrate(expr, variable).toString();
      latex = `\\int ${expr} \, d${variable} = ${result} + C`;
    } else if (mode === 'definite') {
      if (!lower || !upper) throw new Error('أدخل حدود التكامل المحدد');
      const symbolic = nerdamer.integrate(expr, variable).toString();
      const numeric = math.evaluate(symbolic, { [variable]: Number(upper) }) - math.evaluate(symbolic, { [variable]: Number(lower) });
      result = `${symbolic}; Numeric ≈ ${numeric}`;
      latex = `\\int_{${lower}}^{${upper}} ${expr} \, d${variable} \approx ${numeric}`;
    } else if (mode === 'improper') {
      if (!lower || !upper) throw new Error('أدخل حدود التكامل غير السليم');
      const parsedLower = lower === '-inf' ? -1000 : Number(lower);
      const parsedUpper = upper === 'inf' ? 1000 : Number(upper);
      const symbolic = nerdamer.integrate(expr, variable).toString();
      const numeric = math.evaluate(symbolic, { [variable]: parsedUpper }) - math.evaluate(symbolic, { [variable]: parsedLower });
      result = `${symbolic}; Approximation ≈ ${numeric}`;
      latex = `\\int_{${lower}}^{${upper}} ${expr} \, d${variable} \approx ${numeric}`;
    } else if (mode === 'differential') {
      // دعم أولي للمعادلات التفاضلية عبر Algebrite إن أمكن أو بعرض التحليل
      try {
        result = Algebrite.run(`dsolve(${expr}, ${variable})`);
      } catch {
        result = 'تعذر الحصول على حل رمزي مباشر. جرّب كتابة المعادلة بشكل أبسط مثل y\' = x*y أو dy/dx = x.';
      }
      latex = `\text{DE Solution: } ${result}`;
    }

    const explanation = buildCalculusExplanation(mode, expr, variable, lower, upper);
    output.innerHTML = `
      <strong>الناتج النهائي:</strong><br><span dir="ltr">${safeText(result)}</span><br><br>
      <strong>شرح خطوات الحل:</strong><br>${explanation}<br><br>
      <strong>الصياغة الرياضية:</strong><br>
      <div id="calculusLatexBlock">$$${latex}$$</div>
    `;

    if (window.MathJax?.typesetPromise) {
      window.MathJax.typesetPromise([output]).catch(console.error);
    }

    addToHistory(`${mode}: ${expr}`, result, 'Calculus');
  } catch (error) {
    output.innerHTML = `<span class="text-danger">${safeText(error.message || 'فشل في حل المسألة')}</span>`;
  }
}

function plotCalculusFunction() {
  const expr = $('#calculusExpressionInput').value.trim();
  if (!expr) {
    $('#calculusOutput').innerHTML = '<span class="text-warning">أدخل تعبيرًا أولًا ثم اضغط رسم الدالة.</span>';
    return;
  }

  try {
    plotFunction('calculusChart', expr, -10, 10, `Calculus: ${expr}`);
    showToast('تم رسم الدالة الخاصة بالقسم التفاضلي/التكاملي', 'success');
  } catch (error) {
    $('#calculusOutput').innerHTML = `<span class="text-danger">${safeText(error.message)}</span>`;
  }
}

/* =========================
   AI Assistant (Frontend Demo)
   =========================
   ملاحظة مهمة للمطور:
   - هذا القسم يعمل من الواجهة الأمامية فقط بدون مفاتيح API حساسة.
   - يعتمد على:
     1) إجابات محلية ذكية للمجالات الرياضية والبرمجية.
     2) محاولة جلب معلومة مختصرة من Wikipedia API عند توفر الإنترنت.
   - إذا أردت ربط LLM حقيقي لاحقًا، أضف Backend آمن ثم استبدل دالة fetchOnlineKnowledge.
   ========================= */
function saveChatMessages() {
  saveStateChunk(APP_STORAGE_KEYS.chat, state.chatMessages);
}

function addChatBubble(role, text) {
  const box = $('#chatMessages');
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${role}`;
  bubble.innerHTML = role === 'bot' ? text : safeText(text);
  box.appendChild(bubble);
  box.scrollTop = box.scrollHeight;
}

function addTypingBubble() {
  const box = $('#chatMessages');
  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble bot typing';
  bubble.id = 'typingBubble';
  bubble.innerHTML = '<span></span><span></span><span></span>';
  box.appendChild(bubble);
  box.scrollTop = box.scrollHeight;
}

function removeTypingBubble() {
  $('#typingBubble')?.remove();
}

function renderSavedChat() {
  const box = $('#chatMessages');
  box.innerHTML = '';
  if (!state.chatMessages.length) {
    addChatBubble('bot', 'مرحبًا! أنا المساعد الذكي داخل الموقع. اسألني عن الرياضيات أو البرمجة أو المفاهيم العامة.');
    return;
  }
  state.chatMessages.forEach((msg) => addChatBubble(msg.role, msg.text));
}

function localAIResponse(question) {
  const q = question.toLowerCase().trim();

  if (/sin|cos|tan|مشتقة|تكامل|derivative|integral/.test(q)) {
    return 'إذا كان سؤالك رياضيًا، يمكنك أيضًا استخدام قسم التكامل والتفاضل للحصول على حل رمزي، شرح خطوات، وعرض MathJax ورسم بياني للدالة.';
  }
  if (/html|css|javascript|python|cpp|sql|كود|code/.test(q)) {
    return 'يمكنني مساعدتك في توليد أكواد جاهزة. افتح قسم "توليد الأكواد"، اختر اللغة، واكتب الوصف المطلوب لتحصل على قالب برمجي منظم وقابل للتعديل.';
  }
  if (/matrix|مصفوف|determinant|complex|إحصاء|stat/.test(q)) {
    return 'هذا المشروع يحتوي بالفعل على أدوات للمصفوفات، المحدد، الأعداد المركبة، والإحصاء داخل قسم الآلة الحاسبة المتقدمة.';
  }
  if (/من أنت|who are you|help/.test(q)) {
    return 'أنا AI Assistant داخل موقع Mahmoud Hilal Smart Casio Calculator 2026. أقدم إرشادًا ذكيًا في الرياضيات والبرمجة والمعرفة العامة بطريقة سريعة ومنظمة.';
  }
  return 'فهمت سؤالك. سأحاول جلب معلومة مختصرة عبر الإنترنت، وإن تعذر ذلك سأقدم أفضل إجابة محلية متاحة.';
}

async function fetchOnlineKnowledge(question) {
  try {
    const searchUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(question)}`;
    const response = await fetch(searchUrl);
    if (!response.ok) throw new Error('No direct summary');
    const data = await response.json();
    if (data.extract) {
      return `${safeText(data.extract)}<br><br><small>المصدر: Wikipedia</small>`;
    }
    throw new Error('Empty summary');
  } catch {
    try {
      const alt = await fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(question)}&limit=1&namespace=0&format=json&origin=*`);
      const data = await alt.json();
      if (data?.[2]?.[0]) {
        return `${safeText(data[2][0])}<br><br><small>المصدر: Wikipedia Search</small>`;
      }
      return null;
    } catch {
      return null;
    }
  }
}

async function sendChatMessage() {
  const input = $('#chatInput');
  const question = input.value.trim();
  if (!question) return;

  playClickSound(650);
  addChatBubble('user', question);
  state.chatMessages.push({ role: 'user', text: question });
  saveChatMessages();
  input.value = '';

  addTypingBubble();
  const localReply = localAIResponse(question);
  const online = await fetchOnlineKnowledge(question);
  const finalReply = online || localReply;

  setTimeout(() => {
    removeTypingBubble();
    addChatBubble('bot', finalReply);
    state.chatMessages.push({ role: 'bot', text: finalReply });
    saveChatMessages();
  }, 900);
}

/* =========================
   Code Generator Templates
   ========================= */
function generateCodeFromPrompt() {
  const type = $('#codeTypeSelect').value;
  const prompt = $('#codePromptInput').value.trim() || 'simple example';
  const out = $('#generatedCodeOutput');

  const templates = {
    html: `<!-- Generated based on: ${prompt} -->
<div class="card">
  <h1>Generated HTML Component</h1>
  <p>${prompt}</p>
  <button>Click Me</button>
</div>`,

    css: `/* Generated based on: ${prompt} */
.generated-component {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem;
  border-radius: 16px;
  background: linear-gradient(135deg, #0f172a, #1e293b);
  color: #fff;
  box-shadow: 0 10px 30px rgba(0,0,0,0.2);
}`,

    javascript: `// Generated based on: ${prompt}
document.addEventListener('DOMContentLoaded', () => {
  const initFeature = () => {
    console.log('Feature ready: ${prompt}');
  };
  initFeature();
});`,

    python: `# Generated based on: ${prompt}
def main():
    print('Running task: ${prompt}')

if __name__ == '__main__':
    main()`,

    cpp: `// Generated based on: ${prompt}
#include <iostream>
using namespace std;

int main() {
    cout << "Task: ${prompt}" << endl;
    return 0;
}`,

    sql: `-- Generated based on: ${prompt}
SELECT *
FROM your_table
WHERE description LIKE '%${prompt.replace(/'/g, "''")}%';`
  };

  out.textContent = templates[type] || '// No template found';
  addToHistory(`Generate ${type}`, prompt, 'Code Generator');
}

/* =========================
   Event Binding
   ========================= */
function bindEvents() {
  $('#powerToggleBtn').addEventListener('click', toggleCalculatorPower);
  $('#fullscreenBtn').addEventListener('click', toggleFullscreen);
  $('#langToggleBtn').addEventListener('click', () => {
    state.settings.language = state.settings.language === 'ar' ? 'en' : 'ar';
    applySettings();
    saveSettings();
    playClickSound(700);
  });
  $('#copyLastResultBtn').addEventListener('click', () => copyToClipboard(state.lastResult));
  $('#clearHistoryBtn').addEventListener('click', () => {
    state.history = [];
    saveStateChunk(APP_STORAGE_KEYS.history, state.history);
    renderHistory();
    showToast('تم مسح السجل', 'success');
  });
  $('#exportPdfBtn').addEventListener('click', exportHistoryToPDF);

  // Advanced
  $('#solveEquationBtn').addEventListener('click', solveEquation);
  $('#plotFunctionBtn').addEventListener('click', handlePlotFunction);
  $('#matrixDetBtn').addEventListener('click', () => handleMatrixAction('det'));
  $('#matrixInvBtn').addEventListener('click', () => handleMatrixAction('inv'));
  $('#matrixTransposeBtn').addEventListener('click', () => handleMatrixAction('transpose'));
  $('#complexAnalyzeBtn').addEventListener('click', analyzeComplexNumber);
  $('#statsAnalyzeBtn').addEventListener('click', analyzeStats);
  $('#convertUnitBtn').addEventListener('click', convertUnit);

  // Number systems
  $('#convertBaseBtn').addEventListener('click', convertBaseWithSteps);
  $('#operateBaseBtn').addEventListener('click', operateBaseNumbers);

  // Calculus
  $('#solveCalculusBtn').addEventListener('click', solveCalculus);
  $('#renderMathBtn').addEventListener('click', renderMathExpression);
  $('#plotCalculusBtn').addEventListener('click', plotCalculusFunction);

  // Chat
  $('#sendChatBtn').addEventListener('click', sendChatMessage);
  $('#chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChatMessage();
  });
  $('#clearChatBtn').addEventListener('click', () => {
    state.chatMessages = [];
    saveChatMessages();
    renderSavedChat();
    showToast('تم مسح المحادثة', 'success');
  });

  // Code generator
  $('#generateCodeBtn').addEventListener('click', generateCodeFromPrompt);
  $('#copyGeneratedCodeBtn').addEventListener('click', () => copyToClipboard($('#generatedCodeOutput').textContent || ''));

  // Settings
  $('#themeColorPicker').addEventListener('input', debounce((e) => {
    state.settings.themeColor = e.target.value;
    applyThemeColor(state.settings.themeColor);
  }, 30));

  $$('.swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      state.settings.themeColor = swatch.dataset.theme;
      applySettings();
      playClickSound(610);
    });
  });

  $('#soundVolumeRange').addEventListener('input', (e) => {
    state.settings.soundVolume = Number(e.target.value);
  });
  $('#fontSizeRange').addEventListener('input', (e) => {
    state.settings.fontSize = Number(e.target.value);
    applySettings();
  });
  $('#toggleSoundBtn').addEventListener('click', () => {
    state.settings.soundEnabled = !state.settings.soundEnabled;
    showToast(state.settings.soundEnabled ? 'تم تشغيل الصوت' : 'تم إيقاف الصوت', 'success');
  });
  $('#saveSettingsBtn').addEventListener('click', saveSettings);
  $('#resetSettingsBtn').addEventListener('click', resetSettings);
}

/* =========================
   Initialization
   ========================= */
function initApp() {
  loadSettings();
  initLoadingScreen();
  initParticles();
  initBattery();
  initTabs();
  initScientificCalculator();
  initKeyboardSupport();
  renderHistory();
  renderSavedChat();
  bindEvents();
  updateClockAndDate();
  setInterval(updateClockAndDate, 1000);

  // فتح الآلة تلقائيًا بعد التحميل لإضفاء إحساس احترافي
  setTimeout(() => {
    if (!state.calculatorOpen) toggleCalculatorPower();
  }, 1800);
}

document.addEventListener('DOMContentLoaded', initApp);
