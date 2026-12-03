const STAGE_ID = "stage";
const BASE_SLOT_ID = "base-slot";
const PARTS_LIST_ID = "parts-list";
const PARTS_COUNT_ID = "parts-count";
const CATEGORY_TABS_ID = "category-tabs";
const MANIFEST_URL = "data/parts.json";

const BASE_Z = 100;
const CATEGORY_Z = {
  "後髮": 20,
  "下裝": 120,
  "襪子": 130,
  "鞋子": 140,
  "上衣": 150,
  "洋裝": 160,
  "前髮": 170,
  "飾品": 180,
};
const DEFAULT_FRONT_Z = 150;

let topZBack = 20;
let topZFront = 120;
let uidCounter = 0;
let activeCategory = "全部";
let manifestData = { base: null, categories: [], parts: [] };

function nextZ(category) {
  if (category === "後髮") {
    topZBack = Math.min(99, topZBack + 1);
    return topZBack;
  }
  topZFront += 1;
  return topZFront;
}

async function loadManifest() {
  const res = await fetch(MANIFEST_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`無法載入 ${MANIFEST_URL} (${res.status})`);
  return res.json();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderBase(base) {
  const slot = document.getElementById(BASE_SLOT_ID);
  slot.innerHTML = "";

  if (!base || !base.src) {
    slot.innerHTML = `
      <div class="placeholder">
        <div class="placeholder-title">尚未放入素體</div>
        <div class="placeholder-text">請將素體圖片放到 <code>assets/base/</code></div>
      </div>
    `;
    return;
  }

  const img = document.createElement("img");
  img.src = base.src;
  img.alt = base.name || "素體";
  img.draggable = false;
  img.addEventListener("error", () => {
    slot.innerHTML = `
      <div class="placeholder">
        <div class="placeholder-title">素體圖片載入失敗</div>
        <div class="placeholder-text">請確認 <code>${escapeHtml(base.src)}</code> 是否存在</div>
      </div>
    `;
  });
  slot.appendChild(img);
}

function getCategories(manifest) {
  const cats = Array.isArray(manifest.categories) ? manifest.categories.slice() : [];
  const seen = new Set(cats);
  for (const p of (manifest.parts || [])) {
    const c = p.category || "其他";
    if (!seen.has(c)) { cats.push(c); seen.add(c); }
  }
  return cats;
}

function renderCategoryTabs(categories) {
  const wrap = document.getElementById(CATEGORY_TABS_ID);
  wrap.innerHTML = "";
  const allCats = ["全部", ...categories];
  for (const cat of allCats) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "category-tab" + (cat === activeCategory ? " active" : "");
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      activeCategory = cat;
      renderCategoryTabs(categories);
      renderParts(manifestData.parts || []);
    });
    wrap.appendChild(btn);
  }
}

function renderParts(parts) {
  const list = document.getElementById(PARTS_LIST_ID);
  const count = document.getElementById(PARTS_COUNT_ID);
  list.innerHTML = "";

  const items = (Array.isArray(parts) ? parts : []).filter((p) => {
    if (activeCategory === "全部") return true;
    return (p.category || "其他") === activeCategory;
  });
  const total = Array.isArray(parts) ? parts.length : 0;
  count.textContent = total ? `${items.length} / ${total}` : "";

  if (!items.length) {
    list.innerHTML = `
      <div class="empty">
        此分類沒有部件<br>
        <small>請將圖片放到 <code>assets/parts/${escapeHtml(activeCategory === "全部" ? "" : activeCategory + "/")}</code></small>
      </div>
    `;
    return;
  }

  for (const part of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "part-btn";
    btn.title = `加入：${part.name || ""}`;

    const thumb = document.createElement("img");
    thumb.className = "part-thumb";
    thumb.src = part.src;
    thumb.alt = part.name || "部件";
    thumb.loading = "lazy";
    thumb.draggable = false;
    thumb.addEventListener("error", () => {
      thumb.style.opacity = "0.25";
      thumb.alt = `${part.name || "部件"}（載入失敗）`;
    });

    const name = document.createElement("span");
    name.className = "part-name";
    name.textContent = part.name || "未命名部件";

    btn.appendChild(thumb);
    btn.appendChild(name);
    btn.addEventListener("click", () => addPartToStage(part));
    list.appendChild(btn);
  }
}

function getItemFilter(item) {
  const hue = Number(item.dataset.hue || 0);
  const sat = Number(item.dataset.sat || 100);
  const bri = Number(item.dataset.bri || 100);
  const con = Number(item.dataset.con || 100);
  return `hue-rotate(${hue}deg) saturate(${sat}%) brightness(${bri}%) contrast(${con}%)`;
}

