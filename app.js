// ── LEAD SEARCH ──
async function searchLeads() {
  const city = document.getElementById('city').value.trim();
  const focus = document.getElementById('focus').value;

  if (!city) {
    alert('Por favor, informe uma cidade ou região.');
    return;
  }

  const btn = document.getElementById('btn-search');
  const statusBar = document.getElementById('status-bar');
  const statusText = document.getElementById('status-text');
  const errorContainer = document.getElementById('error-container');

  btn.disabled = true;
  errorContainer.innerHTML = '';
  statusBar.classList.remove('hidden');
  document.getElementById('stats-strip').classList.remove('visible');
  document.getElementById('results').innerHTML = '';

  const steps = [
    'Buscando empresas no Google...',
    'Coletando dados de contato...',
    'Verificando CNPJ e endereços...',
    'Verificando presença digital...',
    'Identificando Instagram, Facebook e sites...',
    'Qualificando leads com IA...',
    'Gerando pitch de abordagem...',
    'Montando relatório completo...'
  ];

  let stepIndex = 0;
  const stepInterval = setInterval(() => {
    if (stepIndex < steps.length) {
      statusText.textContent = steps[stepIndex++];
    }
  }, 4000);

  const prompt = `Você é um especialista em prospecção B2B e marketing digital. Sua tarefa é pesquisar empresas reais de "${focus}" em "${city}", Brasil.

Para cada empresa encontrada, avalie se ela PRECISA de uma agência de marketing com base em:
- Presença digital fraca (sem site, site ruim, pouco Instagram)
- Empresa pequena/média em crescimento
- Sem estratégia de marketing visível

Retorne EXATAMENTE um JSON válido com esta estrutura (sem markdown, sem texto extra, apenas JSON puro):
{
  "leads": [
    {
      "nome": "Nome da Empresa",
      "cidade": "Cidade, UF",
      "endereco": "Rua, número, bairro ou null",
      "cnpj": "XX.XXX.XXX/XXXX-XX ou null",
      "email": "contato@empresa.com ou null",
      "telefone": "(XX) XXXXX-XXXX ou null",
      "site": "https://site.com.br ou null",
      "instagram": "@usuario ou null",
      "facebook": "https://facebook.com/pagina ou null",
      "google_maps": "https://maps.google.com/?q=... ou null",
      "score": "alto|medio|baixo",
      "tags_positivas": ["ex: empresa em crescimento", "ex: sem site profissional"],
      "tags_negativas": ["ex: já tem agência conhecida"],
      "motivo_qualificacao": "Explicação em 2-3 frases de por que esta empresa precisa de marketing e como a agência pode ajudar.",
      "pitch_abordagem": "Script sugerido de abordagem para o primeiro contato com esta empresa. Deve ser direto, personalizado para o segmento e mencionar uma dor específica identificada. 3-4 frases."
    }
  ]
}

Busque entre 12 e 18 empresas reais. Priorize empresas que claramente precisam de marketing digital. Se não encontrar algum campo, deixe null. Pesquise com cuidado usando web search para encontrar o máximo de informações reais sobre cada empresa. Retorne APENAS o JSON, nada mais.`;

  try {
    const fetchPromise = fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 6000,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: [{ role: "user", content: prompt }]
      })
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT')), 120000)
    );

    const response = await Promise.race([fetchPromise, timeoutPromise]);
    const data = await response.json();
    clearInterval(stepInterval);

    if (!response.ok) {
      throw new Error(data.error?.message || 'Erro na API');
    }

    // Extract text from response (may include tool_use blocks)
    let fullText = '';
    for (const block of data.content) {
      if (block.type === 'text') fullText += block.text;
    }

    // Find JSON in response
    const jsonMatch = fullText.match(/\{[\s\S]*"leads"[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Não foi possível processar os resultados. Tente novamente.');

    const parsed = JSON.parse(jsonMatch[0]);
    const leads = parsed.leads || [];

    if (leads.length === 0) throw new Error('Nenhum lead encontrado para esta região. Tente outra cidade.');

    renderLeads(leads);

  } catch (err) {
    clearInterval(stepInterval);
    const msg = err.message === 'TIMEOUT'
      ? 'A busca demorou mais que 2 minutos. Tente uma cidade mais específica ou recarregue e tente novamente.'
      : err.message;
    errorContainer.innerHTML = `<div class="error-msg">⚠️ ${msg}</div>`;
    document.getElementById('results').innerHTML = `
      <div class="empty-state">
        <div class="big-icon">😔</div>
        <h3>NENHUM RESULTADO</h3>
        <p>Tente outra cidade ou segmento.</p>
      </div>`;
  } finally {
    btn.disabled = false;
    statusBar.classList.add('hidden');
  }
}

// ── STATUS STORAGE ──
function getStatuses() {
  try { return JSON.parse(localStorage.getItem('lead_statuses') || '{}'); } catch { return {}; }
}

function saveStatus(leadId, status) {
  const all = getStatuses();
  all[leadId] = status;
  localStorage.setItem('lead_statuses', JSON.stringify(all));
}

function getStatus(leadId) {
  return getStatuses()[leadId] || 'pendente';
}

function setLeadStatus(leadId, status, clickedBtn) {
  saveStatus(leadId, status);
  const card = document.querySelector(`.lead-card[data-lead-id="${leadId}"]`);
  if (!card) return;

  card.setAttribute('data-current-status', status);
  card.querySelectorAll('.status-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.status === status);
  });

  updateStatusStats();
  applyCurrentFilter();
}

