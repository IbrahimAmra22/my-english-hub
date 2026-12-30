/* js/ui.js — النوافذ المنبثقة، التأكيدات، الإشعارات، السحب والإفلات، ومساعدات الواجهة */
(function () {
  const { icon } = window.Icons;
  const { t } = window.I18n;

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function toast(message, kind = 'ok', duration = 2800) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const icName = kind === 'error' ? 'alert' : kind === 'info' ? 'info' : 'checkCircle';
    el.innerHTML = `${icon(icName, 18)}<span>${esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  let modalEscapeHandler = null;

  function openModal({ title, bodyHtml, onMount, onClose, size = '' }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    closeModal();
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="modal ${size}">
        <div class="modal-head">
          <h2 class="modal-title">${esc(title)}</h2>
          <button type="button" class="iconbtn" data-close-modal aria-label="${esc(t('close'))}">
            ${icon('close', 20)}
          </button>
        </div>
        ${bodyHtml}
      </div>
    `;
    root.appendChild(overlay);
    document.body.classList.add('modal-open');

    const close = () => {
      overlay.remove();
      if (!document.getElementById('confirm-root')?.children.length) {
        document.body.classList.remove('modal-open');
      }
      if (modalEscapeHandler) {
        window.removeEventListener('keydown', modalEscapeHandler);
        modalEscapeHandler = null;
      }
      if (typeof onClose === 'function') onClose();
    };

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-close-modal]')) close();
    });

    modalEscapeHandler = e => {
      if (e.key === 'Escape' && !document.getElementById('confirm-root')?.children.length) close();
    };
    window.addEventListener('keydown', modalEscapeHandler);

    if (typeof onMount === 'function') onMount(overlay, close);

    const firstInput = overlay.querySelector('input:not([type="hidden"]), textarea, select');
    if (firstInput) setTimeout(() => firstInput.focus({ preventScroll: true }), 40);
    return close;
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    if (modalEscapeHandler) {
      window.removeEventListener('keydown', modalEscapeHandler);
      modalEscapeHandler = null;
    }
    if (!document.getElementById('confirm-root')?.children.length) {
      document.body.classList.remove('modal-open');
    }
  }

  function confirmDialog({
    title,
    message,
    confirmText,
    cancelText,
    danger = false,
    extraBtnText = null
  }) {
    return new Promise(resolve => {
      const root = document.getElementById('confirm-root');
      if (!root) return resolve(false);
      root.innerHTML = '';

      const overlay = document.createElement('div');
      overlay.className = 'overlay overlay-top';
      overlay.setAttribute('role', 'alertdialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="modal modal-sm">
          <div class="confirm-ic ${danger ? 'danger' : ''}">
            ${icon(danger ? 'alert' : 'checkCircle', 24)}
          </div>
          <h2 class="modal-title center">${esc(title)}</h2>
          <p class="confirm-msg">${esc(message)}</p>
          <div class="modal-actions">
            <button type="button" class="btn ghost" data-res="cancel">${esc(cancelText || t('cancel'))}</button>
            ${extraBtnText ? `<button type="button" class="btn soft" data-res="extra">${esc(extraBtnText)}</button>` : ''}
            <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-res="ok">${esc(confirmText || t('confirm'))}</button>
          </div>
        </div>
      `;
      root.appendChild(overlay);
      document.body.classList.add('modal-open');

      const finish = val => {
        overlay.remove();
        window.removeEventListener('keydown', onKey);
        if (!document.getElementById('modal-root')?.children.length) {
          document.body.classList.remove('modal-open');
        }
        resolve(val);
      };

      const onKey = e => {
        if (e.key === 'Escape') finish(false);
      };
      window.addEventListener('keydown', onKey);

      overlay.addEventListener('click', e => {
        if (e.target === overlay) return finish(false);
        const btn = e.target.closest('[data-res]');
        if (!btn) return;
        const res = btn.dataset.res;
        if (res === 'ok') finish(true);
        else if (res === 'extra') finish('extra');
        else finish(false);
      });
    });
  }

  /* سحب وإفلات يعمل باللمس والماوس عبر Pointer Events */
  function enableDragReorder(container, itemSelector, handleSelector, onReorder) {
    if (!container) return;
    let dragged = null;
    let moved = false;

    container.addEventListener('pointerdown', e => {
      const handle = e.target.closest(handleSelector);
      if (!handle) return;
      const item = handle.closest(itemSelector);
      if (!item || item.parentElement !== container) return;

      e.preventDefault();
      dragged = item;
      moved = false;
      dragged.classList.add('dragging');
      document.body.classList.add('is-dragging');
      try { handle.setPointerCapture(e.pointerId); } catch {}

      const onMove = ev => {
        if (!dragged) return;
        const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(itemSelector);
        if (target && target !== dragged && target.parentElement === container) {
          const rect = target.getBoundingClientRect();
          const before = ev.clientY < rect.top + rect.height / 2;
          container.insertBefore(dragged, before ? target : target.nextSibling);
          moved = true;
        }
      };

      const onUp = () => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        document.body.classList.remove('is-dragging');
        if (dragged) {
          dragged.classList.remove('dragging');
          if (moved && typeof onReorder === 'function') {
            const ids = [...container.querySelectorAll(itemSelector)].map(el => el.dataset.id).filter(Boolean);
            onReorder(ids);
          }
        }
        dragged = null;
      };

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });
  }

  /* ضغط الصور لتناسب LocalStorage بسرعة وبحجم خفيف */
  function compressImage(file, maxSize = 160) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('img'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/webp', 0.82);
          if (dataUrl.length > 140_000) reject(new Error('size'));
          else resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* نطق الكلمة عبر Web Speech API */
  function speak(text) {
    if (!('speechSynthesis' in window)) {
      toast(t('noSpeech'), 'error');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch {
      toast(t('noSpeech'), 'error');
    }
  }

  function progressRing(percent, size = 56, stroke = 5) {
    const p = Math.min(100, Math.max(0, Math.round(percent)));
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (p / 100) * circ;
    return `
      <div class="ring-wrap" style="width:${size}px;height:${size}px">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <defs>
            <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="var(--accent)"/>
              <stop offset="100%" stop-color="var(--accent2)"/>
            </linearGradient>
          </defs>
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg2)" stroke-width="${stroke}"/>
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#ringGrad)" stroke-width="${stroke}" stroke-linecap="round"
            stroke-dasharray="${circ}" stroke-dashoffset="${offset}" style="transition:stroke-dashoffset .4s ease"/>
        </svg>
        <span class="ring-val">${p}%</span>
      </div>
    `;
  }

  window.UI = {
    esc,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    enableDragReorder,
    compressImage,
    speak,
    progressRing
  };
})();