function applyItemFilter(item) {
  const img = item.querySelector("img");
  if (img) img.style.filter = getItemFilter(item);
}

function applyItemTransform(item) {
  const rot = Number(item.dataset.rot || 0);
  const flip = item.dataset.flipX === "1";
  const parts = [];
  if (rot !== 0) parts.push(`rotate(${rot}deg)`);
  if (flip) parts.push("scaleX(-1)");
  item.style.transform = parts.join(" ");
}

function syncFlipButton(item) {
  const btn = document.getElementById("flip-btn");
  if (!btn) return;
  const on = item && item.dataset.flipX === "1";
  btn.classList.toggle("active", !!on);
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToRgb(h, s, l) {
  h /= 360; s /= 100; l /= 100;
  if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function sampleAverageColor(img, filter) {
  const c = document.createElement("canvas");
  c.width = 32; c.height = 32;
  const ctx = c.getContext("2d");
  ctx.filter = filter || "none";
  ctx.drawImage(img, 0, 0, 32, 32);
  const data = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0, g = 0, b = 0, count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 20) continue;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
  }
  if (!count) return { r: 128, g: 128, b: 128 };
  return { r: r / count, g: g / count, b: b / count };
}

function refreshMatchOptions(selectedItem) {
  const sel = document.getElementById("match-source");
  if (!sel) return;
  const items = Array.from(document.querySelectorAll(".stage-item"));
  const prev = sel.value;
  sel.innerHTML = '<option value="">選擇參考部件…</option>';
  for (const el of items) {
    if (el === selectedItem) continue;
    const opt = document.createElement("option");
    opt.value = el.dataset.uid || "";
    const cat = el.dataset.category ? `[${el.dataset.category}] ` : "";
    opt.textContent = `${cat}${el.dataset.name || "部件"}`;
    sel.appendChild(opt);
  }
  if (prev && Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function matchColorToSource(targetItem, sourceItem) {
  const tImg = targetItem.querySelector("img");
  const sImg = sourceItem.querySelector("img");
  if (!tImg || !sImg || !sImg.complete) return;
  if (sImg.naturalWidth === 0) return;

  const originalSrc = targetItem.dataset.originalSrc || tImg.src;
  const baseImg = await loadImage(originalSrc);

  const src = sampleAverageColor(sImg, getItemFilter(sourceItem));
  const tgt = sampleAverageColor(baseImg, "none");
  const srcHsl = rgbToHsl(src.r, src.g, src.b);
  const tgtHsl = rgbToHsl(tgt.r, tgt.g, tgt.b);

  const srcIsGray = srcHsl.s < 10;
  const tgtIsGray = tgtHsl.s < 10;

  const c = document.createElement("canvas");
  c.width = baseImg.naturalWidth;
  c.height = baseImg.naturalHeight;
  const ctx = c.getContext("2d");
  ctx.drawImage(baseImg, 0, 0);
  const imgData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    const hsl = rgbToHsl(d[i], d[i + 1], d[i + 2]);

    let nh = hsl.h;
    let ns = hsl.s;
    let nl = hsl.l;

    if (srcIsGray) {
      // Reference is gray/white/black: desaturate target toward reference
      ns = hsl.s * (srcHsl.s / 100);
      nl = Math.max(0, Math.min(100, hsl.l + (srcHsl.l - tgtHsl.l) * 0.9));
    } else if (tgtIsGray) {
      // Target is gray: colorize it with source hue/sat
      nh = srcHsl.h;
      ns = srcHsl.s * (hsl.s > 5 ? 1 : 0.6);
      nl = Math.max(0, Math.min(100, hsl.l * (srcHsl.l / Math.max(tgtHsl.l, 1))));
    } else {
      // Both colored: shift hue to source, blend saturation, preserve relative lightness
      nh = srcHsl.h;
      const satBlend = 0.75;
      ns = Math.max(0, Math.min(100, hsl.s * (1 - satBlend) + srcHsl.s * satBlend * (hsl.s / Math.max(tgtHsl.s, 1))));
      nl = Math.max(0, Math.min(100, hsl.l + (srcHsl.l - tgtHsl.l) * 0.85));
    }

    const rgb = hslToRgb(nh, ns, nl);
    d[i] = rgb.r; d[i + 1] = rgb.g; d[i + 2] = rgb.b;
  }
  ctx.putImageData(imgData, 0, 0);

  const dataUrl = c.toDataURL("image/png");
  await new Promise((resolve, reject) => {
    tImg.onload = resolve;
    tImg.onerror = reject;
    tImg.src = dataUrl;
  });

  targetItem.dataset.hue = "0";
  targetItem.dataset.sat = "100";
  targetItem.dataset.bri = "100";
  targetItem.dataset.con = "100";
  syncAdjustInputs(targetItem);
  applyItemFilter(targetItem);
}

function clearSelection() {
  document.querySelectorAll(".stage-item.selected").forEach((el) => el.classList.remove("selected"));
  hideAdjustPanel();
  renderLayers();
}

function selectItem(item, bringToFront = true) {
  document.querySelectorAll(".stage-item.selected").forEach((el) => el.classList.remove("selected"));
  item.classList.add("selected");
  if (bringToFront) {
    item.style.zIndex = String(nextZ(item.dataset.category || "其他"));
  }
  showAdjustPanel(item);
  renderLayers();
}

function showAdjustPanel(item) {
  const panel = document.getElementById("adjust-panel");
  panel.classList.remove("hidden");
  document.body.classList.add("has-adjust");
  document.getElementById("adjust-name").textContent = item.dataset.name || "部件";
  syncAdjustInputs(item);
  refreshMatchOptions(item);
}

function hideAdjustPanel() {
  const panel = document.getElementById("adjust-panel");
  panel.classList.add("hidden");
  document.body.classList.remove("has-adjust");
}

function removeItem(item) {
  if (!item) return;
  const wasSelected = item.classList.contains("selected");
  item.remove();
  if (wasSelected) hideAdjustPanel();
  renderLayers();
}

function renderLayers() {
  const list = document.getElementById("layers-list");
  const count = document.getElementById("layers-count");
  const items = Array.from(document.querySelectorAll(".stage-item"))
    .map((el) => ({ el, z: Number(el.style.zIndex || 0) }))
    .sort((a, b) => b.z - a.z);

  count.textContent = items.length ? `${items.length}` : "";
  list.innerHTML = "";

  if (!items.length) {
    list.innerHTML = '<div class="empty">尚未加入部件</div>';
    return;
  }

  for (const { el } of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "layer-item" + (el.classList.contains("selected") ? " active" : "");
    const name = document.createElement("span");
    name.className = "layer-name";
    name.textContent = el.dataset.name || "部件";
    const meta = document.createElement("span");
    meta.className = "layer-meta";
    meta.textContent = el.dataset.category || "";
    btn.appendChild(name);
    btn.appendChild(meta);
    btn.addEventListener("click", () => selectItem(el, false));
    list.appendChild(btn);
  }

  const selected = getSelectedItem();
  if (selected) refreshMatchOptions(selected);
}

function syncAdjustInputs(item) {
  const hue = Number(item.dataset.hue || 0);
  const sat = Number(item.dataset.sat || 100);
  const bri = Number(item.dataset.bri || 100);
  const con = Number(item.dataset.con || 100);
  const rot = Number(item.dataset.rot || 0);
  document.getElementById("adj-hue").value = String(hue);
  document.getElementById("adj-sat").value = String(sat);
  document.getElementById("adj-bri").value = String(bri);
  document.getElementById("adj-con").value = String(con);
  document.getElementById("adj-rot").value = String(rot);
  document.getElementById("hue-val").textContent = `${hue}°`;
  document.getElementById("sat-val").textContent = `${sat}%`;
  document.getElementById("bri-val").textContent = `${bri}%`;
  document.getElementById("con-val").textContent = `${con}%`;
  document.getElementById("rot-val").textContent = `${rot}°`;
  syncFlipButton(item);
}

function getSelectedItem() {
  return document.querySelector(".stage-item.selected");
}

function bindAdjustControls() {
  const defs = [
    { id: "adj-hue", key: "hue", out: "hue-val", unit: "°" },
    { id: "adj-sat", key: "sat", out: "sat-val", unit: "%" },
    { id: "adj-bri", key: "bri", out: "bri-val", unit: "%" },
    { id: "adj-con", key: "con", out: "con-val", unit: "%" },
  ];
  for (const d of defs) {
    const input = document.getElementById(d.id);
    input.addEventListener("input", () => {
      const item = getSelectedItem();
      const val = input.value;
      document.getElementById(d.out).textContent = `${val}${d.unit}`;
      if (!item) return;
      item.dataset[d.key] = val;
      applyItemFilter(item);
    });
  }

  const rotInput = document.getElementById("adj-rot");
  rotInput.addEventListener("input", () => {
    const item = getSelectedItem();
    const val = rotInput.value;
    document.getElementById("rot-val").textContent = `${val}°`;
    if (!item) return;
    item.dataset.rot = val;
    applyItemTransform(item);
  });
  document.getElementById("reset-adjust-btn").addEventListener("click", () => {
    const item = getSelectedItem();
    if (!item) return;
    item.dataset.hue = "0";
    item.dataset.sat = "100";
    item.dataset.bri = "100";
    item.dataset.con = "100";
    item.dataset.rot = "0";
    item.dataset.flipX = "0";
    syncAdjustInputs(item);
    applyItemFilter(item);
    applyItemTransform(item);
  });

  document.getElementById("flip-btn").addEventListener("click", () => {
    const item = getSelectedItem();
    if (!item) return;
    item.dataset.flipX = item.dataset.flipX === "1" ? "0" : "1";
    applyItemTransform(item);
    syncFlipButton(item);
  });

  const delBtn = document.getElementById("delete-selected-btn");
  if (delBtn) {
    delBtn.addEventListener("click", () => {
      const item = getSelectedItem();
      if (item) removeItem(item);
    });
  }

  const matchBtn = document.getElementById("match-btn");
  if (matchBtn) {
    matchBtn.addEventListener("click", () => {
      const item = getSelectedItem();
      if (!item) return;
      const srcUid = document.getElementById("match-source").value;
      if (!srcUid) {
        alert("請先在「配色同步」選單選擇一個參考部件。");
        return;
      }
      const source = document.querySelector(`.stage-item[data-uid="${CSS.escape(srcUid)}"]`);
      if (!source) return;
      try {
        matchColorToSource(item, source);
        matchBtn.textContent = "已套用";
        setTimeout(() => { matchBtn.textContent = "套用同色"; }, 1200);
      } catch (err) {
        console.error(err);
        alert("配色同步失敗，請確認圖片已載入且可正常讀取。");
      }
    });
  }
}

function addPartToStage(part) {
  const stage = document.getElementById(STAGE_ID);
  const item = document.createElement("div");
  item.className = "stage-item";
  item.dataset.uid = String(++uidCounter);
  item.dataset.category = part.category || "其他";
  item.dataset.name = part.name || "部件";
  item.dataset.hue = "0";
  item.dataset.sat = "100";
  item.dataset.bri = "100";
  item.dataset.con = "100";
  item.dataset.rot = "0";
  item.dataset.flipX = "0";
  item.style.zIndex = String(nextZ(item.dataset.category));

  const img = document.createElement("img");
  img.src = part.src;
  img.alt = part.name || "部件";
  img.draggable = false;

  const handle = document.createElement("div");
  handle.className = "resize-handle";
  handle.title = "拖曳縮放";

  const stageRect = stage.getBoundingClientRect();
  const baseLeft = Math.max(20, stageRect.width * 0.28);
  const baseTop = Math.max(20, stageRect.height * 0.12);
  const jitterX = ((topZFront + topZBack) % 7 - 3) * 14;
  const jitterY = ((topZFront + topZBack) % 5 - 2) * 12;
  item.style.left = `${Math.round(baseLeft + jitterX)}px`;
  item.style.top = `${Math.round(baseTop + jitterY)}px`;
  item.style.width = "180px";

  img.addEventListener("load", () => {
    const maxW = stage.clientWidth * 0.6;
    if (img.naturalWidth > 0) {
      const w = Math.min(img.naturalWidth, maxW, 360);
      item.style.width = `${Math.round(w)}px`;
    }
  }, { once: true });

  item.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    removeItem(item);
  });

  item.appendChild(img);
  item.appendChild(handle);
  makeDraggable(item);
  makeResizable(item, handle);
  stage.appendChild(item);
  selectItem(item);
  renderLayers();
}

