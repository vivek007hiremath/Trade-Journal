/* ============================================================
   MEDIA.JS — Media uploads + audio recording
   ============================================================ */

const Media = (() => {
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordingTimer = null;
  let recordingSeconds = 0;

  function renderHTML(trade) {
    return `
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">🖼️ Media Attachments</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Screenshots and chart markups</div>
          </div>
        </div>
        <div class="card-body">
          ${renderUploadZone('preScreenshot', 'Pre-Trade Screenshot', trade.preScreenshot, '📸')}
          ${renderUploadZone('postScreenshot', 'Post-Trade Screenshot', trade.postScreenshot, '📷')}
          ${renderUploadZone('markupImage', 'Chart Markup', trade.markupImage, '✏️')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">🎙️ Audio Note</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Record a voice note for this trade</div>
          </div>
        </div>
        <div class="card-body">
          ${renderAudioRecorder(trade.audioNote)}
        </div>
      </div>
    `;
  }

  function renderUploadZone(field, label, existing, icon) {
    return `
      <div style="margin-bottom:var(--sp-4)">
        <p class="label mb-2">${icon} ${label}</p>
        ${existing ? `
          <div class="media-preview" id="preview-${field}">
            <img src="${existing}" alt="${label}" />
            <button class="media-clear" onclick="MediaClear('${field}')">×</button>
          </div>
        ` : `
          <div class="media-upload-zone" id="zone-${field}">
            <input type="file" accept="image/*" id="upload-${field}" onchange="MediaUpload('${field}', this.files[0])" />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32" style="color:var(--text-muted);margin:0 auto var(--sp-2)"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <p style="font-size:0.82rem;color:var(--text-muted)">Tap to upload or drag image</p>
            <p style="font-size:0.72rem;color:var(--text-disabled);margin-top:4px">JPG, PNG, WebP supported</p>
          </div>
        `}
      </div>
    `;
  }

  function renderAudioRecorder(existing) {
    if (existing) {
      return `
        <div class="audio-recorder">
          <audio controls src="${existing}" style="flex:1;height:40px"></audio>
          <button class="icon-btn" onclick="MediaClear('audioNote')" title="Remove audio">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      `;
    }
    return `
      <div class="audio-recorder" id="audioRecorderWrap">
        <button class="rec-btn" id="recBtn" onclick="MediaStartRecording()" title="Start recording">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>
        </button>
        <div style="flex:1">
          <div class="rec-timer" id="recTimer">0:00</div>
          <div class="rec-status" id="recStatus">Tap to record a voice note</div>
        </div>
      </div>
      <div id="recAudioPreview" style="display:none;margin-top:var(--sp-3)"></div>
    `;
  }

  function bindEvents(trade, saveCb) {
    window._mediaTrade = trade;
    window._mediaSave = saveCb;
  }

  /* ── Upload ── */
  window.MediaUpload = function(field, file) {
    if (!file) return;
    const maxSize = 1.5 * 1024 * 1024; // 1.5MB limit for localStorage
    if (file.size > maxSize) {
      App.toast('Image too large. Max 1.5MB for offline storage.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      const trade = window._mediaTrade;
      if (!trade) return;
      trade[field] = e.target.result;
      if (window._mediaSave) window._mediaSave();
      App.toast('Image uploaded', 'success');
      // Update UI
      const zone = document.getElementById(`zone-${field}`);
      if (zone) {
        const preview = document.createElement('div');
        preview.className = 'media-preview';
        preview.id = `preview-${field}`;
        preview.innerHTML = `<img src="${e.target.result}" alt="${field}" /><button class="media-clear" onclick="MediaClear('${field}')">×</button>`;
        zone.parentNode.replaceChild(preview, zone);
      }
    };
    reader.readAsDataURL(file);
  };

  window.MediaClear = function(field) {
    const trade = window._mediaTrade;
    if (!trade) return;
    trade[field] = null;
    if (window._mediaSave) window._mediaSave();
    // Re-render media step
    const area = document.getElementById('tradeStepArea');
    if (area) {
      area.innerHTML = '';
      const panel = document.createElement('div');
      panel.className = 'trade-step-panel active';
      panel.innerHTML = Media.renderHTML(trade);
      area.appendChild(panel);
      Media.bindEvents(trade, window._mediaSave);
    }
    App.toast('Removed', 'info');
  };

  /* ── Audio Recording ── */
  window.MediaStartRecording = async function() {
    const btn = document.getElementById('recBtn');
    const status = document.getElementById('recStatus');
    const timer = document.getElementById('recTimer');

    if (mediaRecorder && mediaRecorder.state === 'recording') {
      // Stop
      mediaRecorder.stop();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunks = [];
      mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        clearInterval(recordingTimer);
        stream.getTracks().forEach(t => t.stop());

        const blob = new Blob(recordedChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = e => {
          const trade = window._mediaTrade;
          if (!trade) return;
          trade.audioNote = e.target.result;
          if (window._mediaSave) window._mediaSave();

          // Update UI
          const preview = document.getElementById('recAudioPreview');
          const wrap = document.getElementById('audioRecorderWrap');
          if (preview && wrap) {
            wrap.style.display = 'none';
            preview.style.display = 'block';
            preview.innerHTML = `
              <div class="audio-recorder">
                <audio controls src="${trade.audioNote}" style="flex:1;height:40px"></audio>
                <button class="icon-btn" onclick="MediaClear('audioNote')" title="Remove">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            `;
          }
          App.toast('Audio note saved', 'success');
        };
        reader.readAsDataURL(blob);

        if (btn) { btn.classList.remove('recording'); btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>'; }
        if (status) status.textContent = 'Tap to record a new note';
      };

      mediaRecorder.start();
      recordingSeconds = 0;

      if (btn) { btn.classList.add('recording'); btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="20" height="20"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>'; }
      if (status) status.textContent = 'Recording... Tap to stop';

      recordingTimer = setInterval(() => {
        recordingSeconds++;
        const m = Math.floor(recordingSeconds / 60);
        const s = recordingSeconds % 60;
        if (timer) timer.textContent = `${m}:${s.toString().padStart(2, '0')}`;
      }, 1000);

    } catch (err) {
      App.toast('Microphone access denied. Please allow microphone permission.', 'error');
    }
  };

  return { renderHTML, bindEvents };
})();
