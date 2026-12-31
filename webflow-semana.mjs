// webflow-semana.mjs
// Atualiza o item "Combustíveis (semana atual)" no CMS do Webflow a partir do
// combustiveis.json e publica só esse item. Nunca publica o site: o que estiver
// por publicar no Designer continua por publicar.
//
// A página /precos-combustiveis lê este item no HTML que o servidor entrega
// (H1, linha "Atualizado a", frase-resumo, nota de estado, cartões da previsão, secção "Quanto acertou a nossa
// previsão?" e schema Article e Dataset), por isso
// os textos aqui são calculados com as mesmas regras do script da página.
//
// Uso:
//   WEBFLOW_TOKEN=... node webflow-semana.mjs     na Action (token do site com cms:read e cms:write)
//   node webflow-semana.mjs --print               só mostra os campos calculados, não toca no Webflow
//   node webflow-semana.mjs --print --json x.json idem, a partir de outro ficheiro

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.env.WEBFLOW_API || 'https://api.webflow.com/v2';
// Coleção "Combustíveis (semana atual)" e o seu único item, no site literaciafinanceira.pt (Webflow).
const COLLECTION_ID = process.env.WEBFLOW_COLLECTION_ID || '6ad5dfb5d03030a3b8d47026';
const ITEM_ID = process.env.WEBFLOW_ITEM_ID || '6ad5dfd6adfdb13ffdac84f1';
const TOKEN = process.env.WEBFLOW_TOKEN || '';
const PRINT = process.argv.includes('--print');
const JSON_PATH = argumento('--json') || 'combustiveis.json';

const BASE = 'Preço dos Combustíveis na Próxima Semana';
const DADOS_URL = 'https://raw.githubusercontent.com/pedrofintech/combustiveis-dados/main/combustiveis.json';
const ORG = { '@type': 'Organization', name: 'Literacia Financeira', url: 'https://www.literaciafinanceira.pt' };
const PAGINA = 'https://www.literaciafinanceira.pt/precos-combustiveis';
const DATA_PUBLICACAO = '2026-07-02';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function argumento(nome) {
  const i = process.argv.indexOf(nome);
  return i !== -1 ? process.argv[i + 1] : '';
}

/* ---- As mesmas regras do script da página (embed principal e embed "fase da semana") ---- */
function dataPT(iso) {
  const p = iso.split('-');
  return `${parseInt(p[2], 10)} de ${MESES[parseInt(p[1], 10) - 1]} de ${p[0]}`;
}
function semanaPT(inicio, fim) {
  const a = inicio.split('-'), b = fim.split('-');
  if (a[1] === b[1]) return `${+a[2]} a ${+b[2]} de ${MESES[+b[1] - 1]}`;
  return `${+a[2]} de ${MESES[+a[1] - 1]} a ${+b[2]} de ${MESES[+b[1] - 1]}`;
}
function decimas(v) { return Math.round(Math.abs(v) * 1000); }
function fmtCent(v) {
  const d = decimas(v);
  const s = (d % 10 === 0 ? String(d / 10) : (d / 10).toFixed(1)).replace('.', ',');
  return s + (d === 10 ? ' cêntimo' : ' cêntimos');
}
function estado(variacao) {
  if (decimas(variacao) === 0) return 'estavel';
  return variacao < 0 ? 'desce' : 'sobe';
}
function fmtPreco(v) { return v.toFixed(3).replace('.', ',') + '€'; }
/* Preço atual e preço com a variação já arredondada, como nos cartões da página
   (2,040€ - 0,070 = 1,970€). Vai no texto do HTML do servidor para os números
   ficarem legíveis sem JavaScript. */