function makeDraggable(el) {
  let offsetX = 0;
  let offsetY = 0;
  let startX = 0;
  let startY = 0;
  let dragging = false;

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest(".resize-handle")) return;
    selectItem(el);
    el.setPointerCapture(e.pointerId);
    offsetX = e.clientX - el.offsetLeft;
    offsetY = e.clientY - el.offsetTop;
    startX = e.clientX;
    startY = e.clientY;
    dragging = false;
  });

  el.addEventListener("pointermove", (e) => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!dragging) {
      if (Math.hypot(dx, dy) < 4) return;
      dragging = true;
    }
    const stage = document.getElementById(STAGE_ID);
    const maxLeft = Math.max(0, stage.clientWidth - 40);
    const maxTop = Math.max(0, stage.clientHeight - 40);
    const nextLeft = Math.min(maxLeft, Math.max(-40, e.clientX - offsetX));
    const nextTop = Math.min(maxTop, Math.max(-40, e.clientY - offsetY));
    el.style.left = `${Math.round(nextLeft)}px`;
    el.style.top = `${Math.round(nextTop)}px`;
  });

  const endDrag = (e) => {
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    dragging = false;
  };

  el.addEventListener("pointerup", endDrag);
  el.addEventListener("pointercancel", endDrag);
}