function updateStatusStats() {
  const cards = document.querySelectorAll('.lead-card[data-lead-id]');
  let pendente = 0, naoQuis = 0, reuniao = 0;

  cards.forEach(c => {
    const s = c.getAttribute('data-current-status') || 'pendente';
    if (s === 'pendente') pendente++;
    else if (s === 'nao_quis') naoQuis++;
    else if (s === 'reuniao') reuniao++;
  });

  const elReuniao = document.getElementById('stat-reuniao');
  const elPendente = document.getElementById('stat-pendente');
  if (elReuniao) elReuniao.textContent = reuniao;
  if (elPendente) elPendente.textContent = pendente;
}

// ── FILTER ──
let currentFilter = 'todos';

function filterLeads(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  applyCurrentFilter();
}

function applyCurrentFilter() {
  document.querySelectorAll('.lead-card[data-lead-id]').forEach(card => {
    const status = card.getAttribute('data-current-status') || 'pendente';
    const show = currentFilter === 'todos' || status === currentFilter;
    card.style.display = show ? '' : 'none';
  });
}

// ── RENDER LEADS ──
function renderLeads(leads) {
  const resultsEl = document.getElementById('results');
  const statsStrip = document.getElementById('stats-strip');
  const filterBar = document.getElementById('filter-bar');

  const high = leads.filter(l => l.score === 'alto').length;
  const withInsta = leads.filter(l => l.instagram).length;
  const noSite = leads.filter(l => !l.site).length;

  document.getElementById('stat-total').textContent = leads.length;
  document.getElementById('stat-high').textContent = high;
  document.getElementById('stat-instagram').textContent = withInsta;
  document.getElementById('stat-no-site').textContent = noSite;

  statsStrip.classList.add('visible');
  filterBar.classList.add('visible');

  // Reset filter to "todos"
  currentFilter = 'todos';
  document.querySelectorAll('.filter-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.filter === 'todos')
  );

  resultsEl.innerHTML = leads.map((lead, i) => {
    const leadId = `lead_${i}_${lead.nome.replace(/\s+/g, '_').toLowerCase()}`;
    const currentStatus = getStatus(leadId);
    const scoreClass = lead.score === 'alto' ? 'score-high' : lead.score === 'medio' ? 'score-mid' : 'score-low';
    const scoreTxt = lead.score === 'alto' ? '🔥 LEAD QUENTE' : lead.score === 'medio' ? '⚡ POTENCIAL MÉDIO' : '💤 BAIXA PRIORIDADE';

    const tagsPos = (lead.tags_positivas || []).map(t => `<span class="tag">${t}</span>`).join('');
    const tagsNeg = (lead.tags_negativas || []).map(t => `<span class="tag negative">${t}</span>`).join('');

    const siteHtml = lead.site
      ? `<span class="meta-item has-value"><span class="icon">🌐</span><a href="${lead.site}" target="_blank">${lead.site.replace(/https?:\/\//, '')}</a></span>`
      : `<span class="meta-item no-value"><span class="icon">🌐</span>Sem site</span>`;

    const instaHtml = lead.instagram
      ? `<span class="meta-item has-value"><span class="icon">📸</span><a href="https://instagram.com/${lead.instagram.replace('@', '')}" target="_blank">${lead.instagram}</a></span>`
      : `<span class="meta-item no-value"><span class="icon">📸</span>Sem Instagram</span>`;

    const phoneHtml = lead.telefone
      ? `<span class="meta-item has-value"><span class="icon">📞</span>${lead.telefone}</span>`
      : '';

    const emailHtml = lead.email
      ? `<span class="meta-item has-value"><span class="icon">✉️</span><a href="mailto:${lead.email}">${lead.email}</a></span>`
      : '';

    const cnpjHtml = lead.cnpj
      ? `<span class="meta-item has-value"><span class="icon">🏢</span>${lead.cnpj}</span>`
      : '';

    const enderecoHtml = lead.endereco
      ? `<span class="meta-item has-value"><span class="icon">🗺️</span>${lead.endereco}</span>`
      : '';

    const facebookHtml = lead.facebook
      ? `<span class="meta-item has-value"><span class="icon">👥</span><a href="${lead.facebook}" target="_blank">Facebook</a></span>`
      : `<span class="meta-item no-value"><span class="icon">👥</span>Sem Facebook</span>`;

    const mapsHtml = lead.google_maps
      ? `<span class="meta-item has-value"><span class="icon">📍</span><a href="${lead.google_maps}" target="_blank">${lead.cidade}</a></span>`
      : `<span class="meta-item"><span class="icon">📍</span>${lead.cidade}</span>`;

    const pitchHtml = lead.pitch_abordagem
      ? `<div class="card-pitch"><span class="pitch-label">🎯 PITCH DE ABORDAGEM</span>${lead.pitch_abordagem}</div>`
      : '';

    return `
    <div class="lead-card ${scoreClass}" data-lead-id="${leadId}" data-current-status="${currentStatus}" style="animation-delay: ${i * 0.07}s">
      <div class="card-top">
        <div class="company-name">${lead.nome}</div>
        <div class="score-badge">${scoreTxt}</div>
      </div>
      <div class="card-meta">
        ${mapsHtml}
        ${phoneHtml}
        ${emailHtml}
        ${siteHtml}
        ${instaHtml}
        ${facebookHtml}
      </div>
      ${cnpjHtml || enderecoHtml ? `<div class="card-meta" style="margin-top:-6px">${cnpjHtml}${enderecoHtml}</div>` : ''}
      <div class="tag-list">${tagsPos}${tagsNeg}</div>
      <div class="card-reason">💡 <strong>Por que prospectar:</strong> ${lead.motivo_qualificacao}</div>
      ${pitchHtml}
      <div class="status-bar">
        <span class="status-label">STATUS:</span>
        <button class="status-btn ${currentStatus === 'pendente' ? 'active' : ''}" data-status="pendente" onclick="setLeadStatus('${leadId}','pendente',this)">⏳ Pendente</button>
        <button class="status-btn ${currentStatus === 'nao_quis' ? 'active' : ''}" data-status="nao_quis" onclick="setLeadStatus('${leadId}','nao_quis',this)">❌ Não quis</button>
        <button class="status-btn ${currentStatus === 'reuniao' ? 'active' : ''}" data-status="reuniao" onclick="setLeadStatus('${leadId}','reuniao',this)">✅ Converteu em reunião</button>
      </div>
    </div>`;
  }).join('');

  updateStatusStats();
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('city').addEventListener('keydown', e => {
    if (e.key === 'Enter') searchLeads();
  });
});
