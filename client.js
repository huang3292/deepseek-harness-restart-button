window.__ModuleLoader__.load({
  id: '@local/deepseek-harness-restart',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    // Inject the spin keyframes once; the host page does not define a 'spin'
    // animation, so the loading spinner would never rotate without this.
    (function injectSpinKeyframes() {
      if (typeof document === 'undefined') return;
      if (document.getElementById('dsh-restart-spin-style')) return;
      var style = document.createElement('style');
      style.id = 'dsh-restart-spin-style';
      style.textContent =
        '@keyframes dsh-restart-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
      document.head.appendChild(style);
    })();

    // ---- 共用图形 -----------------------------------------------------------

    function spinnerIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: '18px',
        height: '18px',
        style: { animation: 'dsh-restart-spin 0.8s linear infinite' },
      }, h('path', { d: 'M12 4V2A10 10 0 002 12h2a8 8 0 018-8z' }));
    }

    function reloadIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: '18px',
        height: '18px',
      }, h('path', { d: 'M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z' }));
    }

    function powerIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: '18px',
        height: '18px',
      }, h('path', { d: 'M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42A6.92 6.92 0 0119 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.27 1.08-4.28 2.75-5.57L6.34 5.02A8.94 8.94 0 003 12a9 9 0 0018 0c0-2.74-1.23-5.19-3.17-6.83z' }));
    }

    function buttonStyle(loading, error) {
      return {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '36px',
        height: '36px',
        padding: '0',
        margin: '0',
        border: '1px solid ' + (error ? '#fca5a5' : '#d1d5db'),
        borderRadius: '6px',
        backgroundColor: loading ? '#f3f4f6' : '#ffffff',
        color: error ? '#dc2626' : (loading ? '#9ca3af' : '#374151'),
        cursor: loading ? 'not-allowed' : 'pointer',
        fontSize: '16px',
        transition: 'all 0.2s',
        outline: 'none',
      };
    }

    // ---- 开关 1：刷新页面（只重载前端，不动宿主进程） -----------------------

    function ReloadPageButton() {
      const [loading, setLoading] = React.useState(false);

      const handleReload = () => {
        setLoading(true);
        try {
          window.location.reload();
        } catch (error) {
          console.error('Failed to reload page:', error);
          setLoading(false);
        }
      };

      return h('button', {
        className: 'dsh-reload-page-button',
        onClick: handleReload,
        disabled: loading,
        'aria-label': '刷新当前页面',
        title: '刷新页面',
        style: buttonStyle(loading, false),
      }, loading ? spinnerIcon() : reloadIcon());
    }

    // ---- 开关 2：重启进程（dshmarket 的 /dsh-market/restart 端点） ----------

    function RestartProcessButton() {
      const [loading, setLoading] = React.useState(false);
      const [failed, setFailed] = React.useState(false);

      const handleRestart = async () => {
        setLoading(true);
        setFailed(false);
        try {
          // dshmarket 内置的进程级重启端点（scheduleRestart：detached helper
          // 杀掉本进程、等端口释放后重新拉起同一启动命令）。成功后宿主进程
          // 退出、页面随之断开，前端无需再做任何事。两个开关职责分开，
          // 失败时明确报错，不静默回退到刷新页面。
          //
          // 加 AbortController 超时：若端点 10s 无响应则判定失败，
          // 避免按钮永久 loading（正常重启会在 ~500ms 内返回 202）。
          var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
          // Host half (index.js) registers this endpoint via webServer.
          // It spawns dsh-restart.ps1 as a detached child process to perform
          // a true process-level restart. This works in Desktop mode where
          // dshmarket's allowRestart is forced to false.
          var restartUrl = '/api/local/deepseek-harness-restart/restart';
          try { restartUrl = new URL('api/local/deepseek-harness-restart/restart', document.baseURI).pathname } catch (e) {}
          var res = await fetch(restartUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
            credentials: 'same-origin',
            signal: ctrl ? ctrl.signal : undefined,
          });
          if (timer) clearTimeout(timer);
          if (!res.ok) {
            throw new Error('Restart endpoint returned HTTP ' + res.status);
          }
        } catch (error) {
          console.error('Process restart failed:', error);
          setFailed(true);
          setLoading(false);
        }
      };

      return h('button', {
        className: 'dsh-restart-process-button',
        onClick: handleRestart,
        disabled: loading,
        'aria-label': '重启 DeepSeek Harness 进程',
        title: failed ? '进程重启失败（请确认 host 半身已加载并重试）' : '重启进程',
        style: buttonStyle(loading, failed),
      }, loading ? spinnerIcon() : powerIcon());
    }

    // ---- 挂到 composer dock 上的容器 ----------------------------------------

    function RestartDockButtons() {
      return h('div', {
        className: 'dsh-restart-dock-buttons',
        style: { display: 'flex', alignItems: 'center', gap: '4px' },
      }, h(ReloadPageButton), h(RestartProcessButton));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        return ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'deepseek-harness-restart',
          order: 6,
        }, RestartDockButtons));
      },
    };
  },
});