function precos(c) {
  const agora = Math.round(c.atual * 1000) / 1000;
  if (decimas(c.variacao) === 0) return ` (${fmtPreco(agora)}/L)`;
  const depois = agora + (c.variacao < 0 ? -1 : 1) * decimas(c.variacao) / 1000;
  return ` (de ${fmtPreco(agora)} para ${fmtPreco(depois)}/L)`;
}
function miolo(D) {
  const st1 = estado(D.gasoleo.variacao), st2 = estado(D.gasolina.variacao);
  const p1 = precos(D.gasoleo), p2 = precos(D.gasolina);
  if (st1 === 'estavel' && st2 === 'estavel') {
    return `estabilidade nos preços do <strong>gasóleo</strong>${p1} e da <strong>gasolina 95</strong>${p2}`;
  }
  if (st1 === st2) {
    return `uma ${st1 === 'desce' ? 'descida' : 'subida'} de cerca de ${fmtCent(D.gasoleo.variacao)}` +
      ` no <strong>gasóleo</strong>${p1} e de ${fmtCent(D.gasolina.variacao)} na <strong>gasolina 95</strong>${p2}`;
  }
  const f = (v, nome, fem, p) => {
    const st = estado(v);
    if (st === 'estavel') return `estabilidade ${fem ? 'na' : 'no'} <strong>${nome}</strong>${p}`;
    return `uma ${st === 'desce' ? 'descida' : 'subida'} de cerca de ${fmtCent(v)} ${fem ? 'na' : 'no'} <strong>${nome}</strong>${p}`;
  };
  return `${f(D.gasoleo.variacao, 'gasóleo', false, p1)} e ${f(D.gasolina.variacao, 'gasolina 95', true, p2)}`;
}


/* ---- Cartões da previsão no HTML do servidor (a mesma marcação do embed antigo dos cartões e do
   renderCard() do script da página, que continua a atualizá-los a partir do JSON) ---- */
const ICO = '<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 14V3.5C3 2.672 3.672 2 4.5 2h3C8.328 2 9 2.672 9 3.5V14M2 14h8M9 6h1.5c.828 0 1.5.672 1.5 1.5v3a1 1 0 1 0 2 0V6.414a1 1 0 0 0-.293-.707L12 4M4.8 4.5h2.4v3H4.8v-3Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SETA = '<svg class="lfc-comb-mini-arrow" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 8h10m0 0L9.5 4.5M13 8l-3.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TRI = {
  desce: '<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg"><path d="M6 10.5 1 3.5h10Z" fill="currentColor"/></svg>',
  sobe: '<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg"><path d="M6 1.5 11 8.5H1Z" fill="currentColor"/></svg>'
};
function cartao(id, classeIco, nome, c, emCurso) {
  const st = estado(c.variacao);
  const delta = st === 'estavel' ? 'Sem alterações' : `${TRI[st]}<span>${c.variacao < 0 ? '-' : '+'}${fmtCent(c.variacao)}</span>`;
  const agora = Math.round(c.atual * 1000) / 1000;
  const previsto = agora + (c.variacao < 0 ? -1 : 1) * decimas(c.variacao) / 1000;
  return `<div class="lfc-comb-card is-${st}" id="${id}"><div class="lfc-comb-card-top">` +
    `<span class="lfc-comb-fuel-ico ${classeIco}">${ICO}</span><span class="lfc-comb-fuel-name">${nome}</span></div>` +
    `<div class="lfc-comb-card-label">${emCurso ? 'Variação desta semana' : 'Variação prevista'}</div>` +
    `<div class="lfc-comb-card-delta" data-delta>${delta}</div>` +
    `<div class="lfc-comb-card-prices">Preço médio: <span data-agora>${fmtPreco(agora)}</span>${SETA}<span data-previsto>${fmtPreco(previsto)}</span>/L</div></div>`;
}
function cartoesHtml(D, emCurso) {
  return `<div class="lfc-comb-cards">${cartao('lfc-comb-card-gasoleo', 'is-gasoleo', 'Gasóleo simples', D.gasoleo, emCurso)}` +
    `${cartao('lfc-comb-card-gasolina', 'is-gasolina', 'Gasolina 95 simples', D.gasolina, emCurso)}</div>`;
}

