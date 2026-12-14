'use strict';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const fileInput = document.getElementById('file-input');
const folderInput = document.getElementById('folder-input');
const dropzone = document.getElementById('dropzone');
const fileCount = document.getElementById('file-count');
const selectedFiles = document.getElementById('selected-files');
const reportEmpty = document.getElementById('report-empty');
const reportContent = document.getElementById('report-content');
const findingsElement = document.getElementById('findings');
const overallStatus = document.getElementById('overall-status');
const state = { files: [], findings: [], summary: null };

document.getElementById('choose-files').addEventListener('click', () => fileInput.click());
document.getElementById('choose-folder').addEventListener('click', () => folderInput.click());
document.getElementById('load-sample').addEventListener('click', loadSample);
document.getElementById('download-report').addEventListener('click', downloadReport);
document.getElementById('reset-audit').addEventListener('click', resetAudit);
fileInput.addEventListener('change', (event) => acceptFiles(event.target.files));
folderInput.addEventListener('change', (event) => acceptFiles(event.target.files));
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
dropzone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropzone.classList.add('dragging');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  acceptFiles(event.dataTransfer.files);
});

function safeName(value) {
  return String(value || '').replace(/\\/g, '/').split('/').filter(Boolean).slice(-6).join('/');
}

function acceptFiles(fileList) {
  const chosen = Array.from(fileList || []);
  if (!chosen.length) return;
  const accepted = [];
  let total = 0;
  const messages = [];
  for (const file of chosen) {
    const name = safeName(file.webkitRelativePath || file.name);
    const extensionOk = /\.(md|markdown|json|ya?ml|toml|txt|xml)$/i.test(name);
    if (!extensionOk) {
      messages.push(name + ': format tidak didukung.');
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      messages.push(name + ': melebihi batas 5 MB.');
      continue;
    }
    total += file.size;
    accepted.push({ file, name });
  }
  if (total > MAX_TOTAL_BYTES) {
    messages.push('Total berkas melebihi batas 20 MB; pilih kumpulan yang lebih kecil.');
    renderSelection([], messages);
    return;
  }
  renderSelection(accepted, messages);
  if (accepted.length) runAudit(accepted);
}

function renderSelection(files, messages) {
  state.files = files;
  selectedFiles.replaceChildren();
  for (const item of files.slice(0, 8)) {
    const row = document.createElement('div');
    row.className = 'selected-file';
    const name = document.createElement('span');
    name.textContent = item.name;
    const size = document.createElement('b');
    size.textContent = formatBytes(item.file.size);
    row.append(name, size);
    selectedFiles.append(row);
  }
  if (files.length > 8) {
    const more = document.createElement('div');
    more.className = 'selected-file';
    more.textContent = 'dan ' + (files.length - 8) + ' berkas lainnya';
    selectedFiles.append(more);
  }
  for (const message of messages) {
    const warning = document.createElement('div');
    warning.className = 'selected-file selected-file-warning';
    warning.textContent = message;
    selectedFiles.append(warning);
  }
  fileCount.textContent = files.length + ' berkas';
}

async function runAudit(items) {
  findingsElement.replaceChildren();
  state.findings = [];
  const records = [];
  for (const item of items) {
    try {
      records.push({ name: item.name, content: await item.file.text() });
    } catch (error) {
      addFinding('error', 'Berkas tidak dapat dibaca oleh browser.', item.name);
    }
  }
  analyze(records);
}