function makeResizable(el, handle) {
  let startX = 0;
  let startY = 0;
  let startWidth = 0;

  handle.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    selectItem(el);
    handle.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startY = e.clientY;
    startWidth = el.offsetWidth;
  });

  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const stage = document.getElementById(STAGE_ID);
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const angle = Number(el.dataset.rot || 0) * Math.PI / 180;
    const flip = el.dataset.flipX === "1" ? -1 : 1;
    const localDx = (dx * Math.cos(angle) + dy * Math.sin(angle)) * flip;
    const maxW = Math.max(120, stage.clientWidth - el.offsetLeft - 8);
    const nextW = Math.min(maxW, Math.max(60, startWidth + localDx));
    el.style.width = `${Math.round(nextW)}px`;
  });

  const endResize = (e) => {
    if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
  };

  handle.addEventListener("pointerup", endResize);
  handle.addEventListener("pointercancel", endResize);
}

async function downloadPNG() {
  const stage = document.getElementById(STAGE_ID);
  const rect = stage.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  if (w <= 0 || h <= 0) return;

  let scale = Math.max(1, window.devicePixelRatio || 1);

  const baseImg = document.querySelector("#base-slot img");
  if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
    const bRect = baseImg.getBoundingClientRect();
    if (bRect.width > 0) scale = Math.max(scale, baseImg.naturalWidth / bRect.width);
  }

  const items = Array.from(stage.querySelectorAll(".stage-item"))
    .map((el) => ({ el, z: Number(el.style.zIndex || 0) }))
    .sort((a, b) => a.z - b.z);

  for (const { el } of items) {
    const img = el.querySelector("img");
    if (!img || !img.complete || img.naturalWidth === 0) continue;
    const iRect = img.getBoundingClientRect();
    if (iRect.width > 0) scale = Math.max(scale, img.naturalWidth / iRect.width);
  }

  const maxDim = 4096;
  scale = Math.min(scale, maxDim / w, maxDim / h);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");

  if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
    const bRect = baseImg.getBoundingClientRect();
    const x = (bRect.left - rect.left) * scale;
    const y = (bRect.top - rect.top) * scale;
    ctx.filter = "none";
    ctx.drawImage(baseImg, x, y, bRect.width * scale, bRect.height * scale);
  }

  for (const { el } of items) {
    const img = el.querySelector("img");
    if (!img || !img.complete || img.naturalWidth === 0) continue;
    const dw = el.offsetWidth * scale;
    const dh = el.offsetHeight * scale;
    const x = el.offsetLeft * scale;
    const y = el.offsetTop * scale;
    const rot = Number(el.dataset.rot || 0) * Math.PI / 180;
    const flip = el.dataset.flipX === "1";
    ctx.save();
    ctx.filter = getItemFilter(el);
    ctx.translate(x + dw / 2, y + dh / 2);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  ctx.filter = "none";
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = "dress-up.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, "image/png");
}

