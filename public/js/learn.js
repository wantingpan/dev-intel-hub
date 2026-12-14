// 技術雷達互動：1) 依採用分級（Adopt / Trial / Assess / Hold）篩選實戰卡；2) 從他頁連結進來時自動展開該卡片
// Tech Radar interactions: 1) filter playbooks by ring; 2) auto-open target card from URL hash
(function () {
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-ring-filter]'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-radar-group]'));

  function applyRing(ring) {
    buttons.forEach(function (btn) {
      var on = btn.getAttribute('data-ring-filter') === ring;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    groups.forEach(function (sec) {
      var cards = Array.prototype.slice.call(sec.querySelectorAll('.term'));
      var visible = 0;
      cards.forEach(function (card) {
        var match = ring === 'all' || card.getAttribute('data-ring') === ring;
        card.hidden = !match;
        if (match) visible += 1;
      });
      sec.hidden = visible === 0;
    });
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyRing(btn.getAttribute('data-ring-filter') || 'all');
    });
  });

  function openFromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!/^[a-z0-9-]+$/.test(id)) return;
    var el = document.getElementById(id);
    if (el && el.classList.contains('term')) {
      applyRing('all');
      var d = el.querySelector('details');
      if (d) d.open = true;
      el.scrollIntoView();
    }
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
