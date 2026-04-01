// =========================================
//  HDFC Paper Trade Tracker — app.js
// =========================================

const STORAGE_KEY = 'hdfc_paper_trades_v1';
const CAPITAL     = 500000;

let trades        = [];
let currentFilter = 'all';

// ── Persistence ──────────────────────────

function saveTrades() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
}

function loadTrades() {
  const raw = localStorage.getItem(STORAGE_KEY);
  trades = raw ? JSON.parse(raw) : [];
}

// ── Formatting ───────────────────────────

function fmtINR(n) {
  const abs = Math.abs(n);
  const str = abs.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
  });
  return (n < 0 ? '-' : '') + '₹' + str;
}

// ── Toast ────────────────────────────────

function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.borderColor = isError ? 'var(--loss)' : 'var(--accent)';
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ── Add Trade ────────────────────────────

function addTrade() {
  const date    = document.getElementById('tradeDate').value;
  const type    = document.getElementById('tradeType').value;
  const entry   = parseFloat(document.getElementById('entryPrice').value);
  const exit    = parseFloat(document.getElementById('exitPrice').value);
  const qty     = parseInt(document.getElementById('qty').value, 10);
  const charges = parseFloat(document.getElementById('charges').value) || 0;
  const notes   = document.getElementById('notes').value.trim();

  if (!date || isNaN(entry) || isNaN(exit) || isNaN(qty) || qty <= 0) {
    showToast('⚠️ Please fill in Date, Entry, Exit & Qty', true);
    return;
  }

  // Gross P&L: BUY profits when price rises; SELL profits when price falls
  const gross  = type === 'BUY' ? (exit - entry) * qty : (entry - exit) * qty;
  const net    = gross - charges;
  const result = net >= 0 ? 'WIN' : 'LOSS';

  trades.push({
    id: Date.now(),
    date,
    type,
    entry,
    exit,
    qty,
    charges,
    gross,
    net,
    result,
    notes
  });

  saveTrades();
  clearForm();
  renderAll();

  const msg = result === 'WIN'
    ? `✅ Trade logged! Net P&L: ${fmtINR(net)}`
    : `❌ Trade logged. Loss: ${fmtINR(net)}`;
  showToast(msg);
}

// ── Delete Trade ─────────────────────────

function deleteTrade(id) {
  trades = trades.filter(t => t.id !== id);
  saveTrades();
  renderAll();
  showToast('🗑️ Trade removed');
}

// ── Clear Form ───────────────────────────

function clearForm() {
  document.getElementById('tradeDate').value   = getTodayISO();
  document.getElementById('entryPrice').value  = '';
  document.getElementById('exitPrice').value   = '';
  document.getElementById('notes').value       = '';
  document.getElementById('qty').value         = 683;
  document.getElementById('charges').value     = 400;
  document.getElementById('tradeType').value   = 'BUY';
}

// ── Filter ───────────────────────────────

function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });
  renderTable();
}

// ── Stats ────────────────────────────────