/* ---- Secção "Quanto acertou a nossa previsão?" (placar.mjs -> dados.placar) e dados estruturados ---- */
const cent1 = (v) => (Math.round(Math.abs(v) * 10) / 10).toFixed(1).replace('.', ',');
const sinal = (v) => (typeof v !== 'number' ? '-' : (v > 0 ? '+' : v < 0 ? '-' : '') + cent1(v));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaMes = (iso) => { const p = iso.split('-'); return `${+p[2]} ${MES3[+p[1] - 1]}`; };
function placarHtml(P) {
  if (!P || !P.semanas || !Array.isArray(P.ultimas) || !P.ultimas.length) return '';
  const g = P.gasoleo, a = P.gasolina;
  const comSetor = P.semanasComSetor && P.semanasComSetor < P.semanas ? ` (nas ${P.semanasComSetor} semanas em que a registámos)` : '';
  const texto =
    `Todas as semanas comparamos a nossa previsão com a variação oficial, calculada a partir dos preços médios que a Direção-Geral de Energia e Geologia (DGEG) publica para cada segunda-feira.<br>‍<br>` +
    `Nas últimas ${P.semanas} semanas, a previsão do nosso modelo falhou em média <strong>${cent1(g.erroMedioModelo)} cêntimos por litro no gasóleo</strong> ` +
    `e <strong>${cent1(a.erroMedioModelo)} cêntimos na gasolina 95</strong>. ` +
    (typeof g.erroMedioSetor === 'number' && typeof a.erroMedioSetor === 'number'
      ? `A previsão do setor que é divulgada à sexta-feira falhou em média ${cent1(g.erroMedioSetor)} e ${cent1(a.erroMedioSetor)} cêntimos${comSetor}.`
      : '');
  const linhas = P.ultimas.slice().reverse().map((u) =>
    `<tr><td>${diaMes(u.semana)}</td><td class="num">${sinal(u.gasoleo.modelo)}</td><td class="num">${sinal(u.gasoleo.real)}</td>` +
    `<td class="num">${sinal(u.gasolina.modelo)}</td><td class="num">${sinal(u.gasolina.real)}</td></tr>`).join('');
  return `<style>#lfc-comb-placar table{width:100%;border-collapse:collapse;font-size:14px;line-height:20px}` +
    `#lfc-comb-placar th{text-align:left;font-size:13px;font-weight:600;color:#4F5969;padding:10px 0;border-bottom:1px solid #E9ECF1;vertical-align:bottom}` +
    `#lfc-comb-placar td{padding:10px 0;border-bottom:1px solid #E9ECF1;color:#202432;font-weight:500}` +
    `#lfc-comb-placar .num{text-align:right;padding-left:8px;white-space:nowrap}#lfc-comb-placar .lfc-comb-placar-nota{margin-top:12px}` +
    `@media (max-width:479px){#lfc-comb-placar table{font-size:13px}#lfc-comb-placar th{font-size:12px}}</style>` +
    `<h2 class="heading-style-h2">Quanto acertou a nossa previsão?</h2><div class="spacer-1-5"></div>` +
    `<div class="text-color-secondary"><div>${texto}</div></div><div class="spacer-1-5"></div>` +
    `<div id="lfc-comb-placar"><table><thead><tr><th>Semana</th><th class="num">Gasóleo<br>previsto</th><th class="num">Gasóleo<br>real</th>` +
    `<th class="num">Gasolina<br>prevista</th><th class="num">Gasolina<br>real</th></tr></thead><tbody>${linhas}</tbody></table>` +
    `<div class="text-color-secondary lfc-comb-placar-nota"><sup>Variação do preço médio em cêntimos por litro face à semana anterior, em Portugal continental. ` +
    `Previsto: valor publicado nesta página antes de a semana começar. Real: diferença entre os ` +
    `<a class="blue-link" href="https://precoscombustiveis.dgeg.gov.pt/estatistica/preco-medio-diario/" target="_blank" rel="noopener">preços médios diários da DGEG</a> ` +
    `de duas segundas-feiras seguidas. Cálculos do Literacia Financeira.</sup></div></div>` +
    `<div class="spacer-4"></div>`;
}
function dataset(D, range) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Previsão semanal dos preços do gasóleo e da gasolina 95 em Portugal',
    description: `Previsão da variação do preço médio do gasóleo simples e da gasolina 95 simples em Portugal continental para a semana de ${range}, ` +
      'calculada pelo modelo do Literacia Financeira, com o histórico de acerto face às médias oficiais da DGEG.',
    url: PAGINA,
    temporalCoverage: `${D.semanaInicio}/${D.semanaFim}`,
    spatialCoverage: { '@type': 'Place', name: 'Portugal continental' },
    dateModified: D.atualizado,
    inLanguage: 'pt-PT',
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    creator: ORG,
    variableMeasured: ['Variação prevista do preço médio do gasóleo simples (cêntimos por litro)', 'Variação prevista do preço médio da gasolina 95 simples (cêntimos por litro)'],
    distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: DADOS_URL }
  };
}
const ld = (o, id) => `<script type="application/ld+json"${id ? ` id="${id}"` : ''}>${JSON.stringify(o).replace(/<\//g, '<\\/')}</script>`;
const rt = (html) => `<div data-rt-embed-type='true'>${html}</div>`;

