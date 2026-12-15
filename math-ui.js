(function () {
  'use strict';

  var id = window.__QUANTARA_BOT_ID__ || 'super';
  var all = id === 'super' || id === 'all';
  var catalog = window.QuantaraMath.strategies;
  var chosen = all ? catalog.slice() : catalog.filter(function (s) { return s.id === id; });

  if (!chosen.length) {
    document.body.innerHTML = '<div style="max-width:560px;margin:80px auto;padding:32px;background:#10151f;border:1px solid #2a3852;border-radius:18px;color:#ff9aaa;font-family:Inter,system-ui,sans-serif"><h2>Unknown math bot</h2><p style="color:#8ea0ba">We could not find a strategy for <strong>' + id + '</strong>.</p><p style="margin-top:14px"><a href="/" style="color:#7cf7c5">Back to Quantara →</a></p></div>';
    return;
  }

  var cfg = window.__QUANTARA__ || {};
  var isDemo = /^(D|V|DOM)/i.test(cfg.accountId || '');
  var title = all ? 'Super Bot — All Math Strategies' : chosen[0].name;

  var rows = chosen.map(function (s) {
    return '<tr data-id="' + s.id + '">' +
      '<td><input type="checkbox" class="en" checked></td>' +
      '<td><strong>' + s.name + '</strong></td>' +
      '<td>' + s.symbol + '</td>' +
      '<td class="sig">-</td>' +
      '<td class="why">-</td>' +
      '<td class="tr">0</td>' +
      '<td class="pl">0.00</td>' +
      '</tr>';
  }).join('');

  document.body.innerHTML =
    '<div class="topbar" style="max-width:1440px;margin:0 auto">' +
      '<div class="brandline">' +
        '<div class="brandmark">Q</div>' +
        '<div><h1>' + title + '</h1><p class="sub">Pure math strategies · Account ' + (cfg.accountId || '-') + ' · <span class="' + (isDemo ? 'ok' : 'warn') + '">' + (isDemo ? 'Demo' : 'Real') + '</span></p></div>' +
      '</div>' +
      '<div class="status" id="statusWrap"><span class="dot"></span><span id="status">Connecting...</span></div>' +
    '</div>' +
    '<div style="max-width:1440px;margin:0 auto">' +
    '<div class="panel">' +
      '<div class="panel-title">Risk & execution controls</div>' +
      '<div class="grid">' +
        '<div><label>Min stake (% of balance)</label><input id="minStakePct" type="number" min="0.1" step="0.1" value="0.5"></div>' +
        '<div><label>Max stake (% of balance)</label><input id="maxStakePct" type="number" min="0.1" step="0.1" value="2"></div>' +
        '<div><label>Duration (s)</label><input id="duration" type="number" min="15" value="' + (all ? 60 : chosen[0].duration) + '"></div>' +
        '<div><label>Cooldown (s)</label><input id="cooldown" type="number" min="1" value="' + (all ? 30 : 15) + '"></div>' +
        '<div><label>Take profit (× balance)</label><input id="tpMultiple" type="number" min="1.01" step="0.01" value="1.10"></div>' +
        '<div><label>Stop loss (× balance)</label><input id="slMultiple" type="number" min="0.01" max="0.99" step="0.01" value="0.90"></div>' +
      '</div>' +
      '<p class="help">Stake trails your live balance: each trade uses min% × signal strength, capped at max%. Runs indefinitely until TP or SL is hit, then all open trades are closed.</p>' +
      (isDemo ? '' : '<p class="help warn">Real account: trading stays locked until you arm it. <label style="display:inline-flex;gap:8px;align-items:center;margin-left:8px"><input id="realArmed" type="checkbox" style="width:auto"> Arm real trading</label></p>') +
      '<div class="actions"><button id="start">Start engine</button><button id="stop" class="stop" disabled>Stop</button></div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="k">Balance</div><b id="sBalance" class="green">-</b></div>' +
        '<div class="stat"><div class="k">Starting</div><b id="sStart">-</b></div>' +
        '<div class="stat"><div class="k">TP target</div><b id="sTp" class="blue">-</b></div>' +
        '<div class="stat"><div class="k">SL target</div><b id="sSl" class="bad">-</b></div>' +
        '<div class="stat"><div class="k">Trades</div><b id="sTrades">0</b></div>' +
        '<div class="stat"><div class="k">P/L</div><b id="sPnl">0.00</b></div>' +
        '<div class="stat"><div class="k">Wins / Losses</div><b><span id="sWon">0</span> / <span id="sLost">0</span></b></div>' +
      '</div>' +
    '</div>' +
    '<div class="panel">' +
      '<div class="panel-title">Strategy monitor</div>' +
      '<div class="table-wrap"><table><thead><tr><th>On</th><th>Strategy</th><th>Market</th><th>Signal</th><th>Reason</th><th>Trades</th><th>P/L</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '</div>' +
    '<div class="panel">' +
      '<div class="panel-title">Live activity log</div>' +
      '<div class="log" id="log"></div>' +
    '</div>' +
    '<p class="help" style="text-align:center;margin-bottom:24px"><a href="/" style="color:#7cf7c5">← Back to Quantara</a></p>' +
    '</div>';
  var $ = function (i) { return document.getElementById(i); };
  var engine = new window.QuantaraMath.MathEngine(cfg, { globalSpacing: all ? 5000 : 3000 });
  chosen.forEach(function (s) { engine.enable(s.id, true); });

  function opts() {
    return {
      minStakePct: Number($('minStakePct').value) || 0.5,
      maxStakePct: Number($('maxStakePct').value) || 2,
      duration: Number($('duration').value) || 60,
      cooldown: (Number($('cooldown').value) || 5) * 1000,
      tpMultiple: Number($('tpMultiple').value) || 1.1,
      slMultiple: Number($('slMultiple').value) || 0.9,
      realArmed: !$('realArmed') || $('realArmed').checked
    };
  }

  function setStatus(text, ok) {
    $('status').textContent = text;
    $('statusWrap').className = 'status' + (ok ? '' : ' bad');
  }

  engine.onStatus = setStatus;
  engine.onLog = function (e) {
    var el = $('log');
    el.innerHTML += '[' + e.time + '] <span class="' + e.kind + '">' + e.msg + '</span>\n';
    el.scrollTop = el.scrollHeight;
  };
  engine.onUpdate = function (s) {
    $('sBalance').textContent = s.balance ? Number(s.balance).toFixed(2) : '-';
    $('sStart').textContent = s.startBalance ? Number(s.startBalance).toFixed(2) : '-';
    $('sTp').textContent = s.tpTarget ? Number(s.tpTarget).toFixed(2) : '-';
    $('sSl').textContent = s.slTarget ? Number(s.slTarget).toFixed(2) : '-';
    var sess = s.session || {};
    $('sTrades').textContent = sess.trades || 0;
    $('sPnl').textContent = (sess.pnl || 0).toFixed(2);
    $('sWon').textContent = sess.won || 0;
    $('sLost').textContent = sess.lost || 0;
    (s.rows || []).forEach(function (r) {
      var tr = document.querySelector('tr[data-id="' + r.id + '"]');
      if (!tr) return;
      tr.querySelector('.sig').innerHTML = '<span class="' + (r.lastSignal === 'CALL' ? 'CALL' : r.lastSignal === 'PUT' ? 'PUT' : '') + '">' + r.lastSignal + '</span>';
      tr.querySelector('.why').textContent = r.lastReason;
      tr.querySelector('.tr').textContent = r.trades;
      tr.querySelector('.pl').textContent = (r.pnl || 0).toFixed(2);
    });
    if (engine.targetHit) {
      $('start').disabled = false;
      $('stop').disabled = true;
    }
  };

  document.querySelectorAll('input.en').forEach(function (box) {
    box.addEventListener('change', function () {
      engine.enable(box.closest('tr').getAttribute('data-id'), box.checked);
    });
  });

  $('start').onclick = function () {
    if (engine.targetHit) engine.resetSession();
    engine.opts = opts();
    engine.start();
    $('start').disabled = true;
    $('stop').disabled = false;
  };
  $('stop').onclick = function () {
    engine.stop();
    $('start').disabled = false;
    $('stop').disabled = true;
  };

  engine.connect().then(function () {
    engine.opts = opts();
    engine.start();
    $('start').disabled = true;
    $('stop').disabled = false;
  }).catch(function (e) {
    setStatus('Connect failed: ' + e.message, false);
    engine.onLog({ msg: 'Connect failed: ' + e.message, kind: 'bad', time: new Date().toLocaleTimeString() });
  });
})();