function renderStats() {
  if (trades.length === 0) {
    document.getElementById('totalPnl').textContent       = '₹0';
    document.getElementById('totalPnl').className        = 'stat-value neutral';
    document.getElementById('totalPnlPct').textContent    = '0.00% return';
    document.getElementById('winRate').textContent        = '0%';
    document.getElementById('winLossCount').textContent   = '0W / 0L';
    document.getElementById('bestTrade').textContent      = '₹0';
    document.getElementById('worstTrade').textContent     = '₹0';
    document.getElementById('avgProfit').textContent      = '₹0';
    document.getElementById('currentCapital').textContent = '₹5,00,000';
    document.getElementById('dayCount').textContent       = '0';
    document.getElementById('progressFill').style.width  = '0%';
    document.getElementById('progressPct').textContent   = '0%';
    return;
  }

  const totalNet  = trades.reduce((s, t) => s + t.net, 0);
  const wins      = trades.filter(t => t.result === 'WIN').length;
  const losses    = trades.filter(t => t.result === 'LOSS').length;
  const winRate   = Math.round((wins / trades.length) * 100);
  const best      = Math.max(...trades.map(t => t.net));
  const worst     = Math.min(...trades.map(t => t.net));
  const capital   = CAPITAL + totalNet;
  const pct       = ((totalNet / CAPITAL) * 100).toFixed(2);

  // Unique trading days
  const uniqueDays = new Set(trades.map(t => t.date)).size;
  const avgProfit  = uniqueDays > 0 ? totalNet / uniqueDays : 0;
  const progress   = Math.min(Math.round((uniqueDays / 30) * 100), 100);

  // P&L colour class
  const pnlClass = totalNet > 0 ? 'positive' : totalNet < 0 ? 'negative' : 'neutral';

  document.getElementById('totalPnl').textContent        = fmtINR(totalNet);
  document.getElementById('totalPnl').className         = `stat-value ${pnlClass}`;
  document.getElementById('totalPnlPct').textContent     = `${pct}% return`;
  document.getElementById('winRate').textContent         = `${winRate}%`;
  document.getElementById('winLossCount').textContent    = `${wins}W / ${losses}L`;
  document.getElementById('bestTrade').textContent       = fmtINR(best);
  document.getElementById('worstTrade').textContent      = fmtINR(worst);
  document.getElementById('avgProfit').textContent       = fmtINR(avgProfit);
  document.getElementById('currentCapital').textContent  = fmtINR(capital);
  document.getElementById('dayCount').textContent        = uniqueDays;
  document.getElementById('progressFill').style.width   = `${progress}%`;
  document.getElementById('progressPct').textContent     = `${progress}%`;
}

// ── Table ─────────────────────────────────

function renderTable() {
  const body    = document.getElementById('tradeBody');
  const empty   = document.getElementById('emptyState');
  const filtered = currentFilter === 'all'
    ? trades
    : trades.filter(t => t.result === currentFilter);

  if (filtered.length === 0) {
    body.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';

  body.innerHTML = filtered.map((t, i) => `
    <tr>
      <td style="color:var(--muted)">${i + 1}</td>
      <td>${t.date}</td>
      <td><span class="badge badge-${t.type.toLowerCase()}">${t.type}</span></td>
      <td>₹${t.entry.toFixed(2)}</td>
      <td>₹${t.exit.toFixed(2)}</td>
      <td>${t.qty}</td>
      <td class="${t.gross >= 0 ? 'pnl-pos' : 'pnl-neg'}">${fmtINR(t.gross)}</td>
      <td style="color:var(--muted)">₹${t.charges.toFixed(0)}</td>
      <td class="${t.net >= 0 ? 'pnl-pos' : 'pnl-neg'}">${fmtINR(t.net)}</td>
      <td><span class="badge badge-${t.result.toLowerCase()}">${t.result}</span></td>
      <td
        style="color:var(--muted);max-width:160px;overflow:hidden;text-overflow:ellipsis"
        title="${escapeHtml(t.notes)}"
      >${t.notes || '—'}</td>
      <td>
        <button class="btn-danger" data-id="${t.id}">✕</button>
      </td>
    </tr>
  `).join('');
}

// ── Helpers ───────────────────────────────

function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderAll() {
  renderStats();
  renderTable();
}

// ── Event Listeners ───────────────────────

document.addEventListener('DOMContentLoaded', () => {

  // Set default date
  document.getElementById('tradeDate').value = getTodayISO();

  // Log trade button
  document.getElementById('logBtn').addEventListener('click', addTrade);

  // Clear form button
  document.getElementById('clearBtn').addEventListener('click', clearForm);

  // Filter buttons (event delegation)
  document.querySelector('.filter-row').addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (btn) setFilter(btn.dataset.filter);
  });

  // Delete trade (event delegation on tbody)
  document.getElementById('tradeBody').addEventListener('click', e => {
    const btn = e.target.closest('.btn-danger');
    if (btn) deleteTrade(Number(btn.dataset.id));
  });

  // Load & render
  loadTrades();
  renderAll();
});
