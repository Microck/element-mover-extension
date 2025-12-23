(function() {
  'use strict';

  const api = typeof browser !== 'undefined' ? browser : chrome;

  let isActive = false;
  let selectedElement = null;
  let hoveredElement = null;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };

  const elementMods = new WeakMap();

  function getMods(el) {
    if (!elementMods.has(el)) {
      const computed = window.getComputedStyle(el);
      elementMods.set(el, {
        offsetX: 0,
        offsetY: 0,
        width: null,
        height: null,
        originalTransform: el.style.transform || '',
        originalWidth: el.style.width || '',
        originalHeight: el.style.height || '',
        computedWidth: parseInt(computed.width) || el.offsetWidth,
        computedHeight: parseInt(computed.height) || el.offsetHeight
      });
    }
    return elementMods.get(el);
  }

  let shadowHost = null;
  let shadowRoot = null;
  let highlightOverlay = null;
  let selectionOverlay = null;
  let infoPanel = null;

  function createUI() {
    if (shadowHost) return;

    shadowHost = document.createElement('div');
    shadowHost.id = 'element-mover-host';
    shadowHost.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; z-index: 2147483647; pointer-events: none;';
    document.body.appendChild(shadowHost);

    shadowRoot = shadowHost.attachShadow({ mode: 'closed' });
    
    const styles = document.createElement('style');
    styles.textContent = `
      * {
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      
      .highlight-overlay {
        position: fixed;
        pointer-events: none;
        border: 2px dashed #3b82f6;
        background: rgba(59, 130, 246, 0.1);
        transition: all 0.1s ease;
        z-index: 999998;
      }
      
      .selection-overlay {
        position: fixed;
        pointer-events: none;
        border: 2px solid #10b981;
        background: rgba(16, 185, 129, 0.15);
        z-index: 999999;
      }
      
      .info-panel {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 320px;
        max-height: 500px;
        background: #1e1e1e;
        border: 1px solid #333;
        border-radius: 8px;
        color: #fff;
        font-size: 13px;
        overflow: hidden;
        box-shadow: 0 10px 40px rgba(0,0,0,0.5);
        pointer-events: auto;
        z-index: 999999;
      }
      
      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        background: #2d2d2d;
        border-bottom: 1px solid #333;
      }
      
      .panel-title {
        font-weight: 600;
        color: #10b981;
      }
      
      .close-btn {
        background: none;
        border: none;
        color: #888;
        cursor: pointer;
        font-size: 18px;
        padding: 0;
        line-height: 1;
      }
      
      .close-btn:hover {
        color: #fff;
      }
      
      .panel-content {
        padding: 16px;
        max-height: 380px;
        overflow-y: auto;
      }
      
      .info-section {
        margin-bottom: 16px;
      }
      
      .info-section:last-child {
        margin-bottom: 0;
      }
      
      .info-label {
        font-size: 11px;
        text-transform: uppercase;
        color: #888;
        margin-bottom: 4px;
        letter-spacing: 0.5px;
      }
      
      .info-value {
        color: #fff;
        word-break: break-all;
      }
      
      .tag-name {
        color: #f472b6;
        font-family: 'Consolas', 'Monaco', monospace;
      }
      
      .class-name {
        color: #60a5fa;
        font-family: 'Consolas', 'Monaco', monospace;
      }
      
      .id-name {
        color: #fbbf24;
        font-family: 'Consolas', 'Monaco', monospace;
      }
      
      .slider-group {
        margin-bottom: 12px;
      }
      
      .slider-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      
      .slider-label {
        width: 50px;
        font-size: 12px;
        color: #888;
      }
      
      .slider-input {
        flex: 1;
        -webkit-appearance: none;
        appearance: none;
        height: 6px;
        background: #333;
        border-radius: 3px;
        outline: none;
      }
      
      .slider-input::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 14px;
        height: 14px;
        background: #3b82f6;
        border-radius: 50%;
        cursor: pointer;
      }
      
      .slider-input::-moz-range-thumb {
        width: 14px;
        height: 14px;
        background: #3b82f6;
        border-radius: 50%;
        cursor: pointer;
        border: none;
      }
      
      .slider-value {
        width: 60px;
        background: #161616;
        border: 1px solid #333;
        border-radius: 4px;
        color: #fff;
        font-size: 12px;
        padding: 4px 6px;
        text-align: right;
        font-family: 'Consolas', 'Monaco', monospace;
      }
      
      .slider-value:focus {
        outline: none;
        border-color: #3b82f6;
      }
      
      .panel-actions {
        display: flex;
        gap: 8px;
        padding: 12px 16px;
        background: #2d2d2d;
        border-top: 1px solid #333;
      }
      
      .action-btn {
        flex: 1;
        padding: 8px 12px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        transition: all 0.15s ease;
      }
      
      .btn-primary {
        background: #3b82f6;
        color: #fff;
      }
      
      .btn-primary:hover {
        background: #2563eb;
      }
      
      .btn-secondary {
        background: #374151;
        color: #fff;
      }
      
      .btn-secondary:hover {
        background: #4b5563;
      }
      
      .btn-danger {
        background: #ef4444;
        color: #fff;
      }
      
      .btn-danger:hover {
        background: #dc2626;
      }
      
      .toast {
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #10b981;
        color: #fff;
        padding: 12px 24px;
        border-radius: 6px;
        font-weight: 500;
        animation: toast-in 0.3s ease, toast-out 0.3s ease 1.7s;
        z-index: 1000000;
        pointer-events: none;
      }
      
      @keyframes toast-in {
        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      
      @keyframes toast-out {
        from { opacity: 1; transform: translateX(-50%) translateY(0); }
        to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
      }
    `;
    shadowRoot.appendChild(styles);

    highlightOverlay = document.createElement('div');
    highlightOverlay.className = 'highlight-overlay';
    highlightOverlay.style.display = 'none';
    shadowRoot.appendChild(highlightOverlay);

    selectionOverlay = document.createElement('div');
    selectionOverlay.className = 'selection-overlay';
    selectionOverlay.style.display = 'none';
    shadowRoot.appendChild(selectionOverlay);

    infoPanel = document.createElement('div');
    infoPanel.className = 'info-panel';
    infoPanel.style.display = 'none';
    shadowRoot.appendChild(infoPanel);
  }

  function destroyUI() {
    if (shadowHost) {
      shadowHost.remove();
      shadowHost = null;
      shadowRoot = null;
      highlightOverlay = null;
      selectionOverlay = null;
      infoPanel = null;
    }
  }

  function updateHighlight(element) {
    if (!element || element === shadowHost || element.closest('#element-mover-host')) {
      highlightOverlay.style.display = 'none';
      return;
    }

    const rect = element.getBoundingClientRect();
    highlightOverlay.style.display = 'block';
    highlightOverlay.style.top = rect.top + 'px';
    highlightOverlay.style.left = rect.left + 'px';
    highlightOverlay.style.width = rect.width + 'px';
    highlightOverlay.style.height = rect.height + 'px';
  }

  function updateSelection(element) {
    if (!element) {
      selectionOverlay.style.display = 'none';
      return;
    }

    const rect = element.getBoundingClientRect();
    selectionOverlay.style.display = 'block';
    selectionOverlay.style.top = rect.top + 'px';
    selectionOverlay.style.left = rect.left + 'px';
    selectionOverlay.style.width = rect.width + 'px';
    selectionOverlay.style.height = rect.height + 'px';
  }

  function getElementInfo(element) {
    const rect = element.getBoundingClientRect();
    const computedStyle = window.getComputedStyle(element);

    return {
      tagName: element.tagName.toLowerCase(),
      id: element.id || null,
      classes: element.className && typeof element.className === 'string' 
        ? element.className.split(' ').filter(Boolean) 
        : [],
      position: {
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        computedPosition: computedStyle.position
      }
    };
  }

  function renderInfoPanel(element) {
    if (!element) {
      infoPanel.style.display = 'none';
      return;
    }

    const info = getElementInfo(element);
    const mods = getMods(element);
    const currentWidth = mods.width !== null ? mods.width : mods.computedWidth;
    const currentHeight = mods.height !== null ? mods.height : mods.computedHeight;
    
    infoPanel.innerHTML = `
      <div class="panel-header">
        <span class="panel-title">Element Inspector</span>
        <button class="close-btn" data-action="close">&times;</button>
      </div>
      <div class="panel-content">
        <div class="info-section">
          <div class="info-label">Element</div>
          <div class="info-value">
            <span class="tag-name">&lt;${info.tagName}&gt;</span>
            ${info.id ? `<span class="id-name">#${info.id}</span>` : ''}
          </div>
        </div>
        
        ${info.classes.length > 0 ? `
        <div class="info-section">
          <div class="info-label">Classes</div>
          <div class="info-value">
            ${info.classes.map(c => `<span class="class-name">.${c}</span>`).join(' ')}
          </div>
        </div>
        ` : ''}
        
        <div class="info-section">
          <div class="info-label">Adjustments</div>
          <div class="slider-group">
            <div class="slider-row">
              <span class="slider-label">X</span>
              <input type="range" class="slider-input" data-prop="offsetX" min="-500" max="500" value="${mods.offsetX}">
              <input type="number" class="slider-value" data-prop="offsetX" value="${mods.offsetX}">
            </div>
            <div class="slider-row">
              <span class="slider-label">Y</span>
              <input type="range" class="slider-input" data-prop="offsetY" min="-500" max="500" value="${mods.offsetY}">
              <input type="number" class="slider-value" data-prop="offsetY" value="${mods.offsetY}">
            </div>
            <div class="slider-row">
              <span class="slider-label">Width</span>
              <input type="range" class="slider-input" data-prop="width" min="0" max="2000" value="${currentWidth}">
              <input type="number" class="slider-value" data-prop="width" value="${currentWidth}">
            </div>
            <div class="slider-row">
              <span class="slider-label">Height</span>
              <input type="range" class="slider-input" data-prop="height" min="0" max="2000" value="${currentHeight}">
              <input type="number" class="slider-value" data-prop="height" value="${currentHeight}">
            </div>
          </div>
        </div>
      </div>
      <div class="panel-actions">
        <button class="action-btn btn-primary" data-action="copy-css">Copy CSS</button>
        <button class="action-btn btn-secondary" data-action="copy-selector">Selector</button>
        <button class="action-btn btn-danger" data-action="reset">Reset</button>
      </div>
    `;
    
    infoPanel.style.display = 'block';
    
    infoPanel.querySelectorAll('.slider-input, .slider-value').forEach(input => {
      input.addEventListener('input', handleSliderChange);
    });
    
    infoPanel.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', handlePanelAction);
    });
  }

  function handleSliderChange(e) {
    if (!selectedElement) return;
    
    const prop = e.target.dataset.prop;
    const value = parseInt(e.target.value) || 0;
    const mods = getMods(selectedElement);
    
    mods[prop] = value;
    
    const row = e.target.closest('.slider-row');
    row.querySelectorAll(`[data-prop="${prop}"]`).forEach(el => {
      if (el !== e.target) el.value = value;
    });
    
    applyMods(selectedElement);
    updateSelection(selectedElement);
  }

  function applyMods(element) {
    const mods = getMods(element);
    element.style.transform = `translate(${mods.offsetX}px, ${mods.offsetY}px)`;
    
    if (mods.width !== null) {
      element.style.width = mods.width + 'px';
    }
    if (mods.height !== null) {
      element.style.height = mods.height + 'px';
    }
  }

  function handlePanelAction(e) {
    const action = e.target.dataset.action;
    
    switch(action) {
      case 'close':
        deselectElement();
        break;
      case 'copy-css':
        copyCss();
        break;
      case 'copy-selector':
        copySelector();
        break;
      case 'reset':
        resetElementPosition();
        break;
    }
  }

  function copyCss() {
    if (!selectedElement) return;
    
    const mods = getMods(selectedElement);
    let css = '';
    
    if (mods.offsetX !== 0 || mods.offsetY !== 0) {
      css += `transform: translate(${mods.offsetX}px, ${mods.offsetY}px);\n`;
    }
    if (mods.width !== null) {
      css += `width: ${mods.width}px;\n`;
    }
    if (mods.height !== null) {
      css += `height: ${mods.height}px;\n`;
    }
    
    if (!css) {
      showToast('No modifications to copy');
      return;
    }
    
    navigator.clipboard.writeText(css.trim()).then(() => {
      showToast('CSS copied!');
    }).catch(() => {
      showToast('Failed to copy');
    });
  }

  function copySelector() {
    if (!selectedElement) return;
    
    let selector = selectedElement.tagName.toLowerCase();
    if (selectedElement.id) {
      selector += `#${selectedElement.id}`;
    } else if (selectedElement.className && typeof selectedElement.className === 'string') {
      selector += '.' + selectedElement.className.split(' ').filter(Boolean).join('.');
    }
    
    navigator.clipboard.writeText(selector).then(() => {
      showToast('Selector copied!');
    }).catch(() => {
      showToast('Failed to copy');
    });
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    shadowRoot.appendChild(toast);
    
    setTimeout(() => toast.remove(), 2000);
  }

  function startDrag(e) {
    if (!selectedElement || !isActive) return;
    
    isDragging = true;
    const mods = getMods(selectedElement);
    
    dragStart.x = e.clientX - mods.offsetX;
    dragStart.y = e.clientY - mods.offsetY;
    
    document.body.style.userSelect = 'none';
    e.preventDefault();
  }

  function onDrag(e) {
    if (!isDragging || !selectedElement) return;
    
    const mods = getMods(selectedElement);
    mods.offsetX = e.clientX - dragStart.x;
    mods.offsetY = e.clientY - dragStart.y;
    
    applyMods(selectedElement);
    updateSelection(selectedElement);
    renderInfoPanel(selectedElement);
  }

  function moveByArrowKeys(dx, dy) {
    if (!selectedElement || !isActive) return;
    
    const mods = getMods(selectedElement);
    mods.offsetX += dx;
    mods.offsetY += dy;
    
    applyMods(selectedElement);
    updateSelection(selectedElement);
    renderInfoPanel(selectedElement);
  }

  function endDrag() {
    if (!isDragging) return;
    
    isDragging = false;
    document.body.style.userSelect = '';
  }

  function resetElementPosition() {
    if (!selectedElement) return;
    
    const mods = getMods(selectedElement);
    
    selectedElement.style.transform = mods.originalTransform;
    selectedElement.style.width = mods.originalWidth;
    selectedElement.style.height = mods.originalHeight;
    
    elementMods.delete(selectedElement);
    
    updateSelection(selectedElement);
    renderInfoPanel(selectedElement);
    showToast('Reset!');
  }

  function selectElement(element) {
    if (!element || element === shadowHost || element.closest('#element-mover-host')) return;
    
    selectedElement = element;
    updateSelection(element);
    renderInfoPanel(element);
    highlightOverlay.style.display = 'none';
  }

  function deselectElement() {
    selectedElement = null;
    selectionOverlay.style.display = 'none';
    infoPanel.style.display = 'none';
  }

  function onMouseMove(e) {
    if (!isActive) return;
    
    if (isDragging) {
      onDrag(e);
      return;
    }
    
    shadowHost.style.display = 'none';
    const element = document.elementFromPoint(e.clientX, e.clientY);
    shadowHost.style.display = '';
    
    if (element !== hoveredElement) {
      hoveredElement = element;
      if (!selectedElement) {
        updateHighlight(element);
      }
    }
  }

  function onClick(e) {
    if (!isActive) return;
    
    if (e.target === shadowHost || (e.target.closest && e.target.closest('#element-mover-host'))) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    shadowHost.style.display = 'none';
    const element = document.elementFromPoint(e.clientX, e.clientY);
    shadowHost.style.display = '';
    
    if (element && element !== selectedElement && element !== document.documentElement && element !== document.body) {
      selectElement(element);
    }
  }

  function onMouseDown(e) {
    if (!isActive || !selectedElement) return;
    
    if (e.target === shadowHost || (e.target.closest && e.target.closest('#element-mover-host'))) return;
    
    shadowHost.style.display = 'none';
    const element = document.elementFromPoint(e.clientX, e.clientY);
    shadowHost.style.display = '';
    
    if (element === selectedElement) {
      startDrag(e);
    }
  }

  function onMouseUp() {
    endDrag();
  }

  function onKeyDown(e) {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      if (selectedElement) {
        deselectElement();
      } else {
        deactivate();
      }
      return;
    }
    
    if (selectedElement) {
      const step = e.shiftKey ? 10 : 1;
      
      switch(e.key) {
        case 'ArrowUp':
          e.preventDefault();
          moveByArrowKeys(0, -step);
          break;
        case 'ArrowDown':
          e.preventDefault();
          moveByArrowKeys(0, step);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          moveByArrowKeys(-step, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          moveByArrowKeys(step, 0);
          break;
      }
    }
  }

  function activate() {
    if (isActive) return;
    
    isActive = true;
    createUI();
    
    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('mouseup', onMouseUp, true);
    document.addEventListener('keydown', onKeyDown, true);
    
    showToast('Element Mover activated!');
  }

  function deactivate() {
    if (!isActive) return;
    
    isActive = false;
    deselectElement();
    
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('mouseup', onMouseUp, true);
    document.removeEventListener('keydown', onKeyDown, true);
    
    destroyUI();
  }

  function toggle() {
    if (isActive) {
      deactivate();
    } else {
      activate();
    }
  }

  api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    switch(message.action) {
      case 'toggle':
        toggle();
        sendResponse({ active: isActive });
        break;
      case 'activate':
        activate();
        sendResponse({ active: true });
        break;
      case 'deactivate':
        deactivate();
        sendResponse({ active: false });
        break;
      case 'getState':
        sendResponse({ active: isActive });
        break;
    }
  });

})();
