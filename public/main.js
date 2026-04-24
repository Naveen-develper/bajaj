// nodex frontend
(function() {

  var input = document.getElementById('edgeInput');
  var countLabel = document.getElementById('countLabel');
  var analyzeBtn = document.getElementById('analyzeBtn');
  var clearBtn = document.getElementById('clearBtn');
  var exampleBtn = document.getElementById('exampleBtn');
  var errorBox = document.getElementById('errorBox');
  var errorMsg = document.getElementById('errorMsg');
  var errorDismiss = document.getElementById('errorDismiss');
  var output = document.getElementById('output');
  var jsonToggle = document.getElementById('jsonToggle');
  var jsonPre = document.getElementById('jsonPre');

  var EXAMPLE = 'A->B, A->C, B->D, C->E, E->F, X->Y, Y->Z, Z->X, P->Q, Q->R, G->H, G->H, G->I, hello, 1->2, A->';

  // animated background with floating nodes and connections
  (function initCanvas() {
    var canvas = document.getElementById('bgCanvas');
    var ctx = canvas.getContext('2d');
    var particles = [];
    var count = 40;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (var i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - .5) * .4,
        vy: (Math.random() - .5) * .4,
        r: Math.random() * 2.5 + 1
      });
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // draw connections between close particles
      for (var i = 0; i < particles.length; i++) {
        for (var j = i + 1; j < particles.length; j++) {
          var dx = particles[i].x - particles[j].x;
          var dy = particles[i].y - particles[j].y;
          var dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < 160) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = 'rgba(167,139,250,' + (.08 * (1 - dist/160)) + ')';
            ctx.lineWidth = .8;
            ctx.stroke();
          }
        }
      }

      // draw particles
      particles.forEach(function(p) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(167,139,250,.2)';
        ctx.fill();

        // move
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
      });

      requestAnimationFrame(draw);
    }
    draw();
  })();

  // helpers
  function parseInput(text) {
    return text.split(/[,\n]+/).map(function(s) { return s.trim(); }).filter(Boolean);
  }

  function updateCount() {
    var n = parseInput(input.value).length;
    countLabel.textContent = n + (n === 1 ? ' entry' : ' entries');
  }

  function showError(msg) {
    errorMsg.textContent = msg;
    errorBox.hidden = false;
  }

  function hideError() { errorBox.hidden = true; }

  function setLoading(on) {
    var txt = analyzeBtn.querySelector('.analyze-text');
    var sp = analyzeBtn.querySelector('.analyze-spinner');
    analyzeBtn.disabled = on;
    txt.hidden = on;
    sp.hidden = !on;
  }

  // count up animation
  function countUp(el, target, duration) {
    if (typeof target !== 'number') { el.textContent = target; return; }
    var start = performance.now();
    (function step(now) {
      var t = Math.min((now - start) / duration, 1);
      t = 1 - Math.pow(1 - t, 3); // ease out
      el.textContent = Math.round(t * target);
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }

  // build nested tree HTML
  function treeHTML(obj, root) {
    var keys = Object.keys(obj);
    if (!keys.length) return '';
    var html = '<ul>';
    keys.forEach(function(k, i) {
      var children = obj[k];
      var leaf = Object.keys(children).length === 0;
      var cls = (root && i === 0) ? 'tn tn-root' : leaf ? 'tn tn-leaf' : 'tn';
      var sym = (root && i === 0) ? '◉' : leaf ? '○' : '◈';
      html += '<li><span class="' + cls + '">' + sym + ' ' + k + '</span>';
      if (!leaf) html += treeHTML(children, false);
      html += '</li>';
    });
    return html + '</ul>';
  }

  function renderResults(data) {
    output.hidden = false;
    hideError();

    // metrics
    countUp(document.getElementById('mTrees'), data.summary.total_trees, 500);
    countUp(document.getElementById('mCycles'), data.summary.total_cycles, 500);
    document.getElementById('mLargest').textContent = data.summary.largest_tree_root || '—';
    countUp(document.getElementById('mInvalid'), data.invalid_entries.length, 500);

    // hierarchies
    var list = document.getElementById('hierarchyList');
    list.innerHTML = '';

    data.hierarchies.forEach(function(h, idx) {
      var isCycle = !!h.has_cycle;
      var card = document.createElement('div');
      card.className = 'h-card';
      card.style.animationDelay = (idx * .06) + 's';

      var badgeCls = isCycle ? 'b-cycle' : 'b-tree';
      var tagCls = isCycle ? 'tag-cycle' : 'tag-tree';
      var tagTxt = isCycle ? 'Cycle' : 'Tree';
      var sub = isCycle ? 'Cyclic group' : 'Depth: ' + h.depth + ' nodes';

      var body;
      if (isCycle) {
        body = '<div class="cycle-msg"><span class="cycle-icon">⟳</span>All nodes form a cycle — no tree structure.</div>';
      } else {
        body = '<div class="tv">' + treeHTML(h.tree, true) + '</div>';
      }

      card.innerHTML = [
        '<div class="h-head">',
        '  <div class="h-badge ' + badgeCls + '">' + h.root + '</div>',
        '  <div class="h-info">',
        '    <div class="h-title">Root: ' + h.root + '</div>',
        '    <div class="h-sub">' + sub + '</div>',
        '  </div>',
        '  <span class="h-tag ' + tagCls + '">' + tagTxt + '</span>',
        '</div>',
        '<div class="h-body">' + body + '</div>'
      ].join('\n');

      list.appendChild(card);
    });

    // invalid / duplicate chips
    var hasInvalid = data.invalid_entries.length > 0;
    var hasDups = data.duplicate_edges.length > 0;
    var issuesRow = document.getElementById('issuesRow');
    issuesRow.hidden = !hasInvalid && !hasDups;

    var invalidBox = document.getElementById('invalidBox');
    invalidBox.hidden = !hasInvalid;
    var ic = document.getElementById('invalidChips');
    ic.innerHTML = '';
    data.invalid_entries.forEach(function(e) {
      var ch = document.createElement('span');
      ch.className = 'chip chip-red';
      ch.textContent = e || '(empty)';
      ic.appendChild(ch);
    });

    var dupBox = document.getElementById('dupBox');
    dupBox.hidden = !hasDups;
    var dc = document.getElementById('dupChips');
    dc.innerHTML = '';
    data.duplicate_edges.forEach(function(e) {
      var ch = document.createElement('span');
      ch.className = 'chip chip-yellow';
      ch.textContent = e;
      dc.appendChild(ch);
    });

    // json
    jsonPre.textContent = JSON.stringify(data, null, 2);
    jsonPre.hidden = true;
    jsonToggle.textContent = 'Show JSON Response';

    output.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // events
  input.addEventListener('input', updateCount);

  clearBtn.addEventListener('click', function() {
    input.value = '';
    updateCount();
    output.hidden = true;
    hideError();
  });

  exampleBtn.addEventListener('click', function() {
    input.value = EXAMPLE;
    updateCount();
    hideError();
  });

  errorDismiss.addEventListener('click', hideError);

  jsonToggle.addEventListener('click', function() {
    var showing = !jsonPre.hidden;
    jsonPre.hidden = showing;
    jsonToggle.textContent = showing ? 'Show JSON Response' : 'Hide JSON';
  });

  analyzeBtn.addEventListener('click', function() {
    hideError();
    var entries = parseInput(input.value);
    if (!entries.length) {
      showError('Enter at least one edge, like A->B');
      return;
    }

    setLoading(true);

    fetch('/bfhl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: entries })
    })
    .then(function(r) {
      if (!r.ok) return r.json().then(function(b) { throw new Error(b.error || 'Server error ' + r.status); });
      return r.json();
    })
    .then(function(result) {
      renderResults(result);
    })
    .catch(function(err) {
      showError(err.message || 'Could not reach the server');
      output.hidden = true;
    })
    .finally(function() {
      setLoading(false);
    });
  });

  // ctrl+enter shortcut
  input.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      analyzeBtn.click();
    }
  });

  updateCount();

})();