/* Data de hoje em Lisboa, AAAA-MM-DD (o runner está em UTC) */
function hojeLisboa() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function diasEntre(isoA, isoB) {
  return Math.round((Date.parse(`${isoB}T00:00:00Z`) - Date.parse(`${isoA}T00:00:00Z`)) / 86400000);
}

export function camposDoItem(D, hoje = hojeLisboa()) {
  const range = semanaPT(D.semanaInicio, D.semanaFim);
  const fresca = diasEntre(D.atualizado, hoje) < 12;   // igual ao syncTitulo() da página
  const emCurso = hoje >= D.semanaInicio;              // igual ao emCurso() do embed "fase da semana"
  const m = miolo(D);

  // H1 sempre sobre a próxima semana, que é o que as pessoas pesquisam. De quarta a domingo leva
  // a semana da previsão ("(30 de novembro a 6 de dezembro)"). À segunda e à terça fica sem data,
  // porque a previsão seguinte só sai à quarta-feira: o "(em vigor: ...)" que esteve aqui desde
  // 19/10/2026 coincidiu com a queda de cliques no Search Console nas pesquisas "próxima semana".
  // Sem data também se o JSON tiver mais de 12 dias.
  const titulo = !fresca || emCurso ? BASE : `${BASE} (${range})`;
  const frase = emCurso
    ? `Esta semana, de <strong>${range}</strong>, os preços em vigor refletem ${m}. A previsão para a próxima semana sai na quarta-feira.`
    : `Nova semana, novos preços: para <strong>${range}</strong>, o nosso modelo aponta para ${m}.`;

  let nota;
  if (!emCurso) nota = 'Os preços mudam à segunda-feira e a confirmação oficial (DGEG) chega à terça-feira';
  else if (D.fonte === 'dgeg-confirmado') nota = `Preços em vigor esta semana (${range}), confirmados pela DGEG`;
  else if (D.fonte === 'modelo-proprio') nota = `Preços em vigor esta semana (${range}) - estimativa do nosso modelo até à confirmação oficial da DGEG`;
  else nota = `Preços em vigor esta semana (${range})`;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: titulo,
    inLanguage: 'pt-PT',
    datePublished: DATA_PUBLICACAO,
    dateModified: D.atualizado,
    author: ORG,
    publisher: ORG,
    mainEntityOfPage: PAGINA
  };
  // Só o JSON: o <script type="application/ld+json"> está no embed da página (id lfc-comb-schema).
  const schemaJson = JSON.stringify(schema).replace(/<\//g, '<\\/');

  return {
    'titulo-h1': titulo,
    'semana': range,
    'atualizado-a': dataPT(D.atualizado),
    'frase-resumo': `<p>${frase}</p>`,
    'estado': nota,
    'schema-json-ld': schemaJson,
    // Cartões no topo da página (o script da página atualiza-os a partir do JSON)
    'cartoes-html': rt(cartoesHtml(D, emCurso)),
    // Secção do placar antes das perguntas frequentes, com o schema Article (id lfc-comb-schema, que o script da
    // página reconhece e não duplica) e o Dataset no HTML do servidor
    'historico-html': rt(placarHtml(D.placar) + ld(schema, 'lfc-comb-schema') + ld(dataset(D, range)))
  };
}

