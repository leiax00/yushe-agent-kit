// 由 src/dsh/client/ 编译（npm run build:client），勿直接修改
"use strict";
var YusheAgentKitClient = (() => {
  // src/dsh/client/shared/lib/runtime.ts
  var React;
  var createPortal;
  function installRuntime(react, dom) {
    React = react;
    createPortal = dom.createPortal.bind(dom);
  }

  // src/dsh/client/app/constants.ts
  var BUNDLE_NAME = "@leiax00/yushe-agent-kit";
  var CONFIG_ROW_ID = "yushe-agent-kit";
  var KIT_PANELS = ["basic", "skills", "presets"];
  var ROWS = [
    { id: "yushe-agent-kit-skills", panels: ["skills"], summaryKey: "summarySkills" },
    { id: "yushe-agent-kit-presets", panels: ["presets"], summaryKey: "summaryPresets" }
  ];
  var CATALOG_ROUTE = "/yushe-agent-kit/catalog";
  var NS = "yushe-agent-kit";
  var INHERIT = "inherit";

  // src/dsh/client/shared/i18n/locales/zh.ts
  var zh = {
    // ---- 入口与外壳
    settingsNav: "语枢套件",
    sectionTitle: "语枢套件",
    sectionDesc: "技能与 Agent 预设的配置。改动自动保存，保存后即时生效。",
    configTitle: "套件配置",
    cardDesc: "技能与 Agent 预设的套件配置，改动自动保存、即时生效。下方与套件同名的组件只承载这份配置，本身没有设置项。",
    summarySkills: "套件自带技能的开关与调用方",
    summaryPresets: "通用 subagent 与各领域 Agent 的模型路由",
    tabBasic: "基础配置",
    tabSkills: "技能配置",
    tabPresets: "Agent 预设配置",
    basicPlaceholder: "套件级通用设置（如各类总开关）将放在这里，目前暂无可配置项。",
    // ---- 通用：加载 / 只读 / 自动保存
    loading: "正在读取配置…",
    unavailable: "套件配置暂不可用：承载它的组件「语枢套件」未启用或尚未就绪，可在「插件」里查看它的状态",
    readonly: "当前配置只读（宿主未开放写入）",
    autoSaveNote: "改动自动保存，保存后即时生效",
    saving: "保存中…",
    saveRejected: "有一处修改没能保存，已恢复为当前已保存的配置",
    retry: "重试",
    dropChange: "放弃这次修改",
    tabUnsaved: "有修改还没保存",
    tabFailed: "保存失败",
    clearFilter: "清除筛选",
    noMatch: "没有匹配的模型",
    // ---- Agent 预设
    noRoutes: "暂无领域专线",
    fallback: "通用默认路由",
    fallbackHint: "通用 subagent 未另行指定模型时使用",
    agents: "领域 Agent",
    inherit: "跟随会话模型",
    inheritHint: "不指定模型，跟随发起派发的会话所用的模型",
    provider: "提供方",
    model: "模型",
    enabled: "启用",
    enabledHint: "关闭后该专线不出现在主力预设的派发工具里",
    emptyRoute: "未填写时仍跟随会话模型",
    incompleteNamed: "有路由没填全（提供方与模型要同时填写），填全后自动保存：{names}",
    incompleteHidden: "（有未填全的 Agent 被筛选隐藏了）",
    chainKept: "含候选链（{n} 个候选，按序探测）：此时提供方 / 模型不生效，本面板不编辑候选链",
    rules: "所选模型不在宿主模型目录中时（例如后来被移除），该路由自动退回「跟随会话模型」。",
    presetBroken: "预设注册异常：",
    filterAgents: "筛选 Agent 预设",
    agentCount: "匹配 {m} / {n} 个 Agent",
    noMatchAgents: "没有匹配的 Agent 预设，换个关键词试试",
    savedPresets: "已保存，预设已按新路由重新注册",
    // ---- 模型下拉
    catalogLoading: "正在读取模型目录…",
    catalogEmpty: "模型目录为空：可在「模型」设置里添加或获取可用模型",
    catalogFailed: "模型目录读取失败，可直接填写提供方与模型：",
    notListedSuffix: "（不在当前模型目录中）",
    searchModels: "搜索模型",
    clearSearch: "清除搜索",
    pickModel: "选择模型",
    // ---- 技能
    skillsLoading: "正在读取技能清单…",
    skillsFailed: "技能清单读取失败：",
    skillsEmpty: "套件里没有技能",
    skillsStale: "技能配置尚未就绪：宿主半还是旧结构，重启宿主后可用",
    filterSkills: "筛选技能",
    skillCount: "匹配 {m} / {n} 个技能",
    noMatchSkills: "没有匹配的技能，换个关键词试试",
    skillEnabledHint: "关闭后模型看不到这个技能，也不能用 / 调用",
    invocationLabel: "调用方",
    optAll: "全部",
    optModel: "模型调用",
    optUser: "用户调用",
    optNeither: "不开放调用",
    skillBroken: "无法加载：",
    skillOffNote: "已关闭：模型看不到这个技能，也不能用 / 调用。调用方式会保留，重新开启后照旧生效。",
    nobodyMayInvoke: "模型与用户都已关闭：这个技能实际上不会出现。",
    offTag: "已关闭",
    nobodyTag: "未开放调用",
    skillsRules: "只关掉「模型可调用」的技能，仍可在输入框里用 / 加技能名手动调用；项目或用户目录里的同名技能不受这里的开关影响。",
    savedSkills: "已保存，技能清单已更新",
    // ---- 领域名（预设 id 的兜底译名；名册可用时不用）
    "domain.yx-backend": "后端工程",
    "domain.yx-frontend": "前端工程",
    "domain.yx-docs": "文档与交付"
  };

  // src/dsh/client/shared/i18n/locales/en.ts
  var en = {
    // ---- Entries & shell
    settingsNav: "Yushe agent kit",
    sectionTitle: "Yushe agent kit",
    sectionDesc: "Skills and agent presets. Changes are saved automatically and take effect once saved.",
    configTitle: "Kit configuration",
    cardDesc: "Kit-wide skills and agent presets; changes are saved automatically and take effect once saved. The component below that carries the kit's own name only holds this configuration and has no settings of its own.",
    summarySkills: "Which shipped skills are on, and who may invoke them",
    summaryPresets: "Model routes of the generic subagent and each domain agent",
    tabBasic: "Basics",
    tabSkills: "Skills",
    tabPresets: "Agent presets",
    basicPlaceholder: "Kit-wide settings, such as master switches, will appear here; none are available yet.",
    // ---- Shared: loading / read-only / auto-save
    loading: "Loading configuration…",
    unavailable: "Kit configuration is unavailable: the component named after the kit, which holds it, is off or not ready yet (see its state under Plugins)",
    readonly: "Configuration is read-only (host refused writes)",
    autoSaveNote: "Changes are saved automatically and take effect once saved",
    saving: "Saving…",
    saveRejected: "A change could not be saved and was rolled back to the saved configuration",
    retry: "Retry",
    dropChange: "Drop it",
    tabUnsaved: "Not saved yet",
    tabFailed: "Save failed",
    clearFilter: "Clear filter",
    noMatch: "No matching model",
    // ---- Agent presets
    noRoutes: "No domain agents configured",
    fallback: "Generic default",
    fallbackHint: "Used by the generic subagent unless it picks a model itself",
    agents: "Domain agents",
    inherit: "Follow session model",
    inheritHint: "Name no model; follow the model of the session that spawns",
    provider: "Provider",
    model: "Model",
    enabled: "Enabled",
    enabledHint: "When off, this agent is no longer available in the lead preset's delegation tools",
    emptyRoute: "Falls back to the session model while left blank",
    incompleteNamed: "Some routes are incomplete (a named route needs both the provider and the model); they save once complete: {names}",
    incompleteHidden: " (a filtered-out agent is incomplete)",
    chainKept: "Has a candidate chain ({n} candidates, probed in order): provider / model stay unused, and this panel does not edit the chain",
    rules: "A model missing from the Host catalog (removed later, for example) makes the route fall back to following the session model.",
    presetBroken: "Preset failed to activate: ",
    filterAgents: "Filter agent presets",
    agentCount: "{m} of {n} agents",
    noMatchAgents: "No agent preset matches; try another keyword",
    savedPresets: "Saved; presets re-registered with the new routes",
    // ---- Model picker
    catalogLoading: "Loading the model catalog…",
    catalogEmpty: "The model catalog is empty: add or discover models under Models",
    catalogFailed: "The model catalog could not be read; type the provider and model instead: ",
    notListedSuffix: " (not in the current model catalog)",
    searchModels: "Search models",
    clearSearch: "Clear search",
    pickModel: "Choose a model",
    // ---- Skills
    skillsLoading: "Loading the skill list…",
    skillsFailed: "The skill list could not be read: ",
    skillsEmpty: "The kit ships no skills",
    skillsStale: "Skill settings are not ready yet: the host half still has the old layout; restart the host",
    filterSkills: "Filter skills",
    skillCount: "{m} of {n} skills",
    noMatchSkills: "No skill matches; try another keyword",
    skillEnabledHint: "When off, the model no longer sees this skill and / cannot invoke it",
    invocationLabel: "Invocation",
    optAll: "All",
    optModel: "Model invoke",
    optUser: "User invoke",
    optNeither: "Neither",
    skillBroken: "Cannot be loaded: ",
    skillOffNote: "Off: the model no longer sees this skill and / cannot invoke it. The invocation switches are kept and apply again once it is back on.",
    nobodyMayInvoke: "Neither the model nor the user may invoke it: this skill does not show up anywhere.",
    offTag: "Off",
    nobodyTag: "Not invocable",
    skillsRules: 'A skill that only turns off "Model may invoke" stays available as / plus its name. Same-name skills in project or user directories ignore the switches here.',
    savedSkills: "Saved; the skill list is updated",
    // ---- Domain names (fallback titles per preset id; unused while the roster is available)
    "domain.yx-backend": "Backend",
    "domain.yx-frontend": "Frontend",
    "domain.yx-docs": "Docs"
  };

  // src/dsh/client/shared/i18n/dictionaries.ts
  var DICTIONARIES = { zh, en };

  // src/dsh/client/shared/hooks/useTouchUI.ts
  var TOUCH_QUERY = "(hover: none), (pointer: coarse)";
  var touched = false;
  function isTouchUI() {
    return touched || window.matchMedia?.(TOUCH_QUERY)?.matches === true;
  }
  function armTouch() {
    const mark = () => {
      touched = true;
    };
    window.addEventListener("touchstart", mark, { capture: true, passive: true });
    return () => {
      window.removeEventListener("touchstart", mark, { capture: true });
      touched = false;
    };
  }

  // src/dsh/client/features/config/context.tsx
  var context = null;
  var getContext = () => context ??= React.createContext(null);
  function ClientProvider({ env, children }) {
    const Ctx = getContext();
    return /* @__PURE__ */ React.createElement(Ctx.Provider, { value: env }, children);
  }
  function useClient() {
    const env = React.useContext(getContext());
    if (env === null) throw new Error("yushe-agent-kit: component rendered outside ClientProvider");
    return env;
  }
  var useT = () => useClient().t;

  // src/dsh/client/features/config/autosave.ts
  var TYPING_PAUSE = 300;
  var sectionState = () => ({ patches: [], source: null, status: "idle", error: null, failed: null, running: false, timer: 0 });
  function createAutosave() {
    const state = { presets: sectionState(), skills: sectionState() };
    let version = 0;
    const listeners = /* @__PURE__ */ new Set();
    const notify = () => {
      version += 1;
      for (const listener of [...listeners]) listener();
    };
    const fail = (key, error) => {
      const current = state[key];
      current.failed = { patches: [...current.failed?.patches ?? [], ...current.patches.splice(0)], source: current.source };
      current.error = error;
      current.status = "failed";
      notify();
    };
    const flush = (key) => {
      const current = state[key];
      if (current.running) return;
      current.running = true;
      void (async () => {
        try {
          let retried = false;
          while (current.patches.length > 0) {
            const source = current.source;
            const server = source === null ? null : source.server();
            if (source === null || server === null) {
              fail(key, { kind: "unavailable" });
              break;
            }
            const desired = current.patches.reduce((value, change) => change(value), server);
            if (source.equal(desired, server)) {
              current.patches.splice(0);
              current.status = retried ? "saved" : "idle";
              notify();
              break;
            }
            if (!source.valid(desired)) {
              current.status = "blocked";
              notify();
              break;
            }
            const count = current.patches.length;
            current.status = "saving";
            notify();
            let outcome;
            try {
              outcome = await source.save(desired) ? true : false;
            } catch (error) {
              outcome = { kind: "error", message: error instanceof Error ? error.message : String(error) };
            }
            if (outcome === true) {
              current.patches.splice(0, count);
              current.status = "saved";
              notify();
            } else if (outcome === false && !retried) {
              retried = true;
            } else {
              fail(key, outcome === false ? { kind: "rejected" } : outcome);
              break;
            }
          }
        } finally {
          current.running = false;
        }
      })();
    };
    const edit = (key, source, change, quiet = false) => {
      const current = state[key];
      current.source = source;
      current.patches.push(change);
      current.error = null;
      clearTimeout(current.timer);
      if (quiet) {
        current.timer = setTimeout(() => {
          current.timer = 0;
          flush(key);
        }, TYPING_PAUSE);
        notify();
        return;
      }
      current.timer = 0;
      current.status = "saving";
      notify();
      flush(key);
    };
    const settle = (key) => {
      const current = state[key];
      if (current.timer !== 0) {
        clearTimeout(current.timer);
        current.timer = 0;
      }
      if (current.patches.length > 0 && !current.running && current.status !== "saving") {
        current.status = "saving";
        notify();
      }
      flush(key);
    };
    const retry = (key) => {
      const current = state[key];
      if (current.failed === null || current.failed.patches.length === 0) return;
      current.source = current.failed.source;
      current.patches.push(...current.failed.patches);
      current.failed = null;
      current.error = null;
      current.status = "saving";
      notify();
      flush(key);
    };
    const giveUp = (key) => {
      const current = state[key];
      current.failed = null;
      if (current.status === "failed") current.status = "idle";
      notify();
    };
    const needsAttention = (key) => {
      const current = state[key];
      return current !== void 0 && (current.status === "blocked" || current.status === "failed" || current.failed !== null);
    };
    const useVersion = () => React.useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      () => version,
      () => version
    );
    return { state, edit, settle, retry, giveUp, needsAttention, useVersion };
  }
  function useDraft(autosave, key, server, clone) {
    const version = autosave.useVersion();
    const patches = autosave.state[key].patches;
    return React.useMemo(
      () => server === null || patches.length === 0 ? server : patches.reduce((value, change) => change(value), clone(server)),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [server, version, clone]
    );
  }

  // src/dsh/client/shared/hooks/useRemoteStore.ts
  function createRemoteStore(initial) {
    const blank = () => ({ status: "idle", error: "", ...initial });
    const store = {
      state: blank(),
      source: null,
      listeners: /* @__PURE__ */ new Set(),
      inflight: null,
      generation: 0,
      getSnapshot: () => store.state,
      subscribe(listener) {
        store.listeners.add(listener);
        return () => {
          store.listeners.delete(listener);
        };
      },
      set(state) {
        store.state = state;
        for (const listener of [...store.listeners]) listener();
      },
      attach(source) {
        if (store.source === null) store.source = source;
      },
      detach() {
        store.generation += 1;
        store.source = null;
        store.inflight = null;
        store.set(blank());
      },
      async load(force = false) {
        if (store.source === null || !force && store.state.status === "ready") return void 0;
        if (store.inflight !== null) return store.inflight;
        const generation = store.generation;
        const source = store.source;
        store.set({ ...store.state, status: "loading", error: "" });
        store.inflight = (async () => {
          try {
            const response = await source.read();
            if (generation !== store.generation) return;
            if (response.ok) store.set({ status: "ready", error: "", ...source.project(response.value) });
            else store.set({ ...store.state, status: "error", error: `${response.error?.code ?? ""} ${response.error?.message ?? ""}`.trim() });
          } catch (error) {
            if (generation !== store.generation) return;
            store.set({ ...store.state, status: "error", error: error instanceof Error ? error.message : String(error) });
          } finally {
            if (generation === store.generation) store.inflight = null;
          }
        })();
        return store.inflight;
      },
      refresh() {
        if (store.listeners.size > 0) return store.load(true);
        store.set({ ...store.state, status: "idle" });
        return void 0;
      },
      reset() {
        store.generation += 1;
        store.inflight = null;
        store.set(blank());
        if (store.listeners.size > 0) return store.load(true);
        return void 0;
      }
    };
    return store;
  }
  function useRemoteStore(store) {
    const value = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
    React.useEffect(() => {
      void store.load();
    }, [store]);
    return value;
  }

  // src/dsh/client/features/config/stores.ts
  function createStores() {
    return {
      catalog: createRemoteStore({ groups: [] }),
      roster: createRemoteStore({ rows: [] }),
      skillCatalog: createRemoteStore({ skills: [] })
    };
  }

  // src/dsh/client/shared/hooks/useForm.ts
  function useForm(form) {
    return React.useSyncExternalStore(
      (listener) => form.subscribe(listener),
      () => form.getSnapshot(),
      () => form.getSnapshot()
    );
  }

  // src/dsh/client/shared/components/SegmentedTabs.tsx
  var PILL_ATTR = "data-pill";
  var PILL_PROPERTIES = ["--yak-pill-x", "--yak-pill-y", "--yak-pill-w", "--yak-pill-h"];
  function placePill(group) {
    if (group === null) return;
    const item = group.querySelector(":scope > [data-active]");
    const box = group.getBoundingClientRect();
    if (item === null || group.offsetWidth === 0 || box.width === 0) {
      group.removeAttribute(PILL_ATTR);
      for (const property of PILL_PROPERTIES) group.style.removeProperty(property);
      return;
    }
    const scale = box.width / group.offsetWidth;
    const itemBox = item.getBoundingClientRect();
    const values = [
      (itemBox.left - box.left) / scale - group.clientLeft,
      (itemBox.top - box.top) / scale - group.clientTop,
      itemBox.width / scale,
      itemBox.height / scale
    ];
    values.forEach((value, index) => {
      group.style.setProperty(PILL_PROPERTIES[index], `${Math.round(value * 100) / 100}px`);
    });
    if (!group.hasAttribute(PILL_ATTR)) group.setAttribute(PILL_ATTR, "");
  }
  function SegmentedTabs({ tabs, value, onChange, idPrefix, "aria-label": ariaLabel }) {
    const groupRef = React.useRef(null);
    React.useLayoutEffect(() => {
      placePill(groupRef.current);
    }, [value, tabs.length]);
    React.useLayoutEffect(() => {
      const group = groupRef.current;
      if (group === null || typeof ResizeObserver === "undefined") return void 0;
      const observer = new ResizeObserver(() => {
        placePill(group);
      });
      observer.observe(group);
      for (const item of Array.from(group.children)) observer.observe(item);
      return () => {
        observer.disconnect();
      };
    }, []);
    const onKeyDown = (event) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
      const current = buttons.indexOf(event.target.closest('[role="tab"]'));
      if (current < 0 || buttons.length === 0) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + (event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      onChange(tabs[next].key);
      buttons[next]?.focus();
    };
    return /* @__PURE__ */ React.createElement("div", { ref: groupRef, className: "yak-tabs yak-ui", role: "tablist", "aria-label": ariaLabel, onKeyDown }, tabs.map((tab) => {
      const active = tab.key === value;
      return /* @__PURE__ */ React.createElement(
        "button",
        {
          key: tab.key,
          type: "button",
          role: "tab",
          id: `${idPrefix}-${tab.key}`,
          "aria-selected": active,
          "aria-controls": `${idPrefix}-panel`,
          "data-active": active ? "true" : void 0,
          tabIndex: active ? 0 : -1,
          className: "yak-tab",
          onClick: () => onChange(tab.key)
        },
        /* @__PURE__ */ React.createElement("span", { className: "yak-tabLabel", "data-marked": tab.marked ? "true" : void 0 }, tab.label, tab.marked ? /* @__PURE__ */ React.createElement("span", { className: "yak-sr-only" }, "（", tab.marked, "）") : null)
      );
    }));
  }
  var panelId = (idPrefix) => `${idPrefix}-panel`;

  // src/dsh/client/shared/lib/cn.ts
  function cn(...parts) {
    return parts.filter(Boolean).join(" ");
  }

  // src/dsh/client/shared/components/Text.tsx
  var toneClass = {
    status: "text-13 text-ink-3",
    hint: "text-12 leading-relaxed text-ink-faint",
    error: "text-12 text-danger"
  };
  function Note({ tone = "status", alert = false, id, title, className, children }) {
    return /* @__PURE__ */ React.createElement("p", { id, title, role: alert ? "alert" : "status", className: cn("yak-ui m-0", toneClass[tone], className) }, children);
  }
  function LinkButton({ className, ...props }) {
    return /* @__PURE__ */ React.createElement("button", { type: "button", className: cn("yak-ui appearance-none bg-transparent border-0 p-0 ml-2 text-13 text-ink underline cursor-pointer", className), ...props });
  }

  // node_modules/.cache/yak-client/tailwind.css
  var tailwind_default = `/*! tailwindcss v4.3.5 | MIT License | https://tailwindcss.com */
@layer properties;
@layer theme {
  :root, :host {
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
    --spacing: 0.25rem;
    --font-weight-normal: 400;
    --font-weight-medium: 500;
    --font-weight-semibold: 600;
    --leading-normal: 1.5;
    --leading-relaxed: 1.625;
    --default-transition-duration: 150ms;
    --default-transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border-width: 0;
}
.yak-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border-width: 0;
}
.absolute {
  position: absolute;
}
.fixed {
  position: fixed;
}
.relative {
  position: relative;
}
.sticky {
  position: sticky;
}
.top-0 {
  top: 0px;
}
.top-1 {
  top: var(--spacing);
}
.top-1\\/2 {
  top: calc(1 / 2 * 100%);
}
.right-1 {
  right: var(--spacing);
}
.z-10 {
  z-index: 10;
}
.z-60 {
  z-index: 60;
}
.z-70 {
  z-index: 70;
}
.z-\\[1101\\] {
  z-index: 1101;
}
.z-\\[1102\\] {
  z-index: 1102;
}
.z-\\[1103\\] {
  z-index: 1103;
}
.col-\\[1\\/-1\\] {
  grid-column: 1/-1;
}
.m-0 {
  margin: 0px;
}
.mt-0 {
  margin-top: 0px;
}
.mt-0\\.5 {
  margin-top: calc(var(--spacing) * 0.5);
}
.mt-1 {
  margin-top: var(--spacing);
}
.mt-auto {
  margin-top: auto;
}
.mb-\\[3px\\] {
  margin-bottom: 3px;
}
.ml-2 {
  margin-left: calc(var(--spacing) * 2);
}
.box-border {
  box-sizing: border-box;
}
.yak-clamp-2 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.block {
  display: block;
}
.flex {
  display: flex;
}
.grid {
  display: grid;
}
.hidden {
  display: none;
}
.inline-flex {
  display: inline-flex;
}
.h-6 {
  height: calc(var(--spacing) * 6);
}
.h-7 {
  height: calc(var(--spacing) * 7);
}
.h-\\[18px\\] {
  height: 18px;
}
.h-\\[34px\\] {
  height: 34px;
}
.max-h-50 {
  max-height: calc(var(--spacing) * 50);
}
.max-h-80 {
  max-height: calc(var(--spacing) * 80);
}
.min-h-6 {
  min-height: calc(var(--spacing) * 6);
}
.min-h-\\[26px\\] {
  min-height: 26px;
}
.w-3 {
  width: calc(var(--spacing) * 3);
}
.w-6 {
  width: calc(var(--spacing) * 6);
}
.w-8 {
  width: calc(var(--spacing) * 8);
}
.w-full {
  width: 100%;
}
.max-w-80 {
  max-width: calc(var(--spacing) * 80);
}
.max-w-120 {
  max-width: calc(var(--spacing) * 120);
}
.min-w-0 {
  min-width: 0px;
}
.min-w-35 {
  min-width: calc(var(--spacing) * 35);
}
.min-w-45 {
  min-width: calc(var(--spacing) * 45);
}
.min-w-50 {
  min-width: calc(var(--spacing) * 50);
}
.flex-1 {
  flex: 1;
}
.flex-\\[0_0_12px\\] {
  flex: 0 0 12px;
}
.flex-\\[0_1_320px\\] {
  flex: 0 1 320px;
}
.flex-\\[1_1_140px\\] {
  flex: 1 1 140px;
}
.flex-\\[1_1_240px\\] {
  flex: 1 1 240px;
}
.flex-\\[1_1_280px\\] {
  flex: 1 1 280px;
}
.flex-none {
  flex: none;
}
.basis-0 {
  flex-basis: 0px;
}
.basis-full {
  flex-basis: 100%;
}
.-translate-y-1 {
  --tw-translate-y: calc(var(--spacing) * -1);
  translate: var(--tw-translate-x) var(--tw-translate-y);
}
.-translate-y-1\\/2 {
  --tw-translate-y: calc(calc(1 / 2 * 100%) * -1);
  translate: var(--tw-translate-x) var(--tw-translate-y);
}
.rotate-180 {
  rotate: 180deg;
}
.transform {
  transform: var(--tw-rotate-x, ) var(--tw-rotate-y, ) var(--tw-rotate-z, ) var(--tw-skew-x, ) var(--tw-skew-y, );
}
.cursor-default {
  cursor: default;
}
.cursor-pointer {
  cursor: pointer;
}
.resize {
  resize: both;
}
.list-none {
  list-style-type: none;
}
.appearance-none {
  appearance: none;
}
.\\[grid-template-columns\\:repeat\\(auto-fill\\,minmax\\(252px\\,1fr\\)\\)\\] {
  grid-template-columns: repeat(auto-fill,minmax(252px,1fr));
}
.\\[grid-template-columns\\:repeat\\(auto-fill\\,minmax\\(min\\(100\\%\\,228px\\)\\,1fr\\)\\)\\] {
  grid-template-columns: repeat(auto-fill,minmax(min(100%, 228px),1fr));
}
.\\[grid-template-columns\\:repeat\\(auto-fit\\,minmax\\(160px\\,1fr\\)\\)\\] {
  grid-template-columns: repeat(auto-fit,minmax(160px,1fr));
}
.flex-col {
  flex-direction: column;
}
.flex-wrap {
  flex-wrap: wrap;
}
.place-items-center {
  place-items: center;
}
.items-center {
  align-items: center;
}
.items-start {
  align-items: flex-start;
}
.items-stretch {
  align-items: stretch;
}
.justify-between {
  justify-content: space-between;
}
.gap-1 {
  gap: var(--spacing);
}
.gap-1\\.5 {
  gap: calc(var(--spacing) * 1.5);
}
.gap-2 {
  gap: calc(var(--spacing) * 2);
}
.gap-2\\.5 {
  gap: calc(var(--spacing) * 2.5);
}
.gap-3 {
  gap: calc(var(--spacing) * 3);
}
.gap-\\[5px\\] {
  gap: 5px;
}
.gap-x-2 {
  column-gap: calc(var(--spacing) * 2);
}
.gap-x-2\\.5 {
  column-gap: calc(var(--spacing) * 2.5);
}
.gap-y-1 {
  row-gap: var(--spacing);
}
.gap-y-1\\.5 {
  row-gap: calc(var(--spacing) * 1.5);
}
.overflow-hidden {
  overflow: hidden;
}
.overflow-y-auto {
  overflow-y: auto;
}
.rounded-full {
  border-radius: calc(infinity * 1px);
}
.rounded-md {
  border-radius: var(--dsw-radius-md, 8px);
}
.rounded-xs {
  border-radius: 4px;
}
.border {
  border-style: var(--tw-border-style);
  border-width: 1px;
}
.border-0 {
  border-style: var(--tw-border-style);
  border-width: 0px;
}
.border-\\[0\\.5px\\] {
  border-style: var(--tw-border-style);
  border-width: 0.5px;
}
.border-t {
  border-top-style: var(--tw-border-style);
  border-top-width: 1px;
}
.border-dashed {
  --tw-border-style: dashed;
  border-style: dashed;
}
.border-line {
  border-color: var(--dsw-alias-border-l3, rgb(128 128 128 / 25%));
}
.border-line-strong {
  border-color: var(--dsw-alias-border-l4, rgb(128 128 128 / 40%));
}
.yak-menu-fill {
  background-color: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff));
  background-image: linear-gradient(var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff)), var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff))), linear-gradient(var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff)), var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff))), linear-gradient(var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff)), var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff)));
}
.bg-\\[color-mix\\(in_srgb\\,var\\(--dsw-alias-label-primary\\)_16\\%\\,transparent\\)\\] {
  background-color: var(--dsw-alias-label-primary);
  @supports (color: color-mix(in lab, red, red)) {
    background-color: color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);
  }
}
.bg-card {
  background-color: var(--dsw-alias-bg-layer-2, transparent);
}
.bg-code-bg {
  background-color: var(--dsw-alias-interactive-bg-hover, rgb(128 128 128 / 15%));
}
.bg-inherit {
  background-color: inherit;
}
.bg-menu-hover {
  background-color: var(--dsw-alias-interactive-bg-hover, rgb(128 128 128 / 15%));
}
.bg-surface {
  background-color: var(--dsw-alias-bg-layer-3, transparent);
}
.bg-tip {
  background-color: var(--dsw-alias-label-primary, #34465a);
}
.bg-transparent {
  background-color: transparent;
}
.p-0 {
  padding: 0px;
}
.p-1 {
  padding: var(--spacing);
}
.px-1 {
  padding-inline: var(--spacing);
}
.px-1\\.5 {
  padding-inline: calc(var(--spacing) * 1.5);
}
.px-2 {
  padding-inline: calc(var(--spacing) * 2);
}
.px-2\\.5 {
  padding-inline: calc(var(--spacing) * 2.5);
}
.px-3 {
  padding-inline: calc(var(--spacing) * 3);
}
.px-3\\.5 {
  padding-inline: calc(var(--spacing) * 3.5);
}
.py-0 {
  padding-block: 0px;
}
.py-0\\.5 {
  padding-block: calc(var(--spacing) * 0.5);
}
.py-1 {
  padding-block: var(--spacing);
}
.py-2 {
  padding-block: calc(var(--spacing) * 2);
}
.py-3 {
  padding-block: calc(var(--spacing) * 3);
}
.pt-0 {
  padding-top: 0px;
}
.pt-0\\.5 {
  padding-top: calc(var(--spacing) * 0.5);
}
.pt-2 {
  padding-top: calc(var(--spacing) * 2);
}
.pt-2\\.5 {
  padding-top: calc(var(--spacing) * 2.5);
}
.pr-\\[7px\\] {
  padding-right: 7px;
}
.pr-\\[30px\\] {
  padding-right: 30px;
}
.pl-\\[7px\\] {
  padding-left: 7px;
}
.text-left {
  text-align: left;
}
.font-mono {
  font-family: var(--font-mono);
}
.text-10 {
  font-size: 10px;
  line-height: var(--tw-leading, 15px);
}
.text-11 {
  font-size: 11px;
  line-height: var(--tw-leading, 17px);
}
.text-12 {
  font-size: 12px;
  line-height: var(--tw-leading, 16px);
}
.text-13 {
  font-size: 13px;
  line-height: var(--tw-leading, 20px);
}
.text-14 {
  font-size: 14px;
  line-height: var(--tw-leading, 18px);
}
.text-\\[18px\\] {
  font-size: 18px;
}
.leading-4 {
  --tw-leading: calc(var(--spacing) * 4);
  line-height: calc(var(--spacing) * 4);
}
.leading-5 {
  --tw-leading: calc(var(--spacing) * 5);
  line-height: calc(var(--spacing) * 5);
}
.leading-\\[1\\.45\\] {
  --tw-leading: 1.45;
  line-height: 1.45;
}
.leading-\\[17px\\] {
  --tw-leading: 17px;
  line-height: 17px;
}
.leading-\\[18px\\] {
  --tw-leading: 18px;
  line-height: 18px;
}
.leading-normal {
  --tw-leading: var(--leading-normal);
  line-height: var(--leading-normal);
}
.leading-relaxed {
  --tw-leading: var(--leading-relaxed);
  line-height: var(--leading-relaxed);
}
.font-medium {
  --tw-font-weight: var(--font-weight-medium);
  font-weight: var(--font-weight-medium);
}
.font-normal {
  --tw-font-weight: var(--font-weight-normal);
  font-weight: var(--font-weight-normal);
}
.font-semibold {
  --tw-font-weight: var(--font-weight-semibold);
  font-weight: var(--font-weight-semibold);
}
.tracking-\\[0\\.01em\\] {
  --tw-tracking: 0.01em;
  letter-spacing: 0.01em;
}
.\\[overflow-wrap\\:anywhere\\] {
  overflow-wrap: anywhere;
}
.text-ellipsis {
  text-overflow: ellipsis;
}
.whitespace-nowrap {
  white-space: nowrap;
}
.text-danger {
  color: var(--dsw-alias-state-error-primary, var(--dsw-alias-label-primary));
}
.text-ink {
  color: var(--dsw-alias-label-primary, inherit);
}
.text-ink-3 {
  color: var(--dsw-alias-label-secondary, inherit);
}
.text-ink-faint {
  color: var(--dsw-alias-label-tertiary, inherit);
}
.text-tip-ink {
  color: var(--dsw-alias-bg-layer-3, #fff);
}
.underline {
  text-decoration-line: underline;
}
.opacity-55 {
  opacity: 55%;
}
.opacity-60 {
  opacity: 60%;
}
.shadow-menu {
  --tw-shadow: 0 4px 16px var(--tw-shadow-color, rgb(20 20 19 / 15%));
  box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
}
.shadow-popover {
  --tw-shadow: var(--dsw-elevation-prominent, 0 0 0 0.5px rgb(128 128 128 / 30%), 0 8px 24px rgb(0 0 0 / 18%));
  box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
}
.shadow-tip {
  --tw-shadow: 0 2px 8px var(--tw-shadow-color, rgb(20 30 45 / 20%));
  box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
}
.outline {
  outline-style: var(--tw-outline-style);
  outline-width: 1px;
}
.filter {
  filter: var(--tw-blur, ) var(--tw-brightness, ) var(--tw-contrast, ) var(--tw-grayscale, ) var(--tw-hue-rotate, ) var(--tw-invert, ) var(--tw-saturate, ) var(--tw-sepia, ) var(--tw-drop-shadow, );
}
.transition {
  transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to, opacity, box-shadow, transform, translate, scale, rotate, filter, -webkit-backdrop-filter, backdrop-filter, display, content-visibility, overlay, pointer-events;
  transition-timing-function: var(--tw-ease, var(--default-transition-timing-function));
  transition-duration: var(--tw-duration, var(--default-transition-duration));
}
.transition-colors {
  transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to;
  transition-timing-function: var(--tw-ease, var(--default-transition-timing-function));
  transition-duration: var(--tw-duration, var(--default-transition-duration));
}
.duration-150 {
  --tw-duration: 150ms;
  transition-duration: 150ms;
}
.outline-none {
  --tw-outline-style: none;
  outline-style: none;
}
:is(:where(.peer):checked ~ .peer-checked\\:bg-blue) {
  background-color: var(--dsw-alias-brand-primary, var(--dsw-alias-label-primary));
}
:is(:where(.peer):focus-visible ~ .peer-focus-visible\\:outline-2) {
  outline-style: var(--tw-outline-style);
  outline-width: 2px;
}
:is(:where(.peer):focus-visible ~ .peer-focus-visible\\:outline-offset-1) {
  outline-offset: 1px;
}
:is(:where(.peer):focus-visible ~ .peer-focus-visible\\:outline-focus-ring) {
  outline-color: var(--dsw-alias-brand-primary, var(--dsw-alias-label-primary));
}
:is(:where(.peer):focus-visible ~ .peer-focus-visible\\:outline-solid) {
  --tw-outline-style: solid;
  outline-style: solid;
}
:is(:where(.peer):disabled ~ .peer-disabled\\:opacity-45) {
  opacity: 45%;
}
.after\\:absolute::after {
  content: var(--tw-content);
  position: absolute;
}
.after\\:top-0\\.5::after {
  content: var(--tw-content);
  top: calc(var(--spacing) * 0.5);
}
.after\\:left-0\\.5::after {
  content: var(--tw-content);
  left: calc(var(--spacing) * 0.5);
}
.after\\:size-3\\.5::after {
  content: var(--tw-content);
  width: calc(var(--spacing) * 3.5);
  height: calc(var(--spacing) * 3.5);
}
.after\\:rounded-full::after {
  content: var(--tw-content);
  border-radius: calc(infinity * 1px);
}
.after\\:bg-on-knob::after {
  content: var(--tw-content);
  background-color: #fff;
}
.after\\:shadow-\\[0_1px_2px_rgb\\(20_20_19\\/20\\%\\)\\]::after {
  content: var(--tw-content);
  --tw-shadow: 0 1px 2px var(--tw-shadow-color, rgb(20 20 19/20%));
  box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
}
.after\\:transition-transform::after {
  content: var(--tw-content);
  transition-property: transform, translate, scale, rotate;
  transition-timing-function: var(--tw-ease, var(--default-transition-timing-function));
  transition-duration: var(--tw-duration, var(--default-transition-duration));
}
.after\\:duration-150::after {
  content: var(--tw-content);
  --tw-duration: 150ms;
  transition-duration: 150ms;
}
.after\\:content-\\[\\'\\'\\]::after {
  --tw-content: '';
  content: var(--tw-content);
}
.after\\:peer-checked\\:translate-x-3\\.5::after {
  content: var(--tw-content);
  :is(:where(.peer):checked ~ &) {
    --tw-translate-x: calc(var(--spacing) * 3.5);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }
}
@media (hover: hover) {
  .hover\\:not-disabled\\:bg-menu-hover:hover:not(:disabled) {
    background-color: var(--dsw-alias-interactive-bg-hover, rgb(128 128 128 / 15%));
  }
}
.focus-visible\\:bg-menu-hover:focus-visible {
  background-color: var(--dsw-alias-interactive-bg-hover, rgb(128 128 128 / 15%));
}
.focus-visible\\:outline-none:focus-visible {
  --tw-outline-style: none;
  outline-style: none;
}
.disabled\\:cursor-default:disabled {
  cursor: default;
}
.data-checked\\:bg-blue-wash[data-checked] {
  background-color: var(--dsw-alias-brand-primary);
  @supports (color: color-mix(in lab, red, red)) {
    background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  }
}
.data-checked\\:text-blue-ink[data-checked] {
  color: var(--dsw-alias-brand-primary, var(--dsw-alias-label-primary));
}
@media (prefers-reduced-motion: reduce) {
  .motion-reduce\\:transition-none {
    transition-property: none;
  }
}
.after\\:motion-reduce\\:transition-none::after {
  content: var(--tw-content);
  @media (prefers-reduced-motion: reduce) {
    transition-property: none;
  }
}
:is(:where(.peer):checked ~ .dark\\:peer-checked\\:bg-\\[color-mix\\(in_srgb\\,var\\(--dsw-alias-brand-primary\\)_85\\%\\,\\#fff\\)\\]:where([data-ds-dark-theme], [data-ds-dark-theme] *)) {
  background-color: var(--dsw-alias-brand-primary);
  @supports (color: color-mix(in lab, red, red)) {
    background-color: color-mix(in srgb,var(--dsw-alias-brand-primary) 85%,#fff);
  }
}
@media (forced-colors: active) {
  .forced-colors\\:outline-1 {
    outline-style: var(--tw-outline-style);
    outline-width: 1px;
  }
  .forced-colors\\:outline-\\[CanvasText\\] {
    outline-color: CanvasText;
  }
  .forced-colors\\:outline-solid {
    --tw-outline-style: solid;
    outline-style: solid;
  }
  .data-checked\\:forced-colors\\:outline-1[data-checked] {
    outline-style: var(--tw-outline-style);
    outline-width: 1px;
  }
  .data-checked\\:forced-colors\\:outline-solid[data-checked] {
    --tw-outline-style: solid;
    outline-style: solid;
  }
}
.yak-tabs {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-label-primary);
  @supports (color: color-mix(in lab, red, red)) {
    background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
  }
  box-shadow: inset 0 0 0 1px var(--dsw-alias-label-primary);
  @supports (color: color-mix(in lab, red, red)) {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  }
}
.yak-tabs::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: var(--yak-pill-w, 0px);
  height: var(--yak-pill-h, 0px);
  border-radius: calc(var(--dsw-radius-sm, 8px) - 1px);
  transform: translate(var(--yak-pill-x, 0px), var(--yak-pill-y, 0px));
  pointer-events: none;
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-3));
  box-shadow: 0 1px 2px rgb(20 20 19 / 8%);
  transition: transform 0.24s cubic-bezier(0.22, 0.61, 0.36, 1), width 0.24s cubic-bezier(0.22, 0.61, 0.36, 1), height 0.24s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.yak-tabs:not([data-pill])::before {
  display: none;
}
.yak-tabs > * {
  position: relative;
  z-index: 1;
}
.yak-tab {
  appearance: none;
  flex: 1 1 0;
  min-width: max-content;
  margin: 0;
  padding: 3px 12px;
  border: 0;
  border-radius: calc(var(--dsw-radius-sm, 8px) - 1px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 18px;
  text-align: center;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.12s, color 0.12s;
}
.yak-tab:hover:not(:disabled):not([data-active]), .yak-tab[data-active] {
  color: var(--dsw-alias-label-primary);
}
.yak-tabs:not([data-pill]) > .yak-tab[data-active] {
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-3));
  box-shadow: 0 1px 2px rgb(20 20 19 / 8%);
}
.yak-tab:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.yak-tabLabel {
  position: relative;
}
.yak-tabLabel[data-marked]::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 100%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 6px;
  border-radius: 50%;
  background: currentColor;
}
body[data-ds-dark-theme] .yak-tabs::before, body[data-ds-dark-theme] .yak-tabs:not([data-pill]) > .yak-tab[data-active] {
  box-shadow: none;
  background: rgb(255 255 255 / 14%);
}
@media (forced-colors: active) {
  .yak-tab[data-active] {
    outline: 2px solid Highlight;
    outline-offset: -3px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .yak-tabs::before, .yak-tab {
    transition: none;
  }
}
.yak-search {
  font-size: 12px;
}
.yak-search::placeholder {
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary, inherit));
}
.yak-search:focus {
  outline: none;
}
@media (pointer: coarse) {
  .yak-search {
    font-size: 16px;
  }
}
@layer base {
  .yak-ui, .yak-ui *, .yak-ui ::before, .yak-ui ::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    border: 0 solid;
  }
  .yak-ui, .yak-ui button, .yak-ui input, .yak-ui select {
    font: inherit;
    color: inherit;
    -webkit-tap-highlight-color: transparent;
  }
  .yak-ui button:disabled, .yak-ui input:disabled {
    cursor: default;
  }
  .yak-ui :is(button, input, [tabindex]):focus-visible {
    outline: 2px solid var(--dsw-alias-brand-primary, currentColor);
    outline-offset: 1px;
  }
}
@property --tw-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --tw-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --tw-translate-z {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --tw-rotate-x {
  syntax: "*";
  inherits: false;
}
@property --tw-rotate-y {
  syntax: "*";
  inherits: false;
}
@property --tw-rotate-z {
  syntax: "*";
  inherits: false;
}
@property --tw-skew-x {
  syntax: "*";
  inherits: false;
}
@property --tw-skew-y {
  syntax: "*";
  inherits: false;
}
@property --tw-border-style {
  syntax: "*";
  inherits: false;
  initial-value: solid;
}
@property --tw-leading {
  syntax: "*";
  inherits: false;
}
@property --tw-font-weight {
  syntax: "*";
  inherits: false;
}
@property --tw-tracking {
  syntax: "*";
  inherits: false;
}
@property --tw-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}
@property --tw-shadow-color {
  syntax: "*";
  inherits: false;
}
@property --tw-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}
@property --tw-inset-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}
@property --tw-inset-shadow-color {
  syntax: "*";
  inherits: false;
}
@property --tw-inset-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}
@property --tw-ring-color {
  syntax: "*";
  inherits: false;
}
@property --tw-ring-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}
@property --tw-inset-ring-color {
  syntax: "*";
  inherits: false;
}
@property --tw-inset-ring-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}
@property --tw-ring-inset {
  syntax: "*";
  inherits: false;
}
@property --tw-ring-offset-width {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}
@property --tw-ring-offset-color {
  syntax: "*";
  inherits: false;
  initial-value: #fff;
}
@property --tw-ring-offset-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}
@property --tw-outline-style {
  syntax: "*";
  inherits: false;
  initial-value: solid;
}
@property --tw-blur {
  syntax: "*";
  inherits: false;
}
@property --tw-brightness {
  syntax: "*";
  inherits: false;
}
@property --tw-contrast {
  syntax: "*";
  inherits: false;
}
@property --tw-grayscale {
  syntax: "*";
  inherits: false;
}
@property --tw-hue-rotate {
  syntax: "*";
  inherits: false;
}
@property --tw-invert {
  syntax: "*";
  inherits: false;
}
@property --tw-opacity {
  syntax: "*";
  inherits: false;
}
@property --tw-saturate {
  syntax: "*";
  inherits: false;
}
@property --tw-sepia {
  syntax: "*";
  inherits: false;
}
@property --tw-drop-shadow {
  syntax: "*";
  inherits: false;
}
@property --tw-drop-shadow-color {
  syntax: "*";
  inherits: false;
}
@property --tw-drop-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}
@property --tw-drop-shadow-size {
  syntax: "*";
  inherits: false;
}
@property --tw-duration {
  syntax: "*";
  inherits: false;
}
@property --tw-content {
  syntax: "*";
  initial-value: "";
  inherits: false;
}
@layer properties {
  @supports ((-webkit-hyphens: none) and (not (margin-trim: block))) or ((-moz-orient: inline) and (not (color:rgb(from red r g b)))) {
    *, ::before, ::after, ::backdrop {
      --tw-translate-x: 0;
      --tw-translate-y: 0;
      --tw-translate-z: 0;
      --tw-rotate-x: initial;
      --tw-rotate-y: initial;
      --tw-rotate-z: initial;
      --tw-skew-x: initial;
      --tw-skew-y: initial;
      --tw-border-style: solid;
      --tw-leading: initial;
      --tw-font-weight: initial;
      --tw-tracking: initial;
      --tw-shadow: 0 0 #0000;
      --tw-shadow-color: initial;
      --tw-shadow-alpha: 100%;
      --tw-inset-shadow: 0 0 #0000;
      --tw-inset-shadow-color: initial;
      --tw-inset-shadow-alpha: 100%;
      --tw-ring-color: initial;
      --tw-ring-shadow: 0 0 #0000;
      --tw-inset-ring-color: initial;
      --tw-inset-ring-shadow: 0 0 #0000;
      --tw-ring-inset: initial;
      --tw-ring-offset-width: 0px;
      --tw-ring-offset-color: #fff;
      --tw-ring-offset-shadow: 0 0 #0000;
      --tw-outline-style: solid;
      --tw-blur: initial;
      --tw-brightness: initial;
      --tw-contrast: initial;
      --tw-grayscale: initial;
      --tw-hue-rotate: initial;
      --tw-invert: initial;
      --tw-opacity: initial;
      --tw-saturate: initial;
      --tw-sepia: initial;
      --tw-drop-shadow: initial;
      --tw-drop-shadow-color: initial;
      --tw-drop-shadow-alpha: 100%;
      --tw-drop-shadow-size: initial;
      --tw-duration: initial;
      --tw-content: "";
    }
  }
}
`;

  // src/dsh/client/shared/components/KitStylesheet.tsx
  function KitStylesheet() {
    return /* @__PURE__ */ React.createElement("style", { "data-yak": "tabs" }, tailwind_default);
  }

  // src/dsh/client/features/config/snapshot.ts
  function sectionOf(value, key) {
    const section = value?.[key];
    return section !== null && typeof section === "object" ? section : void 0;
  }
  function fromSnapshot(snapshot) {
    const value = snapshot?.status === "ready" ? snapshot.value : void 0;
    const skills = sectionOf(value, "skills");
    return {
      loading: snapshot?.status === "loading",
      writable: snapshot?.writable !== false,
      presets: sectionOf(value, "presets"),
      skills,
      skillsStale: value !== void 0 && skills === void 0
    };
  }

  // src/dsh/client/features/presets/model.ts
  var chainOf = (route) => Array.isArray(route?.candidates) && route.candidates.length > 0 ? route.candidates.map((entry) => entry) : void 0;
  var withChain = (route, copy) => {
    const chain = chainOf(route);
    return chain === void 0 ? copy : { ...copy, candidates: chain };
  };
  var follows = (route) => route.provider === INHERIT || route.provider === "" && route.model === "";
  var isIncomplete = (route) => chainOf(route) === void 0 && !follows(route) && route.provider === "" !== (route.model === "");
  var labelOf = (route, i) => route.preset || route.tool || `#${i + 1}`;
  var cloneRoute = (route) => withChain(route, {
    tool: route?.tool ?? "",
    preset: route?.preset ?? "",
    provider: route?.provider ?? "",
    model: route?.model ?? "",
    enabled: route?.enabled !== false
  });
  var clonePresets = (section) => ({
    fallback: withChain(section?.fallback, {
      provider: section?.fallback?.provider ?? "",
      model: section?.fallback?.model ?? ""
    }),
    routes: Array.isArray(section?.routes) ? section.routes.map(cloneRoute) : []
  });
  var isSameRoute = (a, b) => (a.tool ?? "") !== "" && a.tool === b.tool || (a.preset ?? "") !== "" && a.preset === b.preset;
  var sameChain = (a, b) => JSON.stringify(a?.candidates ?? []) === JSON.stringify(b?.candidates ?? []);
  var sameRoute = (a, b) => follows(a) && follows(b) || a.provider === b.provider && a.model === b.model;
  var routesEqual = (a, b) => a.length === b.length && a.every((route, i) => {
    const other = b[i];
    return route.tool === other.tool && route.preset === other.preset && sameRoute(route, other) && route.enabled === other.enabled && sameChain(route, other);
  });
  var presetsEqual = (a, b) => a === null || b === null ? a === b : sameRoute(a.fallback, b.fallback) && sameChain(a.fallback, b.fallback) && routesEqual(a.routes, b.routes);

  // src/dsh/client/shared/components/FilterBar.tsx
  function FilterBar({ value, onChange, label, count, clearLabel }) {
    const inputRef = React.useRef(null);
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5" }, /* @__PURE__ */ React.createElement(
      "input",
      {
        ref: inputRef,
        type: "text",
        role: "searchbox",
        value,
        placeholder: label,
        "aria-label": label,
        spellCheck: false,
        className: "yak-filter h-[34px] box-border flex-[0_1_320px] min-w-45 px-3 text-13 leading-normal text-ink bg-surface border border-line-strong rounded-md",
        onChange: (event) => onChange(event.target.value),
        onKeyDown: (event) => {
          if (event.key !== "Escape" || value === "" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          onChange("");
        }
      }
    ), value === "" ? null : (
      // 清除按钮点完自己就卸载了：焦点先交还筛选框，别丢在 body 上
      /* @__PURE__ */ React.createElement(LinkButton, { className: "m-0", onClick: () => {
        onChange("");
        inputRef.current?.focus({ preventScroll: true });
      } }, clearLabel)
    ), value.trim() === "" || count === void 0 ? null : /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, count));
  }

  // src/dsh/client/shared/lib/position.ts
  var POPUP_ROOM = 400;
  var POPUP_CHROME = 48;
  function measureAnchor(box) {
    const vv = window.visualViewport ?? void 0;
    const webkit = typeof window.CSS !== "undefined" && typeof window.CSS.supports === "function" && window.CSS.supports("-webkit-backdrop-filter", "none");
    const shift = webkit && vv !== void 0 ? { x: vv.offsetLeft, y: vv.offsetTop } : { x: 0, y: 0 };
    const toLayout = (bounds) => shift.x === 0 && shift.y === 0 ? bounds : { ...bounds, top: bounds.top + shift.y, bottom: bounds.bottom + shift.y, left: bounds.left + shift.x, right: bounds.right + shift.x };
    const rect = toLayout(box.getBoundingClientRect());
    const clip = vv === void 0 ? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth } : { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, left: vv.offsetLeft, right: vv.offsetLeft + vv.width };
    for (let node = box.parentElement; node !== null && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (!/(auto|scroll|hidden|clip)/.test(`${style.overflowY} ${style.overflowX}`)) continue;
      const bounds = toLayout(node.getBoundingClientRect());
      clip.top = Math.max(clip.top, bounds.top);
      clip.bottom = Math.min(clip.bottom, bounds.bottom);
      clip.left = Math.max(clip.left, bounds.left);
      clip.right = Math.min(clip.right, bounds.right);
    }
    const below = clip.bottom - rect.bottom;
    const above = rect.top - clip.top;
    const up = below < POPUP_ROOM && above > below;
    const list = Math.max(72, Math.min(
      320,
      Math.floor((up ? above : below) - POPUP_CHROME - 8),
      Math.floor(clip.bottom - clip.top - 8 - POPUP_CHROME)
    ));
    const height = POPUP_CHROME + list;
    const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(high, low));
    return {
      left: clamp(rect.left, clip.left + 4, clip.right - 4 - rect.width),
      width: rect.width,
      top: clamp(up ? rect.top - 4 - height : rect.bottom + 4, clip.top + 4, clip.bottom - 4 - height),
      list
    };
  }

  // src/dsh/client/shared/lib/layers.ts
  var LAYER = {
    /** 模型下拉（带搜索的候选浮层）。 */
    popover: "z-[1101]",
    /** 菜单：调用方下拉。要盖得住模型下拉之外的一切，包括气泡所指向的触发器。 */
    menu: "z-[1102]",
    /** 轻提示气泡：永远最上面。 */
    tip: "z-[1103]"
  };

  // src/dsh/client/shared/lib/frames.ts
  function nextFrame(callback) {
    return typeof requestAnimationFrame === "function" ? requestAnimationFrame(callback) : window.setTimeout(callback, 16);
  }
  function cancelFrame(frame) {
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
    else window.clearTimeout(frame);
  }

  // src/dsh/client/shared/components/icons.tsx
  var svgProps = { viewBox: "0 0 16 16", width: 12, height: 12, fill: "none", "aria-hidden": "true" };
  function CheckIcon() {
    return /* @__PURE__ */ React.createElement("svg", { ...svgProps }, /* @__PURE__ */ React.createElement("path", { d: "M3 8.5l3.2 3.2L13 5", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }));
  }
  function CloseIcon() {
    return /* @__PURE__ */ React.createElement("svg", { ...svgProps }, /* @__PURE__ */ React.createElement("path", { d: "M4 4l8 8M12 4l-8 8", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }));
  }
  function Caret({ open = false }) {
    return /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true", className: open ? "yak-selCaret yak-ui inline-flex flex-none text-10 opacity-60 rotate-180" : "yak-selCaret yak-ui inline-flex flex-none text-10 opacity-60" }, "▾");
  }

  // src/dsh/client/features/presets/Combobox.tsx
  var listSeq = 0;
  function Combobox({ value, options, onPick, disabled, name, note }) {
    const t = useT();
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState("");
    const [active, setActive] = React.useState(-1);
    const [anchor, setAnchor] = React.useState(null);
    const [touch, setTouch] = React.useState(false);
    const boxRef = React.useRef(null);
    const triggerRef = React.useRef(null);
    const popoverRef = React.useRef(null);
    const searchRef = React.useRef(null);
    const [ids] = React.useState(() => ({ popup: `yushe-agent-kit-picker-${++listSeq}`, list: `yushe-agent-kit-list-${++listSeq}` }));
    const selected = options.find((option) => option.key === value);
    const needle = query.trim().toLowerCase();
    const shown = needle === "" ? options : options.filter((option) => option.search.includes(needle));
    const caption = selected?.label ?? selected?.title;
    const close = (refocus) => {
      setOpen(false);
      setQuery("");
      setActive(-1);
      if (refocus) setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0);
    };
    const openMenu = (event) => {
      if (disabled) return;
      setTouch(isTouchUI() || event.nativeEvent.pointerType === "touch");
      setAnchor(boxRef.current === null ? null : measureAnchor(boxRef.current));
      setQuery("");
      setActive(-1);
      setOpen(true);
    };
    const choose = (option) => {
      close(true);
      if (option.key !== value && option.route !== null) onPick(option.route);
    };
    React.useEffect(() => {
      if (!open) return void 0;
      const outside = (target) => !boxRef.current?.contains(target) && !popoverRef.current?.contains(target);
      const onDown = (event) => {
        if (outside(event.target)) close(false);
      };
      document.addEventListener("mousedown", onDown);
      document.addEventListener("touchstart", onDown, { capture: true, passive: true });
      return () => {
        document.removeEventListener("mousedown", onDown);
        document.removeEventListener("touchstart", onDown, { capture: true });
      };
    }, [open]);
    React.useEffect(() => {
      if (!open) return void 0;
      let frame = 0;
      const relocate = () => {
        frame = 0;
        const box = boxRef.current;
        if (box === null) return;
        const next = measureAnchor(box);
        setAnchor((previous) => previous !== null && previous.left === next.left && previous.top === next.top && previous.width === next.width && previous.list === next.list ? previous : next);
      };
      const schedule = (event) => {
        if (event !== void 0 && event.type === "scroll" && popoverRef.current?.contains(event.target)) return;
        if (frame === 0) frame = nextFrame(relocate);
      };
      const vv = window.visualViewport;
      window.addEventListener("scroll", schedule, true);
      window.addEventListener("resize", schedule);
      vv?.addEventListener?.("resize", schedule);
      vv?.addEventListener?.("scroll", schedule);
      return () => {
        if (frame !== 0) cancelFrame(frame);
        window.removeEventListener("scroll", schedule, true);
        window.removeEventListener("resize", schedule);
        vv?.removeEventListener?.("resize", schedule);
        vv?.removeEventListener?.("scroll", schedule);
      };
    }, [open]);
    React.useEffect(() => {
      if (open && touch) popoverRef.current?.focus({ preventScroll: true });
    }, [open, touch]);
    React.useEffect(() => {
      if (!open) return;
      const list = popoverRef.current?.querySelector('[role="listbox"]');
      const item = list?.querySelector('[data-active="true"]');
      const listBox = list?.getBoundingClientRect();
      const itemBox = item?.getBoundingClientRect();
      if (list === null || list === void 0 || listBox === void 0 || itemBox === void 0 || listBox.height === 0 || itemBox.height === 0) return;
      const heading = item?.closest('[role="group"]')?.firstElementChild;
      const sticky = heading === null || heading === void 0 ? 0 : heading.offsetHeight;
      if (itemBox.top < listBox.top + sticky) list.scrollTop -= listBox.top + sticky - itemBox.top + 4;
      else if (itemBox.bottom > listBox.bottom) list.scrollTop += itemBox.bottom - listBox.bottom + 4;
    }, [open, active, query]);
    React.useEffect(() => {
      if (open && disabled) close(false);
    }, [open, disabled]);
    const optionRow = ({ option, index }) => /* @__PURE__ */ React.createElement(
      "li",
      {
        key: option.key,
        id: `${ids.list}-${option.key}`,
        role: "option",
        "aria-selected": option.key === value,
        "aria-disabled": option.route === null ? "true" : void 0,
        "data-active": index === active ? "true" : void 0,
        title: option.title,
        className: cn("yak-option yak-ui flex items-center gap-[5px] box-border min-h-6 px-1.5 py-0.5 rounded-xs cursor-pointer", index === active && "bg-menu-hover"),
        onMouseEnter: () => setActive(index),
        onClick: () => choose(option)
      },
      /* @__PURE__ */ React.createElement("span", { className: "flex-1 basis-0 min-w-0 text-11 leading-[17px] font-normal whitespace-nowrap overflow-hidden text-ellipsis" }, option.title),
      /* @__PURE__ */ React.createElement("span", { "aria-hidden": true, className: "grid place-items-center flex-[0_0_12px]" }, option.key === value ? /* @__PURE__ */ React.createElement(CheckIcon, null) : null)
    );
    const segments = shown.reduce((acc, option, index) => {
      const last = acc.at(-1);
      const rows = [{ option, index }];
      if (option.group !== void 0 && last !== void 0 && last.group === option.group) last.rows.push(...rows);
      else acc.push({ group: option.group, rows });
      return acc;
    }, []);
    return /* @__PURE__ */ React.createElement("div", { ref: boxRef, className: "yak-field yak-ui relative flex-[1_1_240px] min-w-50 max-w-120" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        ref: triggerRef,
        type: "button",
        disabled,
        title: caption,
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        "aria-controls": open ? ids.popup : void 0,
        "aria-label": `${name} ${t("model")}：${caption ?? ""}`,
        className: cn("yak-trigger yak-ui w-full h-[34px] box-border px-3 flex items-center justify-between gap-2 text-left appearance-none text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md", disabled ? "opacity-55 cursor-default" : "cursor-pointer"),
        onClick: open ? () => close(true) : openMenu
      },
      /* @__PURE__ */ React.createElement("span", { className: "yak-triggerLabel flex-1 basis-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap" }, caption),
      /* @__PURE__ */ React.createElement(Caret, { open })
    ), open && anchor !== null ? createPortal(
      /* @__PURE__ */ React.createElement(
        "div",
        {
          ref: popoverRef,
          id: ids.popup,
          role: "dialog",
          "aria-label": `${name} ${t("pickModel")}`,
          tabIndex: -1,
          onMouseDown: (event) => {
            if (event.target.tagName !== "INPUT") event.preventDefault();
          },
          onKeyDown: (event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.target.tagName === "BUTTON" && (event.key === "Enter" || event.key === " ")) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => shown.length === 0 ? -1 : event.key === "ArrowDown" ? (index + 1) % shown.length : (index <= 0 ? shown.length : index) - 1);
            } else if (event.key === "Enter") {
              event.preventDefault();
              const option = shown[active] ?? shown[0];
              if (option !== void 0) choose(option);
            } else if (event.key === "Tab") {
              close(false);
              triggerRef.current?.focus({ preventScroll: true });
            } else if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close(true);
            } else if (event.target !== searchRef.current && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
              event.preventDefault();
              setQuery(event.key);
              setActive(-1);
              searchRef.current?.focus();
            }
          },
          className: cn(`yak-popover yak-ui fixed ${LAYER.popover} grid p-1 box-border border-0 rounded-md yak-menu-fill shadow-popover text-ink outline-none`),
          style: { left: anchor.left, width: anchor.width, top: anchor.top }
        },
        /* @__PURE__ */ React.createElement("div", { className: "relative mt-0.5 mb-[3px]" }, /* @__PURE__ */ React.createElement(
          "input",
          {
            ref: searchRef,
            className: cn("yak-search yak-ui box-border w-full h-7 py-0 pl-[7px] border-0 rounded-md bg-transparent leading-normal text-ink", query === "" ? "pr-[7px]" : "pr-[30px]"),
            type: "text",
            role: "searchbox",
            autoFocus: !touch,
            value: query,
            placeholder: t("searchModels"),
            spellCheck: false,
            "aria-label": t("searchModels"),
            "aria-controls": ids.list,
            "aria-activedescendant": shown[active] === void 0 ? void 0 : `${ids.list}-${shown[active].key}`,
            onChange: (event) => {
              setQuery(event.target.value);
              setActive(-1);
            }
          }
        ), query === "" ? null : /* @__PURE__ */ React.createElement(
          "button",
          {
            type: "button",
            title: t("clearSearch"),
            "aria-label": t("clearSearch"),
            className: "yak-ui absolute top-1/2 right-1 -translate-y-1/2 grid place-items-center w-6 h-6 p-0 border-0 rounded-full bg-transparent text-ink-3 cursor-pointer",
            onClick: () => {
              setQuery("");
              setActive(-1);
              searchRef.current?.focus();
            }
          },
          /* @__PURE__ */ React.createElement(CloseIcon, null)
        )),
        /* @__PURE__ */ React.createElement("ul", { role: "listbox", id: ids.list, "aria-label": `${name} ${t("model")}`, className: "yak-ui list-none m-0 p-0 max-h-80 overflow-y-auto", style: { maxHeight: anchor.list } }, segments.map((segment, n) => segment.group === void 0 ? segment.rows.map(optionRow) : (
          // 组间距只加在相邻两组之间
          /* @__PURE__ */ React.createElement("li", { key: `group:${n}`, role: "group", "aria-labelledby": `${ids.list}-group-${n}`, className: cn("yak-group yak-ui list-none", n > 0 && shown[segment.rows[0].index - 1]?.group !== void 0 && "mt-0.5") }, /* @__PURE__ */ React.createElement("div", { id: `${ids.list}-group-${n}`, className: "yak-groupHead yak-menu-fill block sticky top-0 z-10 px-1.5 pt-0.5 text-10 font-medium text-ink-faint" }, segment.group), /* @__PURE__ */ React.createElement("ul", { role: "presentation", className: "yak-ui list-none m-0 p-0" }, segment.rows.map(optionRow)))
        )), shown.length === 0 ? /* @__PURE__ */ React.createElement("li", { role: "presentation", className: "yak-note yak-ui list-none px-2.5 py-2 text-12 leading-normal text-ink-faint" }, needle === "" ? note ?? t("noMatch") : t("noMatch")) : note === null || note === void 0 ? null : /* @__PURE__ */ React.createElement("li", { role: "presentation", className: "yak-note yak-ui list-none px-2.5 py-2 text-12 leading-normal text-ink-faint" }, note))
      ),
      document.body
    ) : null);
  }

  // src/dsh/client/features/presets/RouteFields.tsx
  function RouteFields({ value, name, onChange, onSettle, disabled, chained }) {
    const t = useT();
    const [local, setLocal] = React.useState(() => ({ mode: follows(value) ? "follow" : "custom", provider: value.provider, model: value.model }));
    const mode = chained ? "custom" : local.provider === value.provider && local.model === value.model ? local.mode : follows(value) ? "follow" : "custom";
    const edit = (next, nextMode, quiet = false) => {
      setLocal({ mode: nextMode, provider: next.provider ?? value.provider, model: next.model ?? value.model });
      onChange(next, quiet);
    };
    const off = disabled || chained;
    const field = (key) => /* @__PURE__ */ React.createElement("label", { className: "yak-ui flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement("span", { className: "text-13 text-ink-3" }, t(key)), /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "text",
        value: value[key],
        disabled: off,
        spellCheck: false,
        "aria-label": `${name} ${t(key)}`,
        className: off ? "yak-input yak-ui h-[34px] box-border flex-[1_1_140px] min-w-35 px-3 text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md opacity-55" : "yak-input yak-ui h-[34px] box-border flex-[1_1_140px] min-w-35 px-3 text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md",
        onChange: (event) => edit({ [key]: event.target.value }, mode, true),
        onBlur: onSettle
      }
    ));
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5" }, /* @__PURE__ */ React.createElement("label", { className: "yak-ui flex items-center gap-1.5" }, /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "checkbox",
        checked: mode === "follow",
        disabled: off,
        title: t("inheritHint"),
        onChange: (event) => event.target.checked ? edit({ provider: INHERIT, model: "" }, "follow") : edit({ provider: "", model: "" }, "custom")
      }
    ), t("inherit")), mode === "follow" ? null : /* @__PURE__ */ React.createElement("span", { className: "yak-ui flex-[1_1_280px] min-w-0 grid gap-x-2.5 gap-y-1.5 [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))]" }, field("provider"), field("model"), !disabled && !chained && follows(value) ? /* @__PURE__ */ React.createElement(Note, { tone: "hint", className: "col-[1/-1]" }, t("emptyRoute")) : null));
  }

  // src/dsh/client/features/presets/ModelPicker.tsx
  var INHERIT_KEY = "inherit";
  function ModelPicker({ value, name, onChange, onSettle, disabled, chained }) {
    const { catalog } = useClient();
    const t = useT();
    const snapshot = useRemoteStore(catalog);
    if (catalog.source === null || snapshot.status === "error") {
      return /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5" }, snapshot.status === "error" && /* @__PURE__ */ React.createElement(Note, { tone: "error", alert: true }, t("catalogFailed"), snapshot.error, /* @__PURE__ */ React.createElement(LinkButton, { onClick: () => {
        void catalog.load();
      } }, t("retry"))), /* @__PURE__ */ React.createElement(RouteFields, { value, name, onChange, onSettle, disabled, chained }));
    }
    const rows = [];
    for (const group of snapshot.groups ?? []) {
      const account = group.name || group.id;
      for (const model of group.models ?? []) {
        rows.push({
          key: `m${rows.length}`,
          title: model.name || model.id,
          group: account,
          search: `${model.name ?? ""} ${model.id} ${account} ${group.id}`.toLowerCase(),
          route: { provider: group.id, model: model.id }
        });
      }
    }
    const current = rows.find((row) => row.route.provider === value.provider && row.route.model === value.model);
    const follow = {
      key: INHERIT_KEY,
      title: t("inherit"),
      search: `${t("inherit")} inherit follow session 跟随 会话`.toLowerCase(),
      route: { provider: INHERIT, model: "" }
    };
    const notListed = snapshot.status === "ready" ? t("notListedSuffix") : "";
    const extra = follows(value) || current !== void 0 ? [] : [{
      key: "current",
      label: `${value.provider} / ${value.model}${notListed}`,
      title: `${value.model}${notListed}`,
      search: `${value.provider} ${value.model}`.toLowerCase(),
      route: null
    }];
    return /* @__PURE__ */ React.createElement(
      Combobox,
      {
        value: follows(value) ? INHERIT_KEY : current?.key ?? "current",
        options: [follow, ...extra, ...rows],
        onPick: (route) => onChange(route),
        disabled: disabled || chained,
        name,
        note: rows.length === 0 ? snapshot.status === "loading" ? t("catalogLoading") : t("catalogEmpty") : null
      }
    );
  }

  // src/dsh/client/shared/components/Switch.tsx
  function Switch({ checked, onChange, disabled, title, label, className, ...aria }) {
    return /* @__PURE__ */ React.createElement("label", { title, className: cn("yak-switch yak-ui inline-flex items-center gap-2 text-12 leading-4 text-ink-3", disabled ? void 0 : "cursor-pointer", className) }, /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "checkbox",
        className: "yak-switchBox yak-sr-only peer",
        checked,
        disabled,
        onChange: (event) => onChange(event.target.checked),
        ...aria
      }
    ), /* @__PURE__ */ React.createElement("span", { "aria-hidden": true, className: "yak-switchTrack relative flex-none w-8 h-[18px] rounded-full bg-[color-mix(in_srgb,var(--dsw-alias-label-primary)_16%,transparent)] transition-colors duration-150 peer-checked:bg-blue dark:peer-checked:bg-[color-mix(in_srgb,var(--dsw-alias-brand-primary)_85%,#fff)] peer-disabled:opacity-45 peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-focus-ring peer-focus-visible:outline-offset-1 forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-ButtonText motion-reduce:transition-none after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-on-knob after:shadow-[0_1px_2px_rgb(20_20_19/20%)] after:transition-transform after:duration-150 after:peer-checked:translate-x-3.5 after:forced-colors:bg-ButtonText after:motion-reduce:transition-none" }), label === void 0 ? null : label);
  }

  // src/dsh/client/features/config/StatusLine.tsx
  function StatusLine({ section, writable, blockedLine = "", savedText }) {
    const { autosave } = useClient();
    const t = useT();
    const state = autosave.state[section];
    const line = state.status === "saving" ? t("saving") : state.status === "saved" ? savedText : state.status === "blocked" ? blockedLine : state.status === "failed" ? "" : t("autoSaveNote");
    const tone = state.status === "blocked" ? "error" : state.status === "idle" ? "hint" : "status";
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5" }, writable === false ? /* @__PURE__ */ React.createElement(Note, null, t("readonly")) : null, line === "" ? null : /* @__PURE__ */ React.createElement(Note, { tone, alert: state.status === "blocked" }, line), state.failed === null ? null : /* @__PURE__ */ React.createElement("p", { role: "alert", className: "yak-ui m-0 basis-full text-12 text-danger" }, t("saveRejected"), /* @__PURE__ */ React.createElement(LinkButton, { onClick: () => autosave.retry(section) }, t("retry")), /* @__PURE__ */ React.createElement(LinkButton, { onClick: () => autosave.giveUp(section) }, t("dropChange"))));
  }

  // src/dsh/client/features/presets/PresetsEditor.tsx
  function PresetsEditor({ section, loading, writable, source, filter, onFilterChange }) {
    const { autosave, roster } = useClient();
    const t = useT();
    const server = React.useMemo(() => section === void 0 ? null : clonePresets(section), [section]);
    const draft = useDraft(autosave, "presets", server, clonePresets);
    const rosterSnapshot = useRemoteStore(roster);
    const patch = (change, quiet = false) => autosave.edit("presets", source, change, quiet);
    if (draft === null) return /* @__PURE__ */ React.createElement(Note, null, loading ? t("loading") : t("unavailable"));
    const off = writable === false;
    const chainNote = (route) => chainOf(route) === void 0 ? null : /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("chainKept", { n: route.candidates.length }));
    const picker = (route, name, apply) => /* @__PURE__ */ React.createElement(ModelPicker, { value: route, name, disabled: off, chained: chainOf(route) !== void 0, onChange: apply, onSettle: () => autosave.settle("presets") });
    const agentNeedle = filter.trim().toLowerCase();
    const cards = draft.routes.map((route, i) => {
      const label = labelOf(route, i);
      const meta = rosterSnapshot.rows.find((row) => row.id === route.preset);
      const domain = t(`domain.${route.preset}`);
      const title = meta?.name ?? (domain !== `domain.${route.preset}` ? domain : label);
      return { route, i, meta, title, search: `${title} ${label} ${route.tool ?? ""} ${meta?.description ?? ""}`.toLowerCase() };
    });
    const shownCards = agentNeedle === "" ? cards : cards.filter((card) => card.search.includes(agentNeedle));
    const incompleteHidden = agentNeedle !== "" && cards.some((card) => isIncomplete(card.route) && !shownCards.includes(card));
    const incompleteRoutes = [
      ...isIncomplete(draft.fallback) ? [t("fallback")] : [],
      ...cards.filter((card) => isIncomplete(card.route)).map((card) => card.title)
    ];
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3" }, /* @__PURE__ */ React.createElement(
      StatusLine,
      {
        section: "presets",
        writable,
        savedText: t("savedPresets"),
        blockedLine: (incompleteRoutes.length === 0 ? "" : t("incompleteNamed", { names: incompleteRoutes.join("、") })) + (incompleteHidden ? t("incompleteHidden") : "")
      }
    ), /* @__PURE__ */ React.createElement("div", { role: "group", "aria-label": t("fallback"), className: "yak-ui grid gap-2 py-3" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5 text-13 text-ink" }, /* @__PURE__ */ React.createElement("span", { className: "yak-ui px-2 py-0.5 text-12 font-mono bg-code-bg rounded-xs font-semibold" }, t("fallback"))), picker(draft.fallback, t("fallback"), (next, quiet) => patch((current) => ({ ...current, fallback: { ...current.fallback, ...next } }), quiet)), /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("fallbackHint")), chainNote(draft.fallback)), /* @__PURE__ */ React.createElement("div", { role: "group", "aria-label": t("agents"), className: "yak-ui grid gap-2 py-3 border-t border-line" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex flex-wrap items-center gap-2.5 text-13 text-ink" }, /* @__PURE__ */ React.createElement("span", { className: "font-semibold" }, t("agents"))), draft.routes.length === 0 ? /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("noRoutes")) : /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3" }, /* @__PURE__ */ React.createElement(
      FilterBar,
      {
        value: filter,
        onChange: onFilterChange,
        label: t("filterAgents"),
        clearLabel: t("clearFilter"),
        count: t("agentCount", { m: shownCards.length, n: cards.length })
      }
    ), shownCards.length === 0 ? /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("noMatchAgents")) : /* @__PURE__ */ React.createElement("div", { className: "yak-stack yak-ui grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(252px,1fr))]" }, shownCards.map(({ route, i, meta, title }) => /* @__PURE__ */ React.createElement("div", { key: `${route.tool}:${i}`, role: "group", "aria-label": title, className: "yak-card yak-ui flex flex-col gap-2 px-3.5 py-3 border border-line rounded-md bg-card" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex items-start justify-between gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui text-14 font-semibold leading-normal text-ink" }, title), /* @__PURE__ */ React.createElement("div", { className: "yak-ui text-12 leading-relaxed text-ink-faint" }, [labelOf(route, i), route.tool].filter(Boolean).join(" · "))), /* @__PURE__ */ React.createElement(
      Switch,
      {
        checked: route.enabled,
        disabled: off,
        title: t("enabledHint"),
        label: t("enabled"),
        "aria-label": `${title} ${t("enabled")}`,
        onChange: (checked) => patch((current) => ({
          ...current,
          routes: current.routes.map((r) => isSameRoute(r, route) ? { ...r, enabled: checked } : r)
        }))
      }
    )), meta?.description === void 0 ? null : /* @__PURE__ */ React.createElement("p", { className: "yak-ui m-0 text-13 leading-relaxed text-ink-faint" }, meta.description), typeof meta?.broken === "string" && meta.broken !== "" ? /* @__PURE__ */ React.createElement(Note, { tone: "error", alert: true }, t("presetBroken") + meta.broken.split("\n")[0]) : null, /* @__PURE__ */ React.createElement("div", { className: "yak-ui mt-auto" }, picker(route, title, (next, quiet) => patch((current) => ({
      ...current,
      routes: current.routes.map((r) => isSameRoute(r, route) ? { ...r, ...next } : r)
    }), quiet))), chainNote(route)))))), /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("rules")));
  }

  // src/dsh/client/features/skills/model.ts
  var DEFAULT_SKILL = { name: "", enabled: true, modelInvocable: true, userInvocable: true };
  var isDefaultSkill = (line) => line.enabled !== false && line.modelInvocable !== false && line.userInvocable !== false;
  var cloneSkills = (section) => ({
    items: (Array.isArray(section?.items) ? section.items : []).filter((item) => typeof item?.name === "string" && item.name !== "").map((item) => ({
      name: item.name,
      enabled: item.enabled !== false,
      modelInvocable: item.modelInvocable !== false,
      userInvocable: item.userInvocable !== false
    })).filter((line) => !isDefaultSkill(line))
  });
  var skillMap = (items) => new Map(items.map((line) => [line.name, line]));
  var skillsEqual = (a, b) => {
    if (a === null || b === null) return a === b;
    const left = skillMap(a.items);
    const right = skillMap(b.items);
    return left.size === right.size && [...left].every(([name, line]) => {
      const other = right.get(name);
      return other !== void 0 && other.enabled === line.enabled && other.modelInvocable === line.modelInvocable && other.userInvocable === line.userInvocable;
    });
  };
  var withSkillLine = (items, name, change) => {
    const next = { ...change(items.find((line) => line.name === name) ?? DEFAULT_SKILL), name };
    const rest = items.filter((line) => line.name !== name);
    return isDefaultSkill(next) ? rest : [...rest, next];
  };

  // src/dsh/client/shared/components/Select.tsx
  var labelOf2 = (value, options) => options.find((option) => option.value === value)?.label ?? value;
  var itemsOf = (menu) => Array.from(menu?.querySelectorAll('[role="menuitemradio"]') ?? []);
  function Select({ value, options, onChange, disabled, describedBy, className, ...aria }) {
    const ariaLabel = aria["aria-label"];
    const [open, setOpen] = React.useState(false);
    const [pos, setPos] = React.useState(null);
    const btnRef = React.useRef(null);
    const menuRef = React.useRef(null);
    const id = `yushe-agent-kit-sel-${React.useId().replaceAll(":", "")}`;
    const place = () => {
      const btn = btnRef.current;
      const menu = menuRef.current;
      if (btn === null || menu === null) return;
      const rect = btn.getBoundingClientRect();
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.min(Math.max(rect.left, 6), Math.max(6, vw - width - 6));
      const below = rect.bottom + height + 4 <= vh || rect.top - height - 4 < 6;
      const top = below ? Math.min(rect.bottom + 4, Math.max(6, vh - height - 6)) : Math.max(6, rect.top - height - 4);
      setPos((prev) => prev !== null && prev.left === left && prev.top === top && prev.width === rect.width ? prev : { left, top, width: rect.width });
    };
    const focusBtn = () => btnRef.current?.focus({ preventScroll: true });
    const focusItem = (offset) => {
      const items = itemsOf(menuRef.current);
      const current = items.indexOf(document.activeElement);
      (items[(current + offset + items.length) % items.length] ?? items[0])?.focus();
    };
    React.useLayoutEffect(() => {
      if (!open) return;
      place();
      const items = itemsOf(menuRef.current);
      (items.find((item) => item.dataset.value === value) ?? items[0])?.focus();
    });
    React.useEffect(() => {
      if (!open) return void 0;
      const follow = () => place();
      const onDown = (event) => {
        if (btnRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
        setOpen(false);
      };
      window.addEventListener("scroll", follow, { capture: true, passive: true });
      window.addEventListener("resize", follow);
      window.addEventListener("mousedown", onDown, { capture: true });
      return () => {
        window.removeEventListener("scroll", follow, { capture: true });
        window.removeEventListener("resize", follow);
        window.removeEventListener("mousedown", onDown, { capture: true });
      };
    }, [open]);
    React.useEffect(() => {
      if (disabled) setOpen(false);
    }, [disabled]);
    const onMenuKeyDown = (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        focusItem(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        focusItem(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        itemsOf(menuRef.current)[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        itemsOf(menuRef.current).at(-1)?.focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        focusBtn();
      } else if (event.key === "Tab") {
        setOpen(false);
        focusBtn();
      }
    };
    const onBtnKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        setOpen(true);
      }
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
      "button",
      {
        ref: btnRef,
        type: "button",
        disabled,
        "data-mode": value,
        "data-open": open ? "true" : void 0,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : void 0,
        "aria-label": ariaLabel,
        "aria-describedby": describedBy,
        className: cn("yak-selBtn yak-ui flex flex-1 basis-0 min-w-0 items-center gap-1.5 h-7 box-border px-2 text-12 leading-4 text-left text-ink bg-surface border border-line-strong rounded-md cursor-pointer hover:not-disabled:bg-menu-hover disabled:cursor-default", className),
        onClick: () => setOpen((current) => !current),
        onKeyDown: onBtnKeyDown
      },
      /* @__PURE__ */ React.createElement("span", { className: "yak-selLabel flex-1 basis-0 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis" }, labelOf2(value, options)),
      /* @__PURE__ */ React.createElement(Caret, { open })
    ), open && createPortal(
      /* @__PURE__ */ React.createElement(
        "div",
        {
          ref: menuRef,
          id,
          role: "menu",
          "aria-label": ariaLabel,
          tabIndex: -1,
          onKeyDown: onMenuKeyDown,
          className: cn(`yak-selMenu yak-ui fixed ${LAYER.menu} flex flex-col min-w-0 max-h-50 overflow-y-auto p-1 rounded-md yak-menu-fill shadow-menu outline-none forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-CanvasText`),
          style: pos === null ? { visibility: "hidden" } : { left: pos.left, top: pos.top, minWidth: pos.width }
        },
        options.map((option) => /* @__PURE__ */ React.createElement(
          "button",
          {
            key: option.value,
            type: "button",
            role: "menuitemradio",
            tabIndex: -1,
            "data-value": option.value,
            "aria-checked": option.value === value,
            className: "yak-selItem yak-ui flex items-center gap-1.5 box-border min-h-[26px] px-2 py-0.5 border-0 rounded-xs bg-transparent text-12 leading-4 text-left text-ink cursor-pointer hover:not-disabled:bg-menu-hover focus-visible:outline-none focus-visible:bg-menu-hover data-checked:bg-blue-wash data-checked:text-blue-ink data-checked:forced-colors:outline-1 data-checked:forced-colors:outline-solid data-checked:forced-colors:outline-Highlight",
            onClick: () => {
              onChange(option.value);
              setOpen(false);
              focusBtn();
            }
          },
          /* @__PURE__ */ React.createElement("span", { "aria-hidden": true, className: "yak-selCheck grid place-items-center flex-none w-3" }, option.value === value ? /* @__PURE__ */ React.createElement(CheckIcon, null) : null),
          /* @__PURE__ */ React.createElement("span", { className: "yak-selLabel flex-1 basis-0 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis" }, option.label)
        ))
      ),
      document.body
    ));
  }

  // src/dsh/client/shared/components/Tip.tsx
  var VIEWPORT_GAP = 6;
  var SHOW_DELAY = 200;
  var opposite = (side) => side === "top" ? "bottom" : side === "bottom" ? "top" : side === "left" ? "right" : "left";
  var ARROW = {
    top: { clip: "polygon(50% 100%, 0 0, 100% 0)", style: { bottom: -4, left: "50%", marginLeft: -8, width: 16, height: 4 } },
    bottom: { clip: "polygon(50% 0, 0 100%, 100% 100%)", style: { top: -4, left: "50%", marginLeft: -8, width: 16, height: 4 } },
    left: { clip: "polygon(100% 50%, 0 0, 0 100%)", style: { right: -4, top: "50%", marginTop: -8, width: 4, height: 16 } },
    right: { clip: "polygon(0 50%, 100% 0, 100% 100%)", style: { left: -4, top: "50%", marginTop: -8, width: 4, height: 16 } }
  };
  function Tip({ content, placement = "auto", offset = 6, as: Tag = "span", onlyWhenTruncated = false, wrapClassName, children }) {
    const hasContent = content !== void 0 && content !== null && content !== "";
    const tipId = `yushe-agent-kit-tip-${React.useId().replaceAll(":", "")}`;
    const [open, setOpen] = React.useState(false);
    const [pos, setPos] = React.useState(null);
    const wrapRef = React.useRef(null);
    const layerRef = React.useRef(null);
    const timer = React.useRef(void 0);
    React.useEffect(() => () => window.clearTimeout(timer.current), []);
    const spaceOf = (side, rect, vw, vh) => side === "top" ? rect.top : side === "bottom" ? vh - rect.bottom : side === "left" ? rect.left : vw - rect.right;
    const place = () => {
      const wrap = wrapRef.current;
      const layer = layerRef.current;
      if (wrap === null || layer === null) return;
      const trigger = wrap.firstElementChild instanceof Element ? wrap.firstElementChild : wrap;
      const rect = trigger.getBoundingClientRect();
      const w = layer.offsetWidth;
      const height = layer.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const need = (side2) => (side2 === "top" || side2 === "bottom" ? height : w) + offset;
      let side;
      if (placement === "auto") {
        side = spaceOf("top", rect, vw, vh) >= need("top") ? "top" : spaceOf("bottom", rect, vw, vh) >= need("bottom") ? "bottom" : spaceOf("right", rect, vw, vh) >= spaceOf("left", rect, vw, vh) ? "right" : "left";
      } else {
        side = placement;
        if (spaceOf(side, rect, vw, vh) < need(side) && spaceOf(opposite(side), rect, vw, vh) > spaceOf(side, rect, vw, vh)) side = opposite(side);
      }
      const clamp = (value, max) => Math.min(Math.max(value, VIEWPORT_GAP), Math.max(VIEWPORT_GAP, max));
      const left = side === "top" || side === "bottom" ? clamp(rect.left + rect.width / 2 - w / 2, vw - w - VIEWPORT_GAP) : side === "left" ? rect.left - w - offset : rect.right + offset;
      const top = side === "left" || side === "right" ? clamp(rect.top + rect.height / 2 - height / 2, vh - height - VIEWPORT_GAP) : side === "top" ? rect.top - height - offset : rect.bottom + offset;
      setPos((prev) => prev !== null && prev.left === left && prev.top === top && prev.side === side ? prev : { left, top, side });
    };
    React.useLayoutEffect(() => {
      if (open) place();
    });
    React.useEffect(() => {
      if (!open) return void 0;
      const follow = () => place();
      window.addEventListener("scroll", follow, { capture: true, passive: true });
      window.addEventListener("resize", follow);
      const onKey = (event) => {
        if (event.key === "Escape") setOpen(false);
      };
      window.addEventListener("keydown", onKey);
      return () => {
        window.removeEventListener("scroll", follow, { capture: true });
        window.removeEventListener("resize", follow);
        window.removeEventListener("keydown", onKey);
      };
    }, [open]);
    const show = () => {
      if (onlyWhenTruncated) {
        const wrap = wrapRef.current;
        const target = wrap === null ? null : wrap.querySelector("[data-yak-overflow]") ?? (wrap.firstElementChild instanceof Element ? wrap.firstElementChild : null);
        if (target === null || target.scrollHeight <= target.clientHeight && target.scrollWidth <= target.clientWidth) return;
      }
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setOpen(true), SHOW_DELAY);
    };
    const hide = () => {
      window.clearTimeout(timer.current);
      setOpen(false);
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
      Tag,
      {
        ref: wrapRef,
        className: cn("yak-ui inline-flex min-w-0", wrapClassName),
        onMouseEnter: hasContent ? show : void 0,
        onMouseLeave: hasContent ? hide : void 0,
        onFocusCapture: hasContent ? show : void 0,
        onBlurCapture: hasContent ? hide : void 0
      },
      React.isValidElement(children) && hasContent ? React.cloneElement(children, { "aria-describedby": open ? tipId : void 0 }) : children
    ), open && hasContent && createPortal(
      /* @__PURE__ */ React.createElement(
        "div",
        {
          id: tipId,
          role: "tooltip",
          ref: layerRef,
          onMouseEnter: hide,
          className: cn(`yak-tip yak-ui fixed ${LAYER.tip} max-w-80 px-2.5 py-1 rounded-md bg-tip text-11 leading-[1.45] text-tip-ink shadow-tip text-left [overflow-wrap:anywhere] forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-[CanvasText]`),
          style: pos === null ? { visibility: "hidden" } : { left: pos.left, top: pos.top }
        },
        pos === null ? null : /* @__PURE__ */ React.createElement("span", { "aria-hidden": true, className: "yak-tipArrow absolute bg-inherit", style: { clipPath: ARROW[pos.side].clip, ...ARROW[pos.side].style } }),
        content
      ),
      document.body
    ));
  }

  // src/dsh/client/features/skills/invocation.ts
  var MODES = [
    ["all", (line) => line.modelInvocable && line.userInvocable],
    ["model", (line) => line.modelInvocable && !line.userInvocable],
    ["user", (line) => !line.modelInvocable && line.userInvocable],
    ["neither", (line) => !line.modelInvocable && !line.userInvocable]
  ];
  var modeOf = (line) => MODES.find(([, hit]) => hit(line))[0];
  var offeredModes = (current) => (current === "neither" ? MODES : MODES.slice(0, 3)).map(([mode]) => mode);
  var lineOfMode = (line, mode) => ({
    ...line,
    modelInvocable: mode === "all" || mode === "model",
    userInvocable: mode === "all" || mode === "user"
  });

  // src/dsh/client/features/skills/SkillCard.tsx
  var MODE_LABEL = {
    all: "optAll",
    model: "optModel",
    user: "optUser",
    neither: "optNeither"
  };
  function SkillCard({ skill, line, readonly, hintPrefix, onToggle, onModeChange }) {
    const t = useT();
    const broken = skill.error !== void 0;
    const nobody = line.enabled && !line.modelInvocable && !line.userInvocable;
    const noteId = `${hintPrefix}-${skill.name}`;
    const full = broken ? t("skillBroken") + String(skill.error).split("\n")[0] : !line.enabled ? t("skillOffNote") : nobody ? t("nobodyMayInvoke") : "";
    const note = broken ? /* @__PURE__ */ React.createElement(Note, { tone: "error", alert: true, id: noteId, title: full }, full) : !line.enabled || nobody ? /* @__PURE__ */ React.createElement("div", { title: full, className: "yak-ui mt-1 flex items-center gap-1.5 overflow-hidden" }, /* @__PURE__ */ React.createElement("span", { className: "yak-tag yak-ui flex-none text-11 leading-4 font-normal px-1.5 rounded-xs bg-code-bg text-ink-3" }, t(!line.enabled ? "offTag" : "nobodyTag")), /* @__PURE__ */ React.createElement("span", { className: "yak-sr-only", id: noteId }, full)) : null;
    const describedBy = note === null ? void 0 : noteId;
    const locked = readonly || broken;
    const mode = modeOf(line);
    const options = offeredModes(mode).map((value) => ({ value, label: t(MODE_LABEL[value]) }));
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        role: "group",
        "aria-label": skill.name,
        "data-skill": skill.name,
        "data-state": line.enabled ? void 0 : "off",
        className: "yak-card yak-ui flex flex-col gap-2 px-3.5 py-3 border border-line rounded-md bg-card"
      },
      /* @__PURE__ */ React.createElement("div", { className: "yak-ui flex items-start justify-between gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "yak-ui min-w-0 flex-1 basis-0" }, /* @__PURE__ */ React.createElement("div", { title: skill.name, className: "yak-ui text-13 font-medium leading-5 tracking-[0.01em] [overflow-wrap:anywhere] text-ink" }, skill.name)), /* @__PURE__ */ React.createElement(
        Switch,
        {
          checked: line.enabled && !broken,
          disabled: locked,
          title: t("skillEnabledHint"),
          "aria-label": `${skill.name} ${t("enabled")}`,
          "aria-describedby": describedBy,
          onChange: onToggle
        }
      )),
      broken ? note : /* @__PURE__ */ React.createElement(React.Fragment, null, skill.description ? /* @__PURE__ */ React.createElement(Tip, { as: "div", onlyWhenTruncated: true, content: skill.description }, /* @__PURE__ */ React.createElement("p", { "data-yak-overflow": "true", className: "yak-skillDesc yak-ui m-0 yak-clamp-2 text-12 leading-[18px] text-ink-3" }, skill.description)) : null, /* @__PURE__ */ React.createElement("div", { className: line.enabled ? "yak-ui grid gap-1.5 mt-auto pt-2.5 border-t border-dashed border-line" : "yak-ui grid gap-1.5 mt-auto pt-2.5 border-t border-dashed border-line opacity-55" }, /* @__PURE__ */ React.createElement("span", { className: "yak-ui flex items-center gap-2" }, /* @__PURE__ */ React.createElement("span", { className: "yak-ui flex-none text-12 leading-4 text-ink-3" }, t("invocationLabel")), /* @__PURE__ */ React.createElement(
        Select,
        {
          "aria-label": `${skill.name} ${t("invocationLabel")}`,
          value: mode,
          options,
          disabled: locked || !line.enabled,
          describedBy,
          onChange: (value) => onModeChange(value)
        }
      ))), note)
    );
  }

  // src/dsh/client/features/skills/SkillsEditor.tsx
  function SkillsEditor({ section, stale, loading, writable, source, filter, onFilterChange }) {
    const { autosave, skillCatalog } = useClient();
    const t = useT();
    const snapshot = useRemoteStore(skillCatalog);
    const list = snapshot.status === "ready" ? snapshot.skills : [];
    const server = React.useMemo(() => section === void 0 ? null : cloneSkills(section), [section]);
    const draft = useDraft(autosave, "skills", server, cloneSkills);
    const hintPrefix = `yushe-agent-kit-skill-${React.useId().replaceAll(":", "")}`;
    if (draft === null) return /* @__PURE__ */ React.createElement(Note, null, stale ? t("skillsStale") : loading ? t("loading") : t("unavailable"));
    const listNote = snapshot.status === "error" || skillCatalog.source === null ? /* @__PURE__ */ React.createElement(Note, { tone: "error", alert: true }, t("skillsFailed"), snapshot.error, /* @__PURE__ */ React.createElement(LinkButton, { onClick: () => {
      void skillCatalog.load(true);
    } }, t("retry"))) : snapshot.status !== "ready" ? /* @__PURE__ */ React.createElement(Note, null, t("skillsLoading")) : null;
    const ready = listNote === null && list.length > 0;
    const needle = filter.trim().toLowerCase();
    const lines = skillMap(draft.items);
    const cards = list.map((skill) => ({
      skill,
      line: lines.get(skill.name) ?? DEFAULT_SKILL,
      search: `${skill.name} ${skill.description ?? ""}`.toLowerCase()
    }));
    const shown = needle === "" ? cards : cards.filter((card) => card.search.includes(needle));
    const readonly = writable === false;
    const setLine = (skill, field, value) => autosave.edit(
      "skills",
      source,
      (current) => ({ items: withSkillLine(current.items, skill.name, (line) => ({ ...line, [field]: value })) })
    );
    const setMode = (skill, mode) => autosave.edit(
      "skills",
      source,
      (current) => ({ items: withSkillLine(current.items, skill.name, (line) => lineOfMode(line, mode)) })
    );
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3" }, /* @__PURE__ */ React.createElement(StatusLine, { section: "skills", writable, savedText: t("savedSkills") }), list.length === 0 ? listNote ?? /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("skillsEmpty")) : /* @__PURE__ */ React.createElement("div", { role: "group", "aria-label": t("tabSkills"), className: "yak-ui grid gap-2 py-3" }, /* @__PURE__ */ React.createElement(FilterBar, { value: filter, onChange: onFilterChange, label: t("filterSkills"), clearLabel: t("clearFilter"), count: t("skillCount", { m: shown.length, n: cards.length }) }), shown.length === 0 ? /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("noMatchSkills")) : /* @__PURE__ */ React.createElement("div", { className: "yak-skillStack yak-ui grid gap-3 items-stretch [grid-template-columns:repeat(auto-fill,minmax(min(100%,228px),1fr))]" }, shown.map(({ skill, line }) => /* @__PURE__ */ React.createElement(
      SkillCard,
      {
        key: skill.name,
        skill,
        line,
        readonly,
        hintPrefix,
        onToggle: (enabled) => setLine(skill, "enabled", enabled),
        onModeChange: (mode) => setMode(skill, mode)
      }
    )))), ready ? /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("skillsRules")) : null);
  }

  // src/dsh/client/features/config/pages/BasicEditor.tsx
  function BasicEditor() {
    const t = useT();
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3" }, /* @__PURE__ */ React.createElement(Note, { tone: "hint" }, t("basicPlaceholder")));
  }

  // src/dsh/client/features/config/pages/ConfigPage.tsx
  var lastTabs = /* @__PURE__ */ new Map();
  var tabSeq = 0;
  var TAB_LABEL = { basic: "tabBasic", skills: "tabSkills", presets: "tabPresets" };
  function useSources(form) {
    const { skillCatalog } = useClient();
    return React.useMemo(() => {
      const serverOf = (key, clone) => {
        const current = form.getSnapshot();
        const value = current?.status === "ready" ? current.value : void 0;
        const section = sectionOf(value, key);
        return section === void 0 ? null : clone(section);
      };
      const presets = {
        server: () => serverOf("presets", clonePresets),
        equal: presetsEqual,
        valid: (value) => !isIncomplete(value.fallback) && !value.routes.some(isIncomplete),
        save: async (value) => {
          return await form.mutate([
            { op: "set", path: ["presets", "fallback"], value: value.fallback },
            { op: "set", path: ["presets", "routes"], value: value.routes }
          ]);
        }
      };
      const skills = {
        server: () => serverOf("skills", cloneSkills),
        equal: skillsEqual,
        valid: () => true,
        save: async (value) => {
          const names = new Set((skillCatalog.getSnapshot().skills ?? []).map((skill) => skill.name));
          const items = value.items.filter((line) => names.has(line.name));
          return await form.mutate([{ op: "set", path: ["skills", "items"], value: items }]);
        }
      };
      return { presets, skills };
    }, [form, skillCatalog]);
  }
  function ConfigPageBody({ heading, title, desc, panels, memory }) {
    const { autosave, form } = useClient();
    const t = useT();
    const snapshot = useForm(form);
    const state = React.useMemo(() => fromSnapshot(snapshot), [snapshot]);
    const sources = useSources(form);
    const [tab, setTab] = React.useState(() => {
      const last = memory === void 0 ? void 0 : lastTabs.get(memory);
      if (last !== void 0 && panels.includes(last)) return last;
      return panels.find((key) => key !== "basic") ?? panels[0];
    });
    const [tabId] = React.useState(() => `yushe-agent-kit-tabs-${++tabSeq}`);
    const [filters, setFilters] = React.useState({});
    autosave.useVersion();
    const ready = (key) => key !== "basic" && state[key] !== void 0 || key === "skills" && state.skillsStale;
    const anyReady = panels.some((key) => key !== "basic" && ready(key));
    const tabbed = panels.length > 1;
    if (!anyReady) return /* @__PURE__ */ React.createElement(Note, null, state.loading ? t("loading") : t("unavailable"));
    const selectTab = (next) => {
      if (memory !== void 0) lastTabs.set(memory, next);
      setTab(next);
    };
    const filterProps = (key) => ({
      writable: state.writable,
      filter: filters[key] ?? "",
      onFilterChange: (value) => {
        setFilters((current) => ({ ...current, [key]: value }));
      }
    });
    const editorOf = (key) => key === "presets" ? /* @__PURE__ */ React.createElement(PresetsEditor, { section: state.presets, loading: state.loading, source: sources.presets, ...filterProps("presets") }) : key === "skills" ? /* @__PURE__ */ React.createElement(SkillsEditor, { section: state.skills, stale: state.skillsStale, loading: state.loading, source: sources.skills, ...filterProps("skills") }) : /* @__PURE__ */ React.createElement(BasicEditor, null);
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3 py-1" }, /* @__PURE__ */ React.createElement(KitStylesheet, null), title === null ? null : heading === "h2" ? /* @__PURE__ */ React.createElement("h2", { className: "yak-ui m-0 text-[18px] font-semibold text-ink" }, title) : (
      // 插件页卡片的小标题：与该页各节的小标题同一规格（h4，14px / 20px / 500）
      /* @__PURE__ */ React.createElement("h4", { className: "yak-ui m-0 text-14 font-medium leading-5 text-ink" }, title)
    ), desc === null ? null : /* @__PURE__ */ React.createElement("p", { className: "yak-ui m-0 text-13 leading-relaxed text-ink-faint" }, desc), !tabbed ? /* @__PURE__ */ React.createElement("div", { className: "yak-ui grid gap-3" }, editorOf(panels[0])) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
      SegmentedTabs,
      {
        idPrefix: tabId,
        value: tab,
        onChange: selectTab,
        "aria-label": title ?? t("sectionTitle"),
        tabs: panels.map((key) => ({
          key,
          label: t(TAB_LABEL[key]),
          marked: autosave.needsAttention(key) && key !== "basic" ? t(autosave.state[key].status === "failed" || autosave.state[key].failed !== null ? "tabFailed" : "tabUnsaved") : void 0
        }))
      }
    ), /* @__PURE__ */ React.createElement("div", { role: "tabpanel", id: panelId(tabId), "aria-labelledby": `${tabId}-${tab}` }, editorOf(tab))));
  }
  var ConfigPage = ConfigPageBody;

  // src/dsh/client/app/panels.tsx
  function BundlePanel({ view }) {
    const t = useT();
    if (view !== "page") return null;
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui" }, /* @__PURE__ */ React.createElement(ConfigPage, { heading: "h4", title: t("configTitle"), desc: t("cardDesc"), panels: KIT_PANELS, memory: "kit" }));
  }
  function RowPanel({ row, view }) {
    const t = useT();
    if (view === "summary") return /* @__PURE__ */ React.createElement(React.Fragment, null, t(row.summaryKey));
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui" }, /* @__PURE__ */ React.createElement(ConfigPage, { heading: "h4", title: null, desc: null, panels: row.panels }));
  }
  function SettingsSection() {
    const t = useT();
    return /* @__PURE__ */ React.createElement("div", { className: "yak-ui" }, /* @__PURE__ */ React.createElement(ConfigPage, { heading: "h2", title: t("sectionTitle"), desc: t("sectionDesc"), panels: KIT_PANELS, memory: "settings" }));
  }

  // src/dsh/client/plugin.tsx
  function createClient() {
    const autosave = createAutosave();
    const stores = createStores();
    const { catalog, roster, skillCatalog } = stores;
    return {
      inject: [],
      apply(ctx) {
        if (typeof ctx.effect === "function" && typeof window?.addEventListener === "function") {
          ctx.effect(() => armTouch(), "yushe-agent-kit: touch tracking");
        }
        const inject = ctx.inject;
        if (typeof inject !== "function") return;
        inject.call(ctx, ["slots", "locale"], (scope) => {
          const { slots, locale } = scope;
          scope.effect(() => locale.register(NS, DICTIONARIES), "yushe-agent-kit: dictionaries");
          const t = locale.bind(NS);
          inject.call(ctx, ["configForms"], (formsScope) => {
            let form;
            try {
              form = formsScope.configForms.get(CONFIG_ROW_ID);
            } catch {
              return;
            }
            const env = { t, autosave, ...stores, form };
            const mount = (node) => /* @__PURE__ */ React.createElement(ClientProvider, { env }, node);
            slots.inject("plugins.bundle.config", function* () {
              yield slots.register({ name: "plugins.bundle.config", key: BUNDLE_NAME, locale: NS }, (props) => mount(/* @__PURE__ */ React.createElement(BundlePanel, { ...props })));
            });
            slots.inject("plugins.row.config", function* () {
              for (const row of ROWS) {
                yield slots.register({ name: "plugins.row.config", key: `${BUNDLE_NAME}#${row.id}`, locale: NS }, (props) => mount(/* @__PURE__ */ React.createElement(RowPanel, { row, ...props })));
              }
            });
            slots.inject("settings.section", function* () {
              yield slots.register({
                // 设置导航的次序：账号 -10、通用 0、模型 10、插件 15、Agent 预设 20——套件配置紧随通用之后
                name: "settings.section",
                id: CONFIG_ROW_ID,
                order: 5,
                label: () => t("settingsNav"),
                locale: NS
              }, () => mount(/* @__PURE__ */ React.createElement(SettingsSection, null)));
            });
          });
          inject.call(ctx, ["remote", "remote.session"], (remoteScope) => {
            let session;
            try {
              session = remoteScope.remote?.session;
            } catch {
              session = void 0;
            }
            if (session === void 0 || typeof session.modelCatalog !== "function") return;
            catalog.attach({
              read: () => session.modelCatalog(),
              project: (value) => ({ groups: value?.groups ?? [] })
            });
            const offs = [];
            for (const event of ["llm/adapters-updated", "llm/models-updated", "settings/document-updated"]) {
              try {
                offs.push(remoteScope.remote.$on(event, () => {
                  void catalog.refresh();
                }));
              } catch {
              }
            }
            ctx.on?.("connection/reset", () => {
              void catalog.reset();
            });
            if (typeof remoteScope.effect === "function") {
              remoteScope.effect(() => () => {
                for (const off of offs) off();
                catalog.detach();
              }, "yushe-agent-kit: model catalog");
            }
          });
          inject.call(ctx, ["remote", "remote.agentPresets"], (remoteScope) => {
            let presets;
            try {
              presets = remoteScope.remote?.agentPresets;
            } catch {
              presets = void 0;
            }
            if (presets === void 0 || typeof presets.list !== "function") return;
            roster.attach({ read: () => presets.list(), project: (value) => ({ rows: value?.presets ?? [] }) });
            const offs = [];
            try {
              offs.push(remoteScope.remote.$on("settings/document-updated", () => {
                void roster.refresh();
              }));
            } catch {
            }
            ctx.on?.("connection/reset", () => {
              void roster.reset();
            });
            if (typeof remoteScope.effect === "function") {
              remoteScope.effect(() => () => {
                for (const off of offs) off();
                roster.detach();
              }, "yushe-agent-kit: preset roster");
            }
          });
          skillCatalog.attach({
            read: async () => {
              try {
                const response = await fetch(CATALOG_ROUTE, { headers: { accept: "application/json" } });
                if (!response.ok) return { ok: false, error: { code: `HTTP ${response.status}`, message: "" } };
                return { ok: true, value: await response.json() };
              } catch (error) {
                return { ok: false, error: { code: "", message: error instanceof Error ? error.message : String(error) } };
              }
            },
            project: (value) => ({
              skills: (Array.isArray(value?.skills) ? value.skills : []).filter((skill) => typeof skill?.name === "string").map((skill) => ({
                name: skill.name,
                ...typeof skill.description === "string" ? { description: skill.description } : {},
                ...typeof skill.error === "string" ? { error: skill.error } : {}
              }))
            })
          });
          ctx.on?.("connection/reset", () => {
            void skillCatalog.reset();
          });
          scope.effect(() => () => {
            skillCatalog.detach();
          }, "yushe-agent-kit: skill catalog");
          inject.call(ctx, ["remote"], (remoteScope) => {
            let off;
            try {
              off = remoteScope.remote.$on("plugin-manager/changed", () => {
                void skillCatalog.refresh();
              });
            } catch {
            }
            if (off !== void 0 && typeof remoteScope.effect === "function") {
              remoteScope.effect(() => () => {
                off();
              }, "yushe-agent-kit: skill catalog refresh");
            }
          });
        });
      }
    };
  }

  // src/dsh/client/main.tsx
  var BUNDLE_NAME2 = "@leiax00/yushe-agent-kit";
  window.__ModuleLoader__?.load({
    id: BUNDLE_NAME2,
    factory(require2) {
      installRuntime(require2("react"), require2("react-dom"));
      return createClient();
    }
  });
})();
