"use strict";
// Qual é o Clipe?: o clipe do YouTube para num segundo qualquer. Música e cantor de cara: 3 pontos; com outro momento do clipe: 2;
// depois de ouvir um pedaço, acertar a música ou o cantor: 1; nas 4 opções: meio ponto.
const $ = id => document.getElementById(id), espera = ms => new Promise(r => setTimeout(r, ms));
const ESTILOS = { "Pop internacional": "🌎", "Rock": "🎸", "Anos 80": "📼", "Anos 2000": "💿", "Rock nacional": "🤘", "Sertanejo": "🤠",
  "Funk": "🔊", "Pagode": "🥁", "Axé": "🎉", "Forró e piseiro": "🪗", "Pop nacional": "🎤" };
const MUSICAS = LISTA.map(([estilo, artista, musica, id]) => ({ estilo, artista, musica, id }));
for (const e of Object.keys(ESTILOS)) if (MUSICAS.filter(m => m.estilo === e).length < 4) throw Error("estilo com menos de 4 músicas: " + e);
const DICA_SEG = 6;

let times = JSON.parse(localStorage.clipeTimes || "null") || ["Time 1", "Time 2"], meta = +localStorage.clipeMeta || 15;
let pontos = [], usados = [], vez = 0, atual = null, nivel = 3, alvoT = 0, fase = "", P = null, pronto = false, vigia = 0, desiste = 0, tocando = 0;
const tocadas = new Set(JSON.parse(localStorage.clipeTocadas || "[]")); // não repete entre partidas até acabar o estilo

function mostra(id) { document.querySelectorAll(".tela").forEach(t => t.classList.toggle("show", t.id === id)); $("sair").style.display = id === "rodada" || id === "escolha" ? "block" : "none"; scrollTo(0, 0); }
const num = p => String(p).replace(".", ","); // 2.5 → 2,5
const fmt = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---------- início ----------
function desenhaTimes() {
  $("times").innerHTML = times.map((t, i) => `<input maxlength="18" value="${esc(t)}" aria-label="Nome do time ${i + 1}" data-i="${i}">`).join("");
  $("times").querySelectorAll("input").forEach(e => e.oninput = () => { times[e.dataset.i] = e.value; });
  $("metas").innerHTML = [10, 15, 20].map(n => `<button class="chip ${n === meta ? "on" : ""}" data-n="${n}">${n}</button>`).join(" ");
  $("metas").querySelectorAll("button").forEach(b => b.onclick = () => { meta = +b.dataset.n; desenhaTimes(); });
}
$("mais").onclick = () => { if (times.length < 6) times.push("Time " + (times.length + 1)); desenhaTimes(); };
$("menos").onclick = () => { if (times.length > 1) times.pop(); desenhaTimes(); };
$("comecar").onclick = () => {
  times = times.map((t, i) => t.trim() || "Time " + (i + 1)); localStorage.clipeTimes = JSON.stringify(times); localStorage.clipeMeta = meta;
  pontos = times.map(() => 0); usados = []; vez = 0; escolha();
};
$("denovo").onclick = () => mostra("inicio");
$("sair").onclick = () => { if (confirma()) fim(); };
let pedido = 0; function confirma() { // dois toques em 3 s para encerrar, sem janela do navegador
  if (Date.now() - pedido < 3000) return true;
  pedido = Date.now(); $("sair").textContent = "Toque de novo"; setTimeout(() => { $("sair").textContent = "Encerrar"; }, 3000); return false;
}

// ---------- placar e escolha do estilo ----------
const placar = () => times.map((t, i) => `<span class="${i === vez ? "vez" : ""}">${esc(t)}: ${num(pontos[i])}</span>`).join("");
// se a página recarregar, a partida volta daqui
const salvaPartida = () => { localStorage.clipePartida = JSON.stringify({ times, pontos, vez, meta, usados }); };
function escolha() {
  // estilo escolhido fica bloqueado para todos até todos serem usados; aí liberam de novo
  const total = Object.keys(ESTILOS).length;
  if (usados.length >= total) usados = [];
  salvaPartida();
  para(); $("placar").innerHTML = placar(); $("vezDe").textContent = "Vez de " + times[vez];
  $("faltam").textContent = usados.length ? `Faltam ${total - usados.length} de ${total} · depois todos voltam` : "";
  $("estilos").innerHTML = Object.entries(ESTILOS).map(([e, i]) => `<button data-e="${e}" ${usados.includes(e) ? "disabled" : ""}><i>${i}</i>${e}</button>`).join("");
  $("estilos").querySelectorAll("button").forEach(b => b.onclick = () => rodada(b.dataset.e));
  mostra("escolha");
}
function sorteia(estilo) {
  let pool = MUSICAS.filter(m => m.estilo === estilo && !tocadas.has(m.id));
  if (!pool.length) { MUSICAS.filter(m => m.estilo === estilo).forEach(m => tocadas.delete(m.id)); pool = MUSICAS.filter(m => m.estilo === estilo); }
  return pool[Math.random() * pool.length | 0];
}