function analyze(records) {
  const markdown = records.filter((item) => /\.md|\.markdown$/i.test(item.name));
  const agents = markdown.filter((item) => basename(item.name).toLowerCase() === 'agents.md');
  const skills = markdown.filter((item) => basename(item.name).toLowerCase() === 'skill.md');
  const jsonFiles = records.filter((item) => /\.json$/i.test(item.name));
  let ready = 0;
  let review = 0;

  if (!agents.length) {
    addFinding('review', 'AGENTS.md belum ditemukan. Jika proyek memakai instruksi agen, tempatkan berkas ini di akar atau folder proyek yang sesuai.', 'Instruksi proyek');
  } else {
    const rootAgent = agents.find((item) => item.name.split('/').length <= 2);
    addFinding(rootAgent ? 'pass' : 'review', rootAgent ? 'AGENTS.md ditemukan di akar kumpulan berkas.' : 'AGENTS.md ditemukan di folder turunan; pastikan lokasi dan cakupannya memang disengaja.', rootAgent ? rootAgent.name : agents.map((item) => item.name).join(', '));
    if (rootAgent && rootAgent.content.trim()) ready += 1;
    if (!rootAgent) review += 1;
    if (agents.some((item) => !item.content.trim())) {
      addFinding('error', 'Ada AGENTS.md kosong. Tambahkan instruksi yang diperlukan atau hapus berkas kosong.', 'Isi Markdown');
      review += 1;
    } else if (agents.some((item) => /^#{1,6}\s+/m.test(item.content))) {
      addFinding('pass', 'Markdown memiliki setidaknya satu judul yang dapat dibaca.', 'Struktur dokumentasi');
      ready += 1;
    } else {
      addFinding('review', 'Markdown tidak memiliki judul. Ini tetap valid, tetapi judul membantu pembaca dan agen menavigasi instruksi.', 'Struktur dokumentasi');
      review += 1;
    }
  }

  if (!skills.length) {
    addFinding('review', 'SKILL.md belum ditemukan. Tambahkan hanya jika proyek memang membawa Agent Skills.', 'Skills');
    review += 1;
  } else {
    let validSkills = 0;
    for (const skill of skills) {
      const frontmatter = skill.content.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
      const meta = frontmatter ? frontmatter[1] : '';
      const hasName = /^\s*name\s*:\s*\S.+$/m.test(meta);
      const hasDescription = /^\s*description\s*:\s*\S.+$/m.test(meta);
      if (hasName && hasDescription) {
        addFinding('pass', 'Metadata name dan description ditemukan.', skill.name);
        validSkills += 1;
      } else {
        addFinding('review', 'Periksa frontmatter YAML dan pastikan name serta description tersedia.', skill.name);
        review += 1;
      }
    }
    if (validSkills) ready += validSkills;
  }

  const manifestCandidates = jsonFiles.filter((item) => /(^|\/)(mcp|\.mcp|plugin|manifest|claude_desktop_config)\.json$/i.test(item.name) || /mcpservers|\"tools\"\s*:/i.test(item.content));
  if (!manifestCandidates.length) {
    addFinding('review', 'Manifest MCP/plugin JSON tidak terdeteksi. Format vendor lain bisa jadi belum tercakup.', 'Konfigurasi agen');
    review += 1;
  } else {
    for (const candidate of manifestCandidates) {
      try {
        const parsed = JSON.parse(candidate.content);
        const hasMcpServers = parsed && typeof parsed === 'object' && parsed.mcpServers && typeof parsed.mcpServers === 'object';
        const looksLikeManifest = parsed && typeof parsed === 'object' && (parsed.name || parsed.tools || parsed.plugins || hasMcpServers);
        if (looksLikeManifest) {
          addFinding('pass', hasMcpServers ? 'JSON terbaca dan memiliki objek mcpServers.' : 'JSON terbaca; bentuknya menyerupai konfigurasi agen/plugin.', candidate.name);
          ready += 1;
          addFinding('review', 'Pemeriksaan hanya memastikan JSON dan beberapa penanda umum; kecocokan skema vendor belum diuji.', candidate.name);
          review += 1;
        } else {
          addFinding('review', 'JSON terbaca, tetapi struktur manifest tidak dikenali oleh pemeriksaan umum ini.', candidate.name);
          review += 1;
        }
      } catch (error) {
        addFinding('error', 'JSON tidak valid; perbaiki sintaks sebelum memakai konfigurasi.', candidate.name);
        review += 1;
      }
    }
  }

  const localPathPattern = /(?:[A-Z]:\\|\/(?:Users|home|private|var)\/)/i;
  for (const item of records) {
    if (localPathPattern.test(item.content)) {
      addFinding('review', 'Ada jalur lokal yang mungkin hanya berlaku di perangkat tertentu.', item.name);
      review += 1;
    }
  }
  state.summary = { ready, review, scanned: records.length };
  renderReport();
}

function addFinding(type, message, source) {
  const item = { type, message, source };
  state.findings.push(item);
  const row = document.createElement('div');
  row.className = 'finding finding-' + type;
  const icon = document.createElement('span');
  icon.className = 'finding-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = type === 'pass' ? '✓' : type === 'error' ? '!' : '·';
  const body = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = type === 'pass' ? 'Terlihat rapi' : type === 'error' ? 'Perlu diperbaiki' : 'Tinjau manual';
  const description = document.createElement('p');
  description.textContent = message;
  const file = document.createElement('small');
  file.textContent = source || '';
  body.append(title, description, file);
  row.append(icon, body);
  findingsElement.append(row);
}

function renderReport() {
  reportEmpty.hidden = true;
  reportContent.hidden = false;
  const summary = state.summary || { ready: 0, review: 0, scanned: 0 };
  document.getElementById('ready-count').textContent = String(summary.ready);
  document.getElementById('review-count').textContent = String(summary.review);
  document.getElementById('scanned-count').textContent = String(summary.scanned);
  const errors = state.findings.some((item) => item.type === 'error');
  const status = errors ? ['PERLU DIPERBAIKI', 'status-error'] : summary.review ? ['TINJAU MANUAL', 'status-review'] : ['STRUKTUR TERBACA', 'status-good'];
  overallStatus.textContent = status[0];
  overallStatus.className = 'status-pill ' + status[1];
}

function loadSample() {
  const samples = [
    { name: 'AGENTS.md', content: '# Project notes\n\n## Build\nUse the documented project scripts.\n\n## Conventions\nKeep configuration portable and avoid machine-specific paths.' },
    { name: 'skills/release-check/SKILL.md', content: '---\nname: release-check\ndescription: Check release notes and project readiness before a release.\n---\n\n# Release check\nReview the changelog and identify missing release steps.' },
    { name: 'mcp.json', content: '{\n  \"mcpServers\": {\n    \"sample-tool\": {\n      \"command\": \"node\",\n      \"args\": [\"./server.js\"]\n    }\n  }\n}' },
    { name: 'plugin.json', content: '{\n  \"name\": \"sample-helper\",\n  \"description\": \"A sample plugin manifest for the local demo.\",\n  \"tools\": []\n}' }
  ];
  const files = samples.map((sample) => ({
    name: sample.name,
    file: new File([sample.content], sample.name.split('/').pop(), { type: 'text/plain' })
  }));
  renderSelection(files, []);
  runAudit(files);
}

function downloadReport() {
  if (!state.summary) return;
  const date = new Date().toISOString();
  const lines = [
    '# Context Portability Checkup',
    '',
    '- Dibuat: ' + date,
    '- Berkas dibaca: ' + state.summary.scanned,
    '- Temuan siap: ' + state.summary.ready,
    '- Perlu ditinjau: ' + state.summary.review,
    '',
    '> Pemeriksaan struktur dan metadata saja. Hasil ini tidak membuktikan kompatibilitas runtime antarproduk.',
    '',
    '## Temuan',
    ''
  ];
  for (const finding of state.findings) {
    const label = finding.type === 'pass' ? 'Siap' : finding.type === 'error' ? 'Perbaiki' : 'Tinjau';
    lines.push('- **' + label + '** — ' + finding.message + (finding.source ? ' (' + finding.source + ')' : ''));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'context-portability-report.md';
  link.click();
  URL.revokeObjectURL(url);
}

function resetAudit() {
  state.files = [];
  state.findings = [];
  state.summary = null;
  selectedFiles.replaceChildren();
  findingsElement.replaceChildren();
  fileInput.value = '';
  folderInput.value = '';
  fileCount.textContent = '0 berkas';
  reportContent.hidden = true;
  reportEmpty.hidden = false;
  overallStatus.textContent = 'MENUNGGU BERKAS';
  overallStatus.className = 'status-pill status-idle';
}

function basename(path) {
  return path.split('/').pop() || path;
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
