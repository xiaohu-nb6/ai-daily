/* =========================================================
   AI 前沿日报 · 轻量身份层（登录页 / 管理台 / 阅读页共用）
   ---------------------------------------------------------
   说明：这是纯前端演示登录——账号写在本文件里，任何访问者都能看到，
   所以它只能做「角色区分 + 入口跳转」，不是真正的访问控制。
   需要真实鉴权时，请换成服务端登录（见 README「登录与角色」一节）。
   ========================================================= */
(function (global) {
  'use strict';

  var SESSION_KEY = 'ai-daily.session.v1';
  var REMEMBER_DAYS = 30;

  /* 想让任何人不必登录就能直接阅读，把这里改成 false（管理台仍需管理员登录） */
  var GATE_READING = true;

  /* 角色表：label 用于展示，home 是登录后的默认落点 */
  var ROLES = {
    admin:  { label: '管理员', home: 'admin.html', title: '值班主任', pass: '编辑部通行证' },
    reader: { label: '阅读者', home: 'index.html', title: '读者',     pass: '读者证' }
  };

  /* 演示账号：改这里即可改账号密码 */
  var ACCOUNTS = [
    { username: 'admin',  password: 'admin123',  role: 'admin'  },
    { username: 'reader', password: 'reader123', role: 'reader' }
  ];

  /* ---------------- 会话读写 ---------------- */
  function getSession() {
    var raw = null;
    try { raw = sessionStorage.getItem(SESSION_KEY); } catch (e) {}
    if (!raw) { try { raw = localStorage.getItem(SESSION_KEY); } catch (e) {} }
    if (!raw) return null;
    var s;
    try { s = JSON.parse(raw); } catch (e) { return null; }
    if (!s || !s.role || !ROLES[s.role]) return null;
    if (s.exp && Date.now() > s.exp) { clearSession(); return null; }
    return s;
  }

  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function setSession(acc, remember) {
    var now = Date.now();
    var s = {
      username: acc.username,
      role: acc.role,
      label: ROLES[acc.role].label,
      name: ROLES[acc.role].title,
      ts: now,
      exp: now + REMEMBER_DAYS * 86400000
    };
    clearSession();
    try {
      if (remember) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    } catch (e) { /* 隐私模式静默失败，仍可完成本次跳转 */ }
    return s;
  }

  /* ---------------- 登录校验 ---------------- */
  function login(username, password, role, remember) {
    var u = String(username || '').trim().toLowerCase();
    if (!role || !ROLES[role]) return { ok: false, error: '请先选择身份' };
    if (!u) return { ok: false, error: '请输入账号' };
    if (!password) return { ok: false, error: '请输入密码' };

    var acc = null;
    for (var i = 0; i < ACCOUNTS.length; i++) {
      if (ACCOUNTS[i].username === u) { acc = ACCOUNTS[i]; break; }
    }
    if (!acc || acc.password !== String(password)) {
      return { ok: false, error: '账号或密码不正确，可点「填入演示账号」试试' };
    }
    if (acc.role !== role) {
      return { ok: false, error: '该账号是「' + ROLES[acc.role].label + '」，请先切换上方身份再登录' };
    }
    return { ok: true, session: setSession(acc, !!remember) };
  }

  /* ---------------- 页面守卫 ---------------- */
  function currentFile() {
    return (location.pathname.split('/').pop() || 'index.html');
  }

  /* 只允许回到本站的两个页面，避免被 ?next= 带去别处 */
  function safeNext(next) {
    var m = /^(?:.*\/)?((?:index|admin)\.html)([?#].*)?$/.exec(String(next || ''));
    return m ? m[1] + (m[2] || '') : '';
  }

  function here() {
    return currentFile() + (location.search || '') + (location.hash || '');
  }

  /**
   * guard()        阅读页用：未登录跳登录页
   * guard('admin') 管理台用：未登录跳登录页；已登录但不是管理员返回 false（由页面渲染 403）
   */
  function guard(needRole) {
    var s = getSession();

    if (needRole === 'admin') {
      if (!s) { location.replace('login.html?next=' + encodeURIComponent(here())); return false; }
      return s.role === 'admin';
    }

    if (!GATE_READING) return true;
    if (s) return true;
    location.replace('login.html?next=' + encodeURIComponent(here()));
    return false;
  }

  /* ---------------- 顶栏身份条 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mountChip() {
    var slot = document.querySelector('[data-auth-chip]');
    if (!slot) return;
    var s = getSession();
    if (!s) return;
    var admin = s.role === 'admin';
    slot.innerHTML =
      '<span class="chip-who ' + (admin ? 'chip-admin' : 'chip-reader') + '" title="当前登录身份">' +
        '<i class="chip-dot" aria-hidden="true"></i>' + esc(s.label || ROLES[s.role].label) +
      '</span>' +
      (admin ? '<a class="chip-link" href="admin.html">管理台</a>' : '') +
      '<button class="chip-out" type="button" data-logout>退出</button>';
    var out = slot.querySelector('[data-logout]');
    if (out) {
      out.addEventListener('click', function () {
        clearSession();
        location.replace('login.html');
      });
    }
  }

  /* ---------------- 主题切换（登录页 / 管理台用，逻辑与 app.js 保持一致） ---------------- */
  function initThemeSwitch() {
    var root = document.documentElement;
    var KEY = 'ai-daily.theme.v1';

    function current() {
      return root.getAttribute('data-theme') === 'tech' ? 'tech' : 'paper';
    }
    function sync(t) {
      document.querySelectorAll('.theme-opt').forEach(function (b) {
        var on = b.dataset.theme === t;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function apply(name) {
      var next = name === 'tech' ? 'tech' : 'paper';
      var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce) {
        root.classList.add('is-theming');
        clearTimeout(root._themeTimer);
        root._themeTimer = setTimeout(function () { root.classList.remove('is-theming'); }, 620);
      }
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
      sync(next);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'tech' ? '#060a12' : '#f5f0e3');
    }
    document.querySelectorAll('.theme-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.dataset.theme === current()) return;
        apply(btn.dataset.theme);
      });
    });
    sync(current());
  }

  global.AIDailyAuth = {
    ROLES: ROLES,
    getSession: getSession,
    login: login,
    logout: function () { clearSession(); location.replace('login.html'); },
    guard: guard,
    safeNext: safeNext,
    mountChip: mountChip,
    initThemeSwitch: initThemeSwitch,
    esc: esc
  };
})(window);