// ---------- rodada ----------
function rodada(estilo) {
  if (!usados.includes(estilo)) { usados.push(estilo); salvaPartida(); }
  atual = sorteia(estilo); nivel = 3;
  $("placar2").innerHTML = `<div id="placar">${placar()}</div>`;
  $("info").innerHTML = `${esc(times[vez])} · <span class="estilo">${ESTILOS[estilo]} ${estilo}</span>`;
  $("resposta").innerHTML = ""; $("botoes").innerHTML = ""; $("tempo").style.display = "none";
  mostra("rodada"); prepara();
}
function capa(html) { $("capa").innerHTML = html; $("capa").classList.remove("some"); }
function prepara() {
  capa("⏳<br>Preparando o clipe..."); fase = "carregando";
  if (!pronto) return; // a API do YouTube ainda está chegando: onYouTubeIframeAPIReady chama de novo
  clearTimeout(desiste); desiste = setTimeout(falhou, 25000);
  alvoT = 30 + Math.floor(Math.random() * 90); fase = "buscando"; carrega(); // entre 0:30 e 2:00: depois da abertura, antes do fim
}
function falhou() { // clipe bloqueado fora do YouTube ou que não carregou: outro do mesmo estilo, sem alarde
  if (fase === "pronto" || !atual) return;
  tocadas.add(atual.id); salvaTocadas(); atual = sorteia(atual.estilo); prepara();
}
function tocaDe(t) {
  if ([-1, 5].includes(P.getPlayerState())) P.loadVideoById({ videoId: atual.id, startSeconds: t }); else { P.seekTo(t, true); P.playVideo(); }
  P.unMute(); P.setVolume(100);
}
function aoMudar(e) {
  if (fase === "buscando" && e.data === YT.PlayerState.ENDED) { alvoT = Math.floor(alvoT / 2); carrega(); } // clipe mais curto que o ponto sorteado
}
// Um player novo a cada clipe, já no ponto sorteado, com autoplay sem som: é o único jeito que o navegador deixa começar sozinho
// (trocar o vídeo de um player existente ou pular depois de começar trava em vários navegadores).
function carrega() {
  if (P) try { P.destroy(); } catch (_) {}
  $("tv").insertAdjacentHTML("afterbegin", `<div id="player"></div>`);
  P = new YT.Player("player", {
    videoId: atual.id,
    playerVars: { autoplay: 1, mute: 1, start: alvoT, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1 },
    events: { onStateChange: aoMudar, onError: () => { if (fase !== "pronto") falhou(); } },
  });
  let desde = Date.now();
  clearInterval(vigia); vigia = setInterval(() => {
    if (fase !== "buscando") return clearInterval(vigia);
    if (Date.now() - desde > 9000) { alvoT += 5; return carrega(); }
    if (!P.getPlayerState || P.getPlayerState() !== YT.PlayerState.PLAYING || P.getCurrentTime() < alvoT + .3) return;
    clearInterval(vigia); P.pauseVideo(); fase = "parando";
    setTimeout(() => { fase = "pronto"; clearTimeout(desiste); alvoT = P.getCurrentTime(); congelou(); }, 400);
  }, 100);
}
function congelou() {
  tocadas.add(atual.id); salvaTocadas();
  $("capa").classList.add("some"); $("tempo").textContent = "⏸ " + fmt(alvoT); $("tempo").style.display = "block";
  if (nivel === 3) botoes3(); else botoes2();
}
const salvaTocadas = () => { localStorage.clipeTocadas = JSON.stringify([...tocadas]); };
function botoes3() {
  $("botoes").innerHTML = `<button class="sei" id="b1">Já sei! Ver resposta (3 pontos)</button><button class="meio" id="b3">Só sei a música ou o cantor (1 ponto)</button><button class="dica" id="b2">🔀 Trocar o momento do clipe</button>`;
  $("b1").onclick = () => revela(3); $("b3").onclick = () => revela(1); $("b2").onclick = trocaMomento;
}
function trocaMomento() { // outro ponto sorteado do mesmo clipe, longe do primeiro
  nivel = 2; $("botoes").innerHTML = ""; $("tempo").style.display = "none"; capa("⏳<br>Trocando o momento...");
  let novo; do novo = 30 + Math.floor(Math.random() * 90); while (Math.abs(novo - alvoT) < 20);
  alvoT = novo; fase = "buscando"; clearTimeout(desiste); desiste = setTimeout(falhou, 25000); carrega();
}
function botoes2() {
  $("botoes").innerHTML = `<button class="sei" id="b1">Já sei! Ver resposta (2 pontos)</button><button class="meio" id="b3">Só sei a música ou o cantor (1 ponto)</button><button class="dica" id="b2">🎵 Continuar: ouvir um pedaço</button>`;
  $("b1").onclick = () => revela(2); $("b3").onclick = () => revela(1); $("b2").onclick = () => { nivel = 1; ouve(); };
}
function botoes1() {
  $("botoes").innerHTML = `<button class="sei" id="b1">Já sei! Ver resposta (1 ponto pela música ou pelo cantor)</button><button class="dica" id="b2">🎵 Ouvir de novo</button><button class="dica" id="b3">Mostrar 4 opções (meio ponto)</button>`;
  $("b1").onclick = () => revela(1); $("b2").onclick = ouve; $("b3").onclick = opcoes;
}
async function ouve() { // só o som: a tela fica coberta para não mostrar mais imagens
  const meu = ++tocando; $("botoes").innerHTML = "";
  capa(`<div><span class="nota">🎵</span>Escuta...</div>`);
  tocaDe(alvoT);
  await espera(DICA_SEG * 1000); if (meu !== tocando) return;
  P.pauseVideo(); P.mute(); P.seekTo(alvoT, true); await espera(500); if (meu !== tocando) return;
  $("capa").classList.add("some"); botoes1();
}
function opcoes() {
  nivel = .5;
  const outras = MUSICAS.filter(m => m.estilo === atual.estilo && m.id !== atual.id && m.musica !== atual.musica).sort(() => Math.random() - .5).slice(0, 3);
  const ops = [atual, ...outras].sort(() => Math.random() - .5);
  $("botoes").innerHTML = ops.map((m, i) => `<button class="op" data-i="${i}">${esc(m.musica)} — ${esc(m.artista)}</button>`).join("");
  $("botoes").querySelectorAll("button").forEach(b => b.onclick = () => {
    const m = ops[b.dataset.i], certo = m === atual;
    $("botoes").querySelectorAll("button").forEach(x => { x.disabled = true; if (ops[x.dataset.i] === atual) x.classList.add("certo"); });
    if (!certo) b.classList.add("errado");
    revela(.5, certo);
  });
}
function revela(vale, certoOpcao) { // mostra o nome e deixa o clipe tocar com som
  ++tocando; $("tempo").style.display = "none"; $("capa").classList.add("some");
  $("resposta").innerHTML = `<b>${esc(atual.musica)}</b><span>${esc(atual.artista)}</span>`;
  tocaDe(Math.max(0, alvoT - 2));
  if (vale === .5) {
    if (certoOpcao) pontos[vez] += .5;
    $("botoes").insertAdjacentHTML("beforeend", `<button class="grande" id="prox">${certoOpcao ? "+½ ponto! " : ""}Próxima rodada</button>`);
    $("prox").onclick = proxima;
  } else {
    const oque = vale === 1 ? "a música ou o cantor" : "música e cantor";
    $("botoes").innerHTML = `<div class="dupla"><button class="certo" id="ok">✅ Acertou ${oque} (+${vale})</button><button class="errado" id="nao">❌ Errou</button></div>`;
    $("ok").onclick = () => { pontos[vez] += vale; proxima(); }; $("nao").onclick = proxima;
  }
}
function proxima() {
  if (pontos[vez] >= meta) return fim();
  vez = (vez + 1) % times.length; escolha();
}
function para() { ++tocando; fase = ""; clearInterval(vigia); clearTimeout(desiste); if (P && P.pauseVideo) { P.pauseVideo(); P.mute(); } }
function fim() {
  localStorage.removeItem("clipePartida"); para(); const ordem = times.map((t, i) => [t, pontos[i] || 0]).sort((a, b) => b[1] - a[1]);
  $("campeao").textContent = ordem.length > 1 && ordem[0][1] === ordem[1][1] ? "Empate!" : "🏆 " + ordem[0][0];
  $("final").innerHTML = ordem.map(([t, p]) => `<li>${esc(t)}: ${num(p)} ponto${p <= 1 ? "" : "s"}</li>`).join("");
  mostra("fim");
}

// ---------- YouTube ----------
window.onYouTubeIframeAPIReady = () => { pronto = true; if (fase === "carregando") prepara(); };
desenhaTimes();
try { // partida pela metade (página recarregou ou fechou): volta direto para a vez de quem estava, com o placar
  const s = JSON.parse(localStorage.clipePartida || "null");
  if (s && s.times.length && s.pontos.length === s.times.length) { ({ times, pontos, vez, meta } = s); usados = s.usados || []; escolha(); }
} catch (_) { localStorage.removeItem("clipePartida"); }
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js"); // dá para instalar pelo Chrome (como os Jogos)
addEventListener("beforeunload", e => { if (localStorage.clipePartida) e.preventDefault(); }); // no computador, pergunta antes de sair