function showFatalError(err) {
  const list = document.getElementById(PARTS_LIST_ID);
  const slot = document.getElementById(BASE_SLOT_ID);
  const msg = escapeHtml(err && err.message ? err.message : String(err));
  slot.innerHTML = `
    <div class="placeholder">
      <div class="placeholder-title">載入失敗</div>
      <div class="placeholder-text">請確認 <code>data/parts.json</code> 存在且格式正確。<br><small>${msg}</small></div>
    </div>
  `;
  list.innerHTML = `<div class="empty">無法載入部件清單</div>`;
}

async function init() {
  const stage = document.getElementById(STAGE_ID);
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-item")) return;
    clearSelection();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Delete" && e.key !== "Backspace") return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || e.target.isContentEditable) return;
    const selected = getSelectedItem();
    if (selected) {
      e.preventDefault();
      removeItem(selected);
    }
  });

  bindAdjustControls();
  document.getElementById("download-btn").addEventListener("click", downloadPNG);

  try {
    const manifest = await loadManifest();
    manifestData = manifest;
    renderBase(manifest.base);
    const cats = getCategories(manifest);
    renderCategoryTabs(cats);
    renderParts(manifest.parts || []);
  } catch (err) {
    console.error(err);
    showFatalError(err);
  }
}

init();
