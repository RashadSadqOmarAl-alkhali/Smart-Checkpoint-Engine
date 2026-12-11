/**
 * ============================================================================
 * PROJECT: Smart Workspace, Checkpoint Stacking & Context Continuity (SCCS v3.0)
 * CREATOR, AUTHOR & IP OWNER: Rashad Sadq Omar Al-Khali
 * ORIGIN DATE: Thursday, December 10, 2026
 * DIGITAL & INTELLECTUAL PROPERTY: All Rights Reserved to Rashad Sadq Omar Al-Khali
 * LICENSE: MIT License with Mandatory Author Attribution
 * ============================================================================
 */

(function () {
  if (document.getElementById('sccs-v3-workspace')) return;

  const IP_OWNER = 'Rashad Sadq Omar Al-Khali';
  const ORIGIN_DATE = '2026-12-10';
  const WORKSPACES_KEY = 'sccs_v3_pinned_workspaces';
  const ACTIVE_WS_KEY = 'sccs_v3_active_workspace_id';

  const WorkspaceManager = {
    getAll() {
      try { return JSON.parse(localStorage.getItem(WORKSPACES_KEY)) || {}; } catch { return {}; }
    },
    saveAll(data) { localStorage.setItem(WORKSPACES_KEY, JSON.stringify(data)); },
    getActiveId() { return localStorage.getItem(ACTIVE_WS_KEY) || null; },
    setActiveId(id) { localStorage.setItem(ACTIVE_WS_KEY, id); },
    createOrPinWorkspace(customTitle) {
      const all = this.getAll();
      const wsId = 'WS-' + Date.now();
      all[wsId] = {
        id: wsId,
        title: customTitle || 'مشروع مثبت جديد',
        pinned: true,
        createdAt: new Date().toISOString(),
        originReference: ORIGIN_DATE,
        ipOwner: IP_OWNER,
        checkpoints: [],
        rawArchive: {}
      };
      this.saveAll(all);
      this.setActiveId(wsId);
      return all[wsId];
    },
    renameWorkspace(wsId, newTitle) {
      const all = this.getAll();
      if (!all[wsId] || !newTitle.trim()) return false;
      all[wsId].title = newTitle.trim();
      all[wsId].updatedAt = new Date().toISOString();
      this.saveAll(all);
      return true;
    },
    getActiveWorkspace() {
      const all = this.getAll();
      const activeId = this.getActiveId();
      if (activeId && all[activeId]) return all[activeId];
      const keys = Object.keys(all);
      if (keys.length > 0) {
        this.setActiveId(keys[0]);
        return all[keys[0]];
      }
      return this.createOrPinWorkspace('المشروع الرئيسي المثبت');
    }
  };

  const CheckpointEngine = {
    autoExtractFromDOM() {
      const selectors = ['message-content', '[data-message-author-role]', '.conversation-turn', 'article'];
      let nodes = [];
      for (const sel of selectors) {
        const found = document.querySelectorAll(sel);
        if (found.length > 0) { nodes = Array.from(found); break; }
      }
      const texts = nodes.map((n) => n.innerText.trim()).filter(Boolean);
      if (texts.length === 0) return { idea: '', done: '', proposals: '', raw: '' };

      const summarize = (txt, lines = 2) =>
        txt.split('\n').map((l) => l.replace(/[#*`>-]/g, '').trim()).filter((l) => l.length > 12).slice(0, lines).join(' | ');

      return {
        idea: summarize(texts[0], 1),
        done: texts.length >= 2 ? summarize(texts[texts.length - 2], 2) : summarize(texts[0], 2),
        proposals: summarize(texts[texts.length - 1], 3),
        raw: texts.slice(-6).join('\n====================\n')
      };
    },
    addCheckpoint({ idea, done, proposals, nextStep, rawThread }) {
      const all = WorkspaceManager.getAll();
      const ws = WorkspaceManager.getActiveWorkspace();
      const prevCp = ws.checkpoints.length > 0 ? ws.checkpoints[ws.checkpoints.length - 1].id : 'START';
      const cpId = `CP-${String(ws.checkpoints.length + 1).padStart(2, '0')}`;

      const checkpointNode = {
        id: cpId,
        linkedFrom: prevCp,
        timestamp: new Date().toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        coreIdea: idea,
        completedWork: done,
        agreedProposals: proposals,
        nextLaunchPoint: nextStep,
        ipSignature: `Copyright (c) 2026 ${IP_OWNER} | Origin: ${ORIGIN_DATE}`
      };

      ws.checkpoints.push(checkpointNode);
      if (rawThread) ws.rawArchive[cpId] = rawThread;
      all[ws.id] = ws;
      WorkspaceManager.saveAll(all);
      return checkpointNode;
    }
  };

  const MemoryContinuity = {
    hidden: false,
    hidePastThreads(keepRecent = 2) {
      const selectors = ['message-content', '[data-message-author-role]', '.conversation-turn', 'article'];
      let nodes = [];
      for (const sel of selectors) {
        const found = document.querySelectorAll(sel);
        if (found.length > keepRecent) { nodes = Array.from(found); break; }
      }
      if (nodes.length <= keepRecent) return 0;
      const oldNodes = nodes.slice(0, nodes.length - keepRecent);
      this.hidden = !this.hidden;
      oldNodes.forEach((el) => { el.style.display = this.hidden ? 'none' : ''; });
      return this.hidden ? oldNodes.length : -oldNodes.length;
    },
    generateCohesiveSessionPrompt(includeFullArchive = false) {
      const ws = WorkspaceManager.getActiveWorkspace();
      if (ws.checkpoints.length === 0) return null;
      const latest = ws.checkpoints[ws.checkpoints.length - 1];

      let prompt = `=== [مساحة العمل المثبتة: "${ws.title}" | نظام SCCS v3.0 — ملكية: ${IP_OWNER}] ===\n`;
      prompt += `• الفكرة المحورية المترابطة: ${ws.checkpoints[0].coreIdea}\n`;
      prompt += `• عدد نقاط التوقف المكدسة: ${ws.checkpoints.length}\n\n`;
      prompt += `### السياق المتراكم الحاضر في ذاكرة النقاش:\n`;

      ws.checkpoints.forEach((cp) => {
        prompt += `[${cp.id} ← ${cp.linkedFrom}] (${cp.timestamp}):\n`;
        prompt += `  - ما تم إنجازه: ${cp.completedWork}\n`;
        prompt += `  - المقترحات والقرارات السابقة: ${cp.agreedProposals}\n`;
        prompt += `  - نقطة الانطلاق: ${cp.nextLaunchPoint}\n`;
      });

      prompt += `\n### قواعد الاستمرار والاتساق في هذه الجلسة:\n`;
      prompt += `1. ناقشني الآن وكأن جميع المحادثات والقرارات السابقة حاضرة وموجودة أمامك في هذه اللحظة.\n`;
      prompt += `2. حافظ على اتساق وتماسك الفكرة والمشروع (${ws.title}) دون إعادة سرد أو تكرار المحادثات السابقة.\n`;
      prompt += `3. لا تستعرض السجل النصي القديم إلا إذا طلبت منك ذلك صراحةً.\n`;
      prompt += `4. ابدأ معي فوراً من آخر نقطة توقف (${latest.id}): "${latest.nextLaunchPoint}".\n`;

      if (includeFullArchive) {
        prompt += `\n=== [السجل الخام المُستدعى عند الطلب الصريح] ===\n`;
        Object.entries(ws.rawArchive).forEach(([id, raw]) => {
          prompt += `\n--- أرشيف ${id} ---\n${raw}\n`;
        });
      }
      return prompt;
    }
  };

  const UI = {
    render() {
      const ws = WorkspaceManager.getActiveWorkspace();
      const box = document.createElement('div');
      box.id = 'sccs-v3-workspace';
      box.dir = 'rtl';
      box.style.cssText = `
        position: fixed; bottom: 14px; left: 14px; z-index: 999999;
        background: #0f172a; color: #f8fafc; border: 1px solid #334155;
        border-radius: 14px; padding: 14px; width: 345px;
        font-family: system-ui, -apple-system, sans-serif; font-size: 12.5px;
        box-shadow: 0 14px 34px rgba(0,0,0,0.55);
      `;

      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #1e293b; padding-bottom:8px; margin-bottom:8px;">
          <div>
            <span style="color:#38bdf8; font-weight:bold; font-size:13.5px;">📌 مساحة عمل مثبتة (SCCS v3.0)</span>
            <div style="font-size:10px; color:#94a3b8;">© ${IP_OWNER}</div>
          </div>
          <button id="sccs-close" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">✕</button>
        </div>

        <div style="display:flex; gap:5px; margin-bottom:8px;">
          <select id="sccs-ws-select" style="flex:1; padding:6px; border-radius:6px; background:#1e293b; color:#fff; border:1px solid #334155;"></select>
          <button id="sccs-rename-ws" style="background:#334155; color:#fff; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;">✏️ تسمية</button>
          <button id="sccs-new-ws" style="background:#0284c7; color:#fff; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;">+ تثبيت</button>
        </div>

        <button id="sccs-extract" style="width:100%; background:#1e293b; color:#38bdf8; border:1px solid #0284c7; padding:6px; border-radius:6px; cursor:pointer; margin-bottom:7px; font-weight:600;">
          ✨ استخلاص وربط السياق من النقاش الحالي
        </button>

        <div style="display:flex; flex-direction:column; gap:5px;">
          <input id="sccs-idea" placeholder="الفكرة الأساسية للمشروع..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-done" placeholder="ما تم إنجازه حتى الآن..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-prop" placeholder="المقترحات والقرارات السابقة..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-next" placeholder="نقطة الانطلاق التالية..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <button id="sccs-push-cp" style="background:#0284c7; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-weight:bold;">
            🔗 تكديس نقطة توقف في هذه المساحة
          </button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:8px;">
          <button id="sccs-launch" style="background:#059669; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-size:11.5px; font-weight:bold;">
            🚀 انطلاق بذاكرة حاضرة
          </button>
          <button id="sccs-hide-dom" style="background:#475569; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-size:11.5px;">
            👁️‍🗨️ إخفاء/إظهار السلاسل
نعم، هو الكود البرمجي الكامل والموثق باسمك (Rashad Sadq Omar Al-Khali) وتاريخ التأسيس الصحيح (2026-12-10)؛ وإليك النسخة الصافية منه في كتلة واحدة نظيفة لتسهيل النسخ واللصق في مستودعك دون أي انقطاع:
javascript
/**
 * ============================================================================
 * PROJECT: Smart Workspace, Checkpoint Stacking & Context Continuity (SCCS v3.0)
 * CREATOR, AUTHOR & IP OWNER: Rashad Sadq Omar Al-Khali
 * ORIGIN DATE: Thursday, December 10, 2026
 * DIGITAL & INTELLECTUAL PROPERTY: All Rights Reserved to Rashad Sadq Omar Al-Khali
 * LICENSE: MIT License with Mandatory Author Attribution
 * ============================================================================
 */

(function () {
  if (document.getElementById('sccs-v3-workspace')) return;

  const IP_OWNER = 'Rashad Sadq Omar Al-Khali';
  const ORIGIN_DATE = '2026-12-10';
  const WORKSPACES_KEY = 'sccs_v3_pinned_workspaces';
  const ACTIVE_WS_KEY = 'sccs_v3_active_workspace_id';

  const WorkspaceManager = {
    getAll() {
      try { return JSON.parse(localStorage.getItem(WORKSPACES_KEY)) || {}; } catch { return {}; }
    },
    saveAll(data) { localStorage.setItem(WORKSPACES_KEY, JSON.stringify(data)); },
    getActiveId() { return localStorage.getItem(ACTIVE_WS_KEY) || null; },
    setActiveId(id) { localStorage.setItem(ACTIVE_WS_KEY, id); },
    createOrPinWorkspace(customTitle) {
      const all = this.getAll();
      const wsId = 'WS-' + Date.now();
      all[wsId] = {
        id: wsId,
        title: customTitle || 'مشروع مثبت جديد',
        pinned: true,
        createdAt: new Date().toISOString(),
        originReference: ORIGIN_DATE,
        ipOwner: IP_OWNER,
        checkpoints: [],
        rawArchive: {}
      };
      this.saveAll(all);
      this.setActiveId(wsId);
      return all[wsId];
    },
    renameWorkspace(wsId, newTitle) {
      const all = this.getAll();
      if (!all[wsId] || !newTitle.trim()) return false;
      all[wsId].title = newTitle.trim();
      all[wsId].updatedAt = new Date().toISOString();
      this.saveAll(all);
      return true;
    },
    getActiveWorkspace() {
      const all = this.getAll();
      const activeId = this.getActiveId();
      if (activeId && all[activeId]) return all[activeId];
      const keys = Object.keys(all);
      if (keys.length > 0) {
        this.setActiveId(keys[0]);
        return all[keys[0]];
      }
      return this.createOrPinWorkspace('المشروع الرئيسي المثبت');
    }
  };

  const CheckpointEngine = {
    autoExtractFromDOM() {
      const selectors = ['message-content', '[data-message-author-role]', '.conversation-turn', 'article'];
      let nodes = [];
      for (const sel of selectors) {
        const found = document.querySelectorAll(sel);
        if (found.length > 0) { nodes = Array.from(found); break; }
      }
      const texts = nodes.map((n) => n.innerText.trim()).filter(Boolean);
      if (texts.length === 0) return { idea: '', done: '', proposals: '', raw: '' };

      const summarize = (txt, lines = 2) =>
        txt.split('\n').map((l) => l.replace(/[#*`>-]/g, '').trim()).filter((l) => l.length > 12).slice(0, lines).join(' | ');

      return {
        idea: summarize(texts[0], 1),
        done: texts.length >= 2 ? summarize(texts[texts.length - 2], 2) : summarize(texts[0], 2),
        proposals: summarize(texts[texts.length - 1], 3),
        raw: texts.slice(-6).join('\n====================\n')
      };
    },
    addCheckpoint({ idea, done, proposals, nextStep, rawThread }) {
      const all = WorkspaceManager.getAll();
      const ws = WorkspaceManager.getActiveWorkspace();
      const prevCp = ws.checkpoints.length > 0 ? ws.checkpoints[ws.checkpoints.length - 1].id : 'START';
      const cpId = `CP-${String(ws.checkpoints.length + 1).padStart(2, '0')}`;

      const checkpointNode = {
        id: cpId,
        linkedFrom: prevCp,
        timestamp: new Date().toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        coreIdea: idea,
        completedWork: done,
        agreedProposals: proposals,
        nextLaunchPoint: nextStep,
        ipSignature: `Copyright (c) 2026 ${IP_OWNER} | Origin: ${ORIGIN_DATE}`
      };

      ws.checkpoints.push(checkpointNode);
      if (rawThread) ws.rawArchive[cpId] = rawThread;
      all[ws.id] = ws;
      WorkspaceManager.saveAll(all);
      return checkpointNode;
    }
  };

  const MemoryContinuity = {
    hidden: false,
    hidePastThreads(keepRecent = 2) {
      const selectors = ['message-content', '[data-message-author-role]', '.conversation-turn', 'article'];
      let nodes = [];
      for (const sel of selectors) {
        const found = document.querySelectorAll(sel);
        if (found.length > keepRecent) { nodes = Array.from(found); break; }
      }
      if (nodes.length <= keepRecent) return 0;
      const oldNodes = nodes.slice(0, nodes.length - keepRecent);
      this.hidden = !this.hidden;
      oldNodes.forEach((el) => { el.style.display = this.hidden ? 'none' : ''; });
      return this.hidden ? oldNodes.length : -oldNodes.length;
    },
    generateCohesiveSessionPrompt(includeFullArchive = false) {
      const ws = WorkspaceManager.getActiveWorkspace();
      if (ws.checkpoints.length === 0) return null;
      const latest = ws.checkpoints[ws.checkpoints.length - 1];

      let prompt = `=== [مساحة العمل المثبتة: "${ws.title}" | نظام SCCS v3.0 — ملكية: ${IP_OWNER}] ===\n`;
      prompt += `• الفكرة المحورية المترابطة: ${ws.checkpoints[0].coreIdea}\n`;
      prompt += `• عدد نقاط التوقف المكدسة: ${ws.checkpoints.length}\n\n`;
      prompt += `### السياق المتراكم الحاضر في ذاكرة النقاش:\n`;

      ws.checkpoints.forEach((cp) => {
        prompt += `[${cp.id} ← ${cp.linkedFrom}] (${cp.timestamp}):\n`;
        prompt += `  - ما تم إنجازه: ${cp.completedWork}\n`;
        prompt += `  - المقترحات والقرارات السابقة: ${cp.agreedProposals}\n`;
        prompt += `  - نقطة الانطلاق: ${cp.nextLaunchPoint}\n`;
      });

      prompt += `\n### قواعد الاستمرار والاتساق في هذه الجلسة:\n`;
      prompt += `1. ناقشني الآن وكأن جميع المحادثات والقرارات السابقة حاضرة وموجودة أمامك في هذه اللحظة.\n`;
      prompt += `2. حافظ على اتساق وتماسك الفكرة والمشروع (${ws.title}) دون إعادة سرد أو تكرار المحادثات السابقة.\n`;
      prompt += `3. لا تستعرض السجل النصي القديم إلا إذا طلبت منك ذلك صراحةً.\n`;
      prompt += `4. ابدأ معي فوراً من آخر نقطة توقف (${latest.id}): "${latest.nextLaunchPoint}".\n`;

      if (includeFullArchive) {
        prompt += `\n=== [السجل الخام المُستدعى عند الطلب الصريح] ===\n`;
        Object.entries(ws.rawArchive).forEach(([id, raw]) => {
          prompt += `\n--- أرشيف ${id} ---\n${raw}\n`;
        });
      }
      return prompt;
    }
  };

  const UI = {
    render() {
      const ws = WorkspaceManager.getActiveWorkspace();
      const box = document.createElement('div');
      box.id = 'sccs-v3-workspace';
      box.dir = 'rtl';
      box.style.cssText = `
        position: fixed; bottom: 14px; left: 14px; z-index: 999999;
        background: #0f172a; color: #f8fafc; border: 1px solid #334155;
        border-radius: 14px; padding: 14px; width: 345px;
        font-family: system-ui, -apple-system, sans-serif; font-size: 12.5px;
        box-shadow: 0 14px 34px rgba(0,0,0,0.55);
      `;

      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #1e293b; padding-bottom:8px; margin-bottom:8px;">
          <div>
            <span style="color:#38bdf8; font-weight:bold; font-size:13.5px;">📌 مساحة عمل مثبتة (SCCS v3.0)</span>
            <div style="font-size:10px; color:#94a3b8;">© ${IP_OWNER}</div>
          </div>
          <button id="sccs-close" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">✕</button>
        </div>

        <div style="display:flex; gap:5px; margin-bottom:8px;">
          <select id="sccs-ws-select" style="flex:1; padding:6px; border-radius:6px; background:#1e293b; color:#fff; border:1px solid #334155;"></select>
          <button id="sccs-rename-ws" style="background:#334155; color:#fff; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;">✏️ تسمية</button>
          <button id="sccs-new-ws" style="background:#0284c7; color:#fff; border:none; padding:6px 8px; border-radius:6px; cursor:pointer;">+ تثبيت</button>
        </div>

        <button id="sccs-extract" style="width:100%; background:#1e293b; color:#38bdf8; border:1px solid #0284c7; padding:6px; border-radius:6px; cursor:pointer; margin-bottom:7px; font-weight:600;">
          ✨ استخلاص وربط السياق من النقاش الحالي
        </button>

        <div style="display:flex; flex-direction:column; gap:5px;">
          <input id="sccs-idea" placeholder="الفكرة الأساسية للمشروع..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-done" placeholder="ما تم إنجازه حتى الآن..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-prop" placeholder="المقترحات والقرارات السابقة..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <input id="sccs-next" placeholder="نقطة الانطلاق التالية..." style="padding:6px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:#fff;">
          <button id="sccs-push-cp" style="background:#0284c7; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-weight:bold;">
            🔗 تكديس نقطة توقف في هذه المساحة
          </button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:8px;">
          <button id="sccs-launch" style="background:#059669; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-size:11.5px; font-weight:bold;">
            🚀 انطلاق بذاكرة حاضرة
          </button>
          <button id="sccs-hide-dom" style="background:#475569; color:#fff; border:none; padding:7px; border-radius:6px; cursor:pointer; font-size:11.5px;">
            👁️‍🗨️ إخفاء/إظهار السلاسل
يُرجى استخدام الرمز البرمجي بحذر.
نقاط التوقف: ${ws.checkpoints.length}
استدعاء السجل الكامل


`;
document.body.appendChild(box);
this.refreshDropdown(box);
this.bind(box);
},
refreshDropdown(box) {
const select = box.querySelector('#sccs-ws-select');
const all = WorkspaceManager.getAll();
const active = WorkspaceManager.getActiveWorkspace();
select.innerHTML = '';
Object.values(all).forEach((w) => {
const opt = document.createElement('option');
opt.value = w.id;
opt.textContent = 📌 ${w.title} (${w.checkpoints.length});
if (w.id === active.id) opt.selected = true;
select.appendChild(opt);
});
box.querySelector('#sccs-info').textContent = نقاط التوقف: ${active.checkpoints.length};
},
toast(box, msg) {
box.querySelector('#sccs-toast').textContent = msg;
this.refreshDropdown(box);
},
bind(box) {
let cachedRaw = '';
box.querySelector('#sccs-close').onclick = () => box.remove();
box.querySelector('#sccs-ws-select').onchange = (e) => {
WorkspaceManager.setActiveId(e.target.value);
const ws = WorkspaceManager.getActiveWorkspace();
this.toast(box, تم الانتقال إلى المساحة المثبتة: "${ws.title}");
};
box.querySelector('#sccs-rename-ws').onclick = () => {
const ws = WorkspaceManager.getActiveWorkspace();
const newName = prompt('أدخل الاسم الجديد للمحادثة المثبتة:', ws.title);
if (newName && WorkspaceManager.renameWorkspace(ws.id, newName)) {
this.toast(box, ✅ تمت إعادة التسمية إلى: "${newName.trim()}");
}
};
box.querySelector('#sccs-new-ws').onclick = () => {
const name = prompt('أدخل اسم المشروع الجديد لتثبيته:', 'مشروع جديد');
if (name) {
WorkspaceManager.createOrPinWorkspace(name.trim());
this.toast(box, 📌 تم تثبيت مساحة جديدة باسم: "${name.trim()}");
}
};
box.querySelector('#sccs-extract').onclick = () => {
const ext = CheckpointEngine.autoExtractFromDOM();
const ws = WorkspaceManager.getActiveWorkspace();
box.querySelector('#sccs-idea').value = ws.checkpoints.length > 0 ? ws.checkpoints[0].coreIdea : ext.idea;
box.querySelector('#sccs-done').value = ext.done;
box.querySelector('#sccs-prop').value = ext.proposals;
cachedRaw = ext.raw;
this.toast(box, '✨ تم استخلاص السياق وربطه بمساحة المشروع.');
};
box.querySelector('#sccs-push-cp').onclick = () => {
const idea = box.querySelector('#sccs-idea').value.trim();
const done = box.querySelector('#sccs-done').value.trim();
const proposals = box.querySelector('#sccs-prop').value.trim();
const nextStep = box.querySelector('#sccs-next').value.trim();
if (!done && !nextStep) {
this.toast(box, '⚠️ اكتب ما تم إنجازه أو نقطة الانطلاق التالية.');
return;
}
const cp = CheckpointEngine.addCheckpoint({
idea: idea || WorkspaceManager.getActiveWorkspace().title,
done: done || 'استكمال المرحلة',
proposals: proposals || 'اعتماد المقترحات السابقة',
nextStep: nextStep || 'المتابعة المباشرة',
rawThread: cachedRaw
});
['#sccs-done', '#sccs-prop', '#sccs-next'].forEach((id) => (box.querySelector(id).value = ''));
cachedRaw = '';
this.toast(box, 🔗 تم تكديس (${cp.id}) وربطها بـ (${cp.linkedFrom}).);
};
box.querySelector('#sccs-launch').onclick = async () => {
const promptText = MemoryContinuity.generateCohesiveSessionPrompt(false);
if (!promptText) { this.toast(box, '⚠️ لا توجد نقاط توقف في هذه المساحة بعد.'); return; }
try {
await navigator.clipboard.writeText(promptText);
this.toast(box, '🚀 تم نسخ سياق الانطلاق! الصقه في جلسة جديدة ليكمل معك فوراً.');
} catch { prompt('انسخ سياق الانطلاق للجلسة الجديدة:', promptText); }
};
box.querySelector('#sccs-recall-raw').onclick = async () => {
const fullText = MemoryContinuity.generateCohesiveSessionPrompt(true);
if (!fullText) { this.toast(box, '⚠️ لا يوجد سجل مؤرشف للاستدعاء.'); return; }
try {
await navigator.clipboard.writeText(fullText);
this.toast(box, '📂 تم استدعاء ونسخ السجل الكامل بناءً على طلبك.');
} catch { prompt('السجل الكامل المُستدعى:', fullText); }
};
box.querySelector('#sccs-hide-dom').onclick = () => {
const count = MemoryContinuity.hidePastThreads(2);
if (count > 0) this.toast(box, 👁️‍🗨️ تم إخفاء ${count} رسالة قديمة مع إبقاء ذاكرتها حاضرة.);
else if (count < 0) this.toast(box, '👁️ تم إظهار السلاسل المخفية.');
else this.toast(box, 'الواجهة خفيفة بالفعل.');
};
}
};
UI.render();
})();

---

### خطواتك السريعة في صفحة GitHub المفتوحة أمامك الآن:
1. اضغط على أيقونة **النسخ** أعلى يسار مربع الكود أعلاه.
2. انتقل لصفحة GitHub، واكتب في خانة `Name your file...` الاسم: **`smart-workspace-sccs-v3.js`**.
3. الصق الكود في الخانة السوداء بالأسفل، ثم اضغط الزر الأخضر **`Commit changes...`** مرتين للحفظ.

<FollowUp>
أخبرني بمجرد حفظ الملف على **GitHub** لنضيف معاً ملف التعريف **`README.md`** وتكون صفحتك مكتملة 100%.
</FollowUp>
