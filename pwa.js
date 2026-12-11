// Additions for the GitHub Pages copy: home-screen app, settings, Garmin via the Claude API, zones on this phone.
// Keys and tokens are kept only in this browser's localStorage. Nothing secret is in the repository.
(() => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (window.claude && window.claude.use) return; // inside claude.ai the connector and database already work

  const $ = id => document.getElementById(id);
  const CFG = 'corridas-settings', ZONES = 'corridas-zones';
  const DEFAULT_MODEL = 'claude-opus-5-5';
  const load = () => { try { return JSON.parse(localStorage.getItem(CFG) || '{}'); } catch (e) { return {}; } };
  const cfg = () => Object.assign({model: DEFAULT_MODEL}, load());

  // ---------- Garmin through the Claude API's MCP connector ----------
  function parseResult(block) {
    const parts = Array.isArray(block.content) ? block.content : [{type: 'text', text: String(block.content || '')}];
    const text = parts.filter(p => p.type === 'text').map(p => p.text).join('\n');
    if (block.is_error) throw new Error('Garmin: ' + (text || 'tool error'));
    try { return JSON.parse(text); } catch (e) { return text; }
  }
  async function call(tool, input) {
    const c = cfg();
    const body = {
      model: c.model || DEFAULT_MODEL,
      max_tokens: 16000,
      output_config: {effort: 'low'},
      fallbacks: 'default',
      system: 'You relay one call to a Garmin MCP tool for a training-plan page. Call the named tool exactly once with exactly the JSON input given, unchanged. Do not call any other tool. After the result, reply with the single word done.',
      messages: [{role: 'user', content: `Tool: ${tool}\nInput JSON:\n${JSON.stringify(input)}`}],
      mcp_servers: [{type: 'url', url: c.mcpUrl, name: 'garmin', authorization_token: c.mcpToken || undefined}],
      tools: [{type: 'mcp_toolset', mcp_server_name: 'garmin', default_config: {enabled: false}, configs: {[tool]: {enabled: true}}}]
    };
    let res;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': c.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'mcp-client-2025-11-20,server-side-fallback-2026-07-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify(body)
      });
    } catch (e) { throw new Error('No connection to the Claude API. Check your internet and try again.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.error && data.error.message) || res.statusText;
      if (res.status === 401) throw new Error('Claude API key rejected. Check it in ⚙ Settings.');
      if (res.status === 429) throw new Error('Claude API rate limit. Wait a minute and try again.');
      throw new Error(`Claude API error ${res.status}: ${msg}`);
    }
    if (data.stop_reason === 'refusal') throw new Error('Claude declined this request. Try again, or use the plan on claude.ai.');
    const blocks = data.content || [];
    const result = blocks.find(b => b.type === 'mcp_tool_result');
    if (!result) throw new Error(`Garmin tool "${tool}" was not called. Check the Garmin server URL and token in ⚙ Settings.`);
    return parseResult(result);
  }
  window.CoachRemote = {ready: () => { const c = load(); return !!(c.apiKey && c.mcpUrl); }, call};

  // ---------- Settings screen ----------
  const css = document.createElement('style');
  css.textContent = `
#gear{position:fixed;top:calc(10px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:20;width:44px;height:44px;border-radius:50%;border:1px solid #ffffff33;background:#14212bcc;color:#fff;font-size:22px;cursor:pointer}
#gear:focus-visible{outline:3px solid var(--red)}
#setdlg{border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);width:min(520px,calc(100vw - 24px));padding:20px}
#setdlg::backdrop{background:#0009}
#setdlg h3{margin-bottom:6px}#setdlg p{font-size:14px;color:var(--mut);margin:6px 0}
#setdlg .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}`;
  document.head.appendChild(css);
  const gear = document.createElement('button');
  gear.id = 'gear'; gear.type = 'button'; gear.setAttribute('aria-label', 'Settings'); gear.textContent = '⚙';
  const dlg = document.createElement('dialog');
  dlg.id = 'setdlg';
  dlg.innerHTML = `
<form method="dialog" id="setform">
  <h3>Settings</h3>
  <p>Used by “Update Garmin” on this page. Saved only on this device, never sent anywhere except the Claude API.</p>
  <label for="s-key">Claude API key</label>
  <input id="s-key" type="password" autocomplete="off" placeholder="sk-ant-…">
  <label for="s-url">Garmin MCP server URL</label>
  <input id="s-url" type="url" autocomplete="off" placeholder="https://…/mcp">
  <label for="s-tok">Garmin MCP bearer token</label>
  <input id="s-tok" type="password" autocomplete="off">
  <label for="s-model">Claude model</label>
  <input id="s-model" type="text" autocomplete="off" placeholder="${DEFAULT_MODEL}">
  <p>Each Garmin step is one Claude API request, billed to the key's Console account.</p>
  <div class="row">
    <button class="b go" value="save" id="s-save">Save</button>
    <button class="b" value="cancel" formnovalidate>Cancel</button>
    <button class="b" type="button" id="s-clear">Erase from this device</button>
  </div>
</form>`;
  document.body.append(gear, dlg);
  gear.onclick = () => {
    const c = load();
    $('s-key').value = c.apiKey || ''; $('s-url').value = c.mcpUrl || '';
    $('s-tok').value = c.mcpToken || ''; $('s-model').value = c.model || '';
    dlg.showModal();
  };
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'save') return;
    localStorage.setItem(CFG, JSON.stringify({
      apiKey: $('s-key').value.trim(), mcpUrl: $('s-url').value.trim(),
      mcpToken: $('s-tok').value.trim(), model: $('s-model').value.trim() || DEFAULT_MODEL
    }));
    refreshPanel();
  });
  $('s-clear').onclick = () => { localStorage.removeItem(CFG); ['s-key', 's-url', 's-tok', 's-model'].forEach(i => $(i).value = ''); refreshPanel(); };

  // ---------- Garmin panel hint ----------
  const hint = document.createElement('p');
  hint.className = 'small'; hint.style.margin = '10px 0 0';
  const sync = $('sync'); if (sync) sync.parentElement.after(hint);
  function refreshPanel() {
    hint.innerHTML = window.CoachRemote.ready()
      ? 'Connected through your Claude API key.'
      : 'Not set up on this device. Tap <b>⚙</b> to add your Claude API key and Garmin server, or <a href="https://claude.ai/artifact/NkmtdqSKKPq7EoZFGFrcxX" target="_blank" rel="noopener">open the plan on claude.ai</a>.';
  }
  refreshPanel();

  // ---------- Zones saved on this device ----------
  const save = $('savez');
  if (save) {
    save.addEventListener('click', () => {
      const aet = parseInt($('aet').value, 10), lt = parseInt($('lt').value, 10) || null;
      if (!(aet > 100 && aet < 200) || (lt && !(lt > aet && lt < 210))) return;
      localStorage.setItem(ZONES, JSON.stringify({aet, lt}));
      setTimeout(() => { $('zmsg').textContent = ' Saved on this device.'; }, 0);
    });
    try {
      const z = JSON.parse(localStorage.getItem(ZONES) || 'null');
      if (z && z.aet) { $('aet').value = z.aet; $('lt').value = z.lt || ''; save.click(); setTimeout(() => { $('zmsg').textContent = ''; }, 0); }
    } catch (e) {}
  }
})();