function validaJson(j) {
  return j && j.gasoleo && j.gasolina &&
    typeof j.gasoleo.atual === 'number' && typeof j.gasoleo.variacao === 'number' &&
    typeof j.gasolina.atual === 'number' && typeof j.gasolina.variacao === 'number' &&
    typeof j.semanaInicio === 'string' && typeof j.semanaFim === 'string' && typeof j.atualizado === 'string';
}

/* ---- API do Webflow ---- */
async function webflow(metodo, caminho, corpo) {
  const res = await fetch(API + caminho, {
    method: metodo,
    headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/json', 'content-type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  const texto = await res.text();
  let json = null;
  try { json = texto ? JSON.parse(texto) : null; } catch { /* resposta sem JSON */ }
  return { status: res.status, ok: res.ok, json, texto };
}

const semTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function igual(live, novo) {
  return Object.keys(novo).every((k) =>
    /-html$|^frase-resumo$/.test(k) ? semTags(live[k]) === semTags(novo[k]) : String(live[k] ?? '') === novo[k]);
}

async function main() {
  const D = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  if (!validaJson(D)) {
    console.error('webflow-semana: combustiveis.json incompleto (faltam atualizado, semanaInicio/Fim ou variações).');
    process.exit(1);
  }
  const campos = camposDoItem(D);

  if (PRINT) {
    console.log(JSON.stringify(campos, null, 2));
    return;
  }
  if (!TOKEN) {
    console.log('webflow-semana: sem WEBFLOW_TOKEN, não mexo no Webflow.');
    return;
  }

  // 1) O item já está no site? Enquanto o site não for publicado uma vez com a coleção nova,
  //    não há versão live e a Action não tem nada para atualizar.
  const live = await webflow('GET', `/collections/${COLLECTION_ID}/items/${ITEM_ID}/live`);
  if (live.status === 404) {
    console.log('webflow-semana: o item ainda não existe no site publicado. Publica o site uma vez no Webflow e a partir daí a Action atualiza-o sozinha.');
    return;
  }
  if (!live.ok) {
    console.error(`webflow-semana: erro ao ler o item (${live.status}): ${live.texto.slice(0, 300)}`);
    process.exit(1);
  }
  if (igual(live.json.fieldData || {}, campos)) {
    console.log(`webflow-semana: sem alterações (${campos['titulo-h1']}; ${campos['atualizado-a']}).`);
    return;
  }

  // 2) Atualiza o item (versão de trabalho) e 3) publica só esse item.
  const upd = await webflow('PATCH', `/collections/${COLLECTION_ID}/items/${ITEM_ID}`, {
    isArchived: false, isDraft: false, fieldData: campos
  });
  if (!upd.ok) {
    console.error(`webflow-semana: erro ao atualizar o item (${upd.status}): ${upd.texto.slice(0, 300)}`);
    process.exit(1);
  }
  const pub = await webflow('POST', `/collections/${COLLECTION_ID}/items/publish`, { itemIds: [ITEM_ID] });
  if (!pub.ok) {
    console.error(`webflow-semana: erro ao publicar o item (${pub.status}): ${pub.texto.slice(0, 300)}`);
    process.exit(1);
  }
  console.log(`webflow-semana: item atualizado e publicado (${campos['titulo-h1']}; ${campos['atualizado-a']}).`);
}

// Corre só quando é chamado diretamente (node webflow-semana.mjs); importado como módulo expõe camposDoItem().
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error('webflow-semana:', e.message || e); process.exit(1); });
}
