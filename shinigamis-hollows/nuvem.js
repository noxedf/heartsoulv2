// Firebase (projeto neverheroes): login, perfil e fichas. Nada é guardado no navegador
// além da sessão de login do próprio Firebase; as fichas vivem só no Firestore (coleção shFichas).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, memoryLocalCache, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig), auth = getAuth(app);
const db = initializeFirestore(app, { localCache: memoryLocalCache() });
const F = window.SHFicha, $ = id => document.getElementById(id), esc = F.esc;
const ERROS = { "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/wrong-password": "Senha incorreta.", "auth/user-not-found": "Conta não encontrada.", "auth/email-already-in-use": "Esse e-mail já tem conta. Use Entrar.", "auth/weak-password": "A senha precisa de 6 caracteres ou mais.", "auth/invalid-email": "E-mail inválido.", "auth/popup-closed-by-user": "Login cancelado.", "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco.", "auth/network-request-failed": "Sem conexão." };
const erro = e => { $("loginMsg").textContent = ERROS[e.code] || "Não deu certo (" + (e.code || e.message) + ")."; };
const estado = (t, c) => { const e = $("estado"); e.textContent = t; e.className = "fx-st " + (c || ""); };

let eu = null;              // { uid, name, email, role, avatarImage }
let authPronto = false, carregouFichas = false;
let fichas = new Map();     // id -> ficha normalizada (+ _dono)
let ultimoJson = {};        // id -> último json que NÓS gravamos
let dono = {}, usuarios = new Map(), unsub = [];
const mestreOk = () => eu && eu.role === "master";
const minhas = () => [...fichas.values()].filter(f => (dono[f.id] || {}).uid === eu.uid);

/* ---------- login ---------- */
let modoCriar = false;
$("fLogin").onsubmit = ev => { ev.preventDefault();
  if (modoCriar) return criar();
  signInWithEmailAndPassword(auth, $("email").value, $("senha").value).catch(erro); };
$("criar").onclick = () => { if (!modoCriar) { modoCriar = true; $("fNome").hidden = false; $("entrar").textContent = "Criar conta"; $("criar").textContent = "Já tenho conta"; $("nome").focus(); } else { modoCriar = false; $("fNome").hidden = true; $("entrar").textContent = "Entrar"; $("criar").textContent = "Criar conta"; } };
function criar() { createUserWithEmailAndPassword(auth, $("email").value, $("senha").value).then(c => { window._nomeNovo = $("nome").value.trim(); }).catch(erro); }
$("google").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(erro);
$("esqueci").onclick = () => $("email").value ? sendPasswordResetEmail(auth, $("email").value).then(() => $("loginMsg").textContent = "Enviamos o link para o seu e-mail.").catch(erro) : ($("loginMsg").textContent = "Digite o e-mail primeiro.");
$("sair").onclick = async () => {
  await F.salvarAgora();
  if (F.pendente()) { estado("Há mudanças sem salvar. Verifique a conexão.", "err"); return; }
  await signOut(auth);
};

/* ---------- sessão ---------- */
onAuthStateChanged(auth, async u => {
  window.enquadrar.limpar();
  authPronto = true; carregouFichas = false;
  unsub.forEach(f => f()); unsub = []; fichas = new Map(); dono = {}; usuarios = new Map();
  if (!u) { eu = null; document.body.removeAttribute("data-fx-mestre"); $("fxbar").hidden = true; estado(""); if (aberta) { F.fechar(); aberta = null; } rotear(); return; }
  try {
    const ref = doc(db, "users", u.uid);
    let p = (await getDoc(ref)).data();
    if (!p) {
      p = { name: (window._nomeNovo || u.displayName || u.email.split("@")[0]).slice(0, 60), email: u.email, role: "player", avatarImage: "" };
      await setDoc(ref, p);
    }
    eu = { uid: u.uid, name: p.name || u.email, email: u.email, role: p.role || "player", avatarImage: p.avatarImage || "" };
  } catch (e) { eu = null; mostrar("login"); erro(e); return; }
  if (mestreOk()) document.body.setAttribute("data-fx-mestre", "1"); else document.body.removeAttribute("data-fx-mestre");
  $("fxbar").hidden = false; $("fxUser").textContent = eu.name + (mestreOk() ? " · Mestre" : "");
  unsub.push(onSnapshot(mestreOk() ? collection(db, "shFichas") : query(collection(db, "shFichas"), where("ownerUid", "==", eu.uid)), snap => {
    snap.docChanges().forEach(ch => {
      const id = ch.doc.id;
      if (ch.type === "removed") { fichas.delete(id); delete dono[id]; return; }
      const x = ch.doc.data(); let f;
      try { f = F.normalize(JSON.parse(x.json)); } catch { return; }
      f.id = id; fichas.set(id, f); dono[id] = { uid: x.ownerUid, nome: x.ownerName };
      if (ch.doc.metadata.hasPendingWrites || x.json === ultimoJson[id]) return;
      if (rota().v === "ficha" && rota().id === id && !F.externo(f)) aviso(id);
    });
    carregouFichas = true; rotear();
  }, e => estado("Erro ao ler fichas (" + e.code + ")", "err")));
  if (mestreOk()) unsub.push(onSnapshot(collection(db, "users"), snap => {
    usuarios = new Map(snap.docs.map(d => [d.id, d.data()])); if (rota().v === "mestre") rotear();
  }, e => estado("Erro ao ler jogadores (" + e.code + ")", "err")));
});
addEventListener("hashchange", rotear);
addEventListener("resize", ajustarTopo);
addEventListener("online", () => estado("Conectado", "ok"));
addEventListener("offline", () => estado("Sem conexão: mudanças não salvas", "err"));
addEventListener("beforeunload", e => { if (F.pendente()) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- rotas ---------- */
/* As telas da ficha são páginas do Compêndio: #perfil, #mestre e #ficha/<id>. O Compêndio troca a página
   visível; aqui só decidimos o que mostrar dentro dela (entrar, perfil, painel ou editor). */
const FX = { perfil: 1, mestre: 1, ficha: 1 };
const rota = () => { const h = location.hash.slice(1).split("/"); return { v: h[0], id: h[1] }; };
function mostrar(v) { document.querySelectorAll(".fx-view").forEach(x => x.hidden = x.dataset.view !== v); }
function tema(v) { const p = $("p-" + v); if (p && v === "mestre") p.setAttribute("data-tema", "mestre"); }
function ajustarTopo() {   /* a barra de seções gruda abaixo da barra do topo, quando ela existe (celular) */
  const t = document.querySelector(".topbar"); let h = 0;
  if (t) { const c = getComputedStyle(t); if (c.display !== "none" && (c.position === "sticky" || c.position === "fixed")) h = t.offsetHeight; }
  document.querySelectorAll(".fxs").forEach(x => x.style.setProperty("--hh", (h + (document.querySelector(".hub-header")?.offsetHeight || 0) + 12) + "px"));
}
function barra(v) { const pg = $("p-" + v), b = $("fxbar"); if (pg && b && b.parentNode !== pg) pg.insertBefore(b, pg.firstChild); }
function rotear() {
  const r = rota();
  if (!FX[r.v]) { if (aberta) { F.fechar(); aberta = null; } return; }     /* está lendo o Compêndio */
  ajustarTopo(); barra(r.v);
  if (!eu) {
    if (aberta) { F.fechar(); aberta = null; }
    if (r.v !== "perfil") { location.hash = "#perfil"; return; }
    mostrar(authPronto ? "login" : "carregando"); return;
  }
  if (r.v === "ficha") {
    const f = fichas.get(r.id);
    if (!f) { if (aberta) { return; } if (!carregouFichas) { mostrar("carregando"); return; } location.hash = "#perfil"; return; }
    if (aberta === r.id) { mostrar("ficha"); return; }
    abrirFicha(f); return;
  }
  if (aberta) { F.fechar(); aberta = null; }
  if (r.v === "mestre") {
    if (!mestreOk()) { location.hash = "#perfil"; return; }
    tema("mestre"); mestre(); mostrar("mestre"); return;
  }
  perfil(); mostrar("perfil");
}

/* ---------- perfil ---------- */
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "agora" : m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " d"; };
const avatar = (img, nome) => img ? `<img src="${esc(img)}" alt="">` : `<b>${esc((nome || "?").trim().charAt(0).toUpperCase())}</b>`;
const pct = (a, m) => m > 0 ? Math.max(0, Math.min(100, a / m * 100)) : 0;
const medidor = (cls, rot, a, m, extra) => `<span class="g ${cls}"><span class="g-h"><b>${rot}</b><span>${F.fmt(a)} <i>/ ${F.fmt(m)}</i></span></span><span class="g-b"><i style="width:${pct(a, m)}%"></i></span></span>`;
const estadoHp = f => { const m = f.res.hp.m, a = f.res.hp.a; return m > 0 && a <= 0 ? "down" : m > 0 && a / m <= 0.3 ? "low" : ""; };
function cartao(f) {
  const rm = F.resMax(f, "rei"), st = estadoHp(f);
  return `<button type="button" class="fcard pc ${st}" data-r="${esc(f.raca)}" data-abrir="${esc(f.id)}">
  <span class="pc-pic">${avatar(f.retrato, f.nome)}<span class="pc-lv"><b>${f.nivel}</b><i>nível</i></span>${st ? `<span class="pc-st">${st === "down" ? "Caído" : "Ferido"}</span>` : ""}</span>
  <span class="pc-body"><span class="tag">${esc(f.raca)}</span><strong>${esc(f.nome)}</strong><small>editada há ${ago(f.atualizado)}</small>
  <span class="gs">${medidor("hp", "HP", f.res.hp.a, f.res.hp.m)}${medidor("rei", "Reiatsu", f.res.rei.a, rm)}</span></span></button>`;
}
function perfil() {
  const lista = minhas().sort((a, b) => b.atualizado - a.atualizado);
  const maior = lista.reduce((m, f) => Math.max(m, f.nivel), 0);
  const img0 = eu.avatarImage;
  const racas = [...new Set(lista.map(f => f.raca))];
  $("vPerfil").innerHTML = `
  <header class="pf-hero"><span class="av xl">${avatar(eu.avatarImage, eu.name)}</span>
    <div class="pf-id"><span class="seal">${eu.role === "master" ? "Mestre" : "Jogador"}</span><h1>${esc(eu.name)}</h1><p>${esc(eu.email)}</p></div>
    <dl class="pf-stats"><div><dd>${lista.length}</dd><dt>${lista.length === 1 ? "ficha" : "fichas"}</dt></div><div><dd>${maior || "—"}</dd><dt>maior nível</dt></div><div><dd>${racas.length}</dd><dt>${racas.length === 1 ? "raça" : "raças"}</dt></div></dl></header>
  <section class="pane"><div class="pane-h"><h3>Minhas fichas</h3>
    <div class="pane-tools"><button type="button" id="imp">Importar JSON</button><button type="button" id="expTodas">Exportar todas</button><input type="file" id="impF" accept="application/json,.json" hidden></div></div>
    <div class="grid pcs"><button type="button" class="fcard novo" id="nova"><span class="plus" aria-hidden="true">+</span>Nova ficha</button>${lista.map(cartao).join("")}</div>
    <p class="fx-hint">Tudo é salvo na nuvem, na sua conta. Nada fica guardado neste navegador.</p></section>
  <section class="pane"><div class="pane-h"><h3>Minha conta</h3></div><div class="conta">
    <div class="conta-img"><span class="av lg">${avatar(img0, eu.name)}</span><div class="fx-pbtn"><label class="fx-file">Escolher imagem<input type="file" id="pImg" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" id="pEdit" ${img0 ? "" : "hidden"}>Enquadrar</button><button type="button" id="pSemImg">Remover</button></div></div>
    <div class="conta-f"><label class="fld"><span>Nome de exibição</span><input id="pNome" maxlength="60" value="${esc(eu.name)}"></label>
    <div class="fx-bar"><button class="go" type="button" id="pSalvar">Salvar perfil</button><button type="button" id="pSenha">Enviar link para trocar a senha</button></div><p class="msg" id="pMsg" aria-live="polite"></p></div></div></section>`;
  $("nova").onclick = nova;
  $("vPerfil").querySelectorAll("[data-abrir]").forEach(b => b.onclick = () => location.hash = "#ficha/" + b.dataset.abrir);
  $("imp").onclick = () => $("impF").click(); $("impF").onchange = e => importar(e.target.files[0]);
  $("expTodas").onclick = () => lista.length ? F.baixar("fichas-shinigamis-hollows.json", { tipo: "shinigamis-hollows-backup", versao: 2, fichas: lista }) : F.msg("Não há fichas.");
  let img = eu.avatarImage;
  const campo = $("pImg");
  async function editarPerfil(file) {
    if (!file) return;
    try {
      const d = await window.enquadrar(file,"Perfil");
      if (!d || !campo.isConnected) return;
      img = d; $("pEdit").hidden = false;
      document.querySelector(".conta-img .av").innerHTML = avatar(d, eu.name);
      $("pMsg").textContent = "Imagem pronta. Clique em Salvar perfil.";
    } catch (err) { if (campo.isConnected) $("pMsg").textContent = err.message; }
  }
  campo.onchange = () => { editarPerfil(campo.files[0]); campo.value = ""; };
  $("pEdit").onclick = () => editarPerfil(img);
  $("pSemImg").onclick = () => { $("pEdit").hidden = true; img = ""; document.querySelector(".conta-img .av").innerHTML = avatar("", eu.name); $("pMsg").textContent = "Imagem removida. Clique em Salvar perfil."; };
  $("pSalvar").onclick = async () => {
    const name = $("pNome").value.trim().slice(0, 60); if (!name) { $("pMsg").textContent = "Digite um nome."; return; }
    try {
      await updateDoc(doc(db, "users", eu.uid), { name, avatarImage: img });
      eu.name = name; eu.avatarImage = img;
      await Promise.all(minhas().map(f => f.id).map(id => updateDoc(doc(db, "shFichas", id), { ownerName: name })));
      perfil(); $("pMsg").textContent = "Perfil salvo.";
    } catch (e) { $("pMsg").textContent = "Não salvou (" + (e.code || e.message) + ")."; }
  };
  $("pSenha").onclick = () => sendPasswordResetEmail(auth, eu.email).then(() => $("pMsg").textContent = "Link enviado para " + eu.email).catch(e => $("pMsg").textContent = ERROS[e.code] || e.code);
}
/* ---------- fichas na nuvem ---------- */
async function gravarNovo(f) {
  const json = JSON.stringify(f); ultimoJson[f.id] = json; fichas.set(f.id, f); dono[f.id] = { uid: eu.uid, nome: eu.name };
  await setDoc(doc(db, "shFichas", f.id), { ownerUid: eu.uid, ownerName: eu.name, json, updatedAt: Date.now() });
}
async function nova() { const f = F.blank(); await gravarNovo(f).catch(e => F.msg("Não salvou (" + e.code + ")")); location.hash = "#ficha/" + f.id; }
function importar(file) {
  if (!file) return; const rd = new FileReader();
  rd.onload = async () => {
    let o; try { o = JSON.parse(rd.result); } catch { return F.msg("Esse arquivo não é um JSON válido."); }
    const l = o && o.tipo === "shinigamis-hollows-ficha" ? [o.ficha] : o && Array.isArray(o.fichas) ? o.fichas : o && o.attrs ? [o] : [];
    if (!l.length) return F.msg("Não encontrei fichas neste arquivo.");
    for (const s of l.slice(0, 50)) { const f = F.normalize(s); f.id = F.uid(); await gravarNovo(f); }
    F.msg(l.length + " ficha(s) importada(s)."); perfil();
  };
  rd.readAsText(file);
}

/* ---------- editor ---------- */
let aberta = null;
function abrirFicha(f) {
  aberta = f.id; mostrar("ficha");
  const t = $("pageTitle"); if (t) t.textContent = f.nome || "Ficha";
  $("avisoRemoto") && $("avisoRemoto").remove();
  F.abrir(f, {
    salvar: async x => {
      estado("Salvando…");
      const json = JSON.stringify(x); ultimoJson[x.id] = json; fichas.set(x.id, x);
      try { await updateDoc(doc(db, "shFichas", x.id), { json, updatedAt: Date.now() }); estado("Salvo na nuvem", "ok"); }
      catch (e) { estado("Não salvou (" + (e.code || e.message) + ")", "err"); throw e; }
    },
    status: s => { if (s === "pendente") estado("Alterações pendentes…"); const t = $("pageTitle"), c = fichas.get(aberta); if (t && c) t.textContent = c.nome || "Ficha"; },
    excluir: async x => { try { await deleteDoc(doc(db, "shFichas", x.id)); fichas.delete(x.id); aberta = null; F.fechar(); location.hash = "#perfil"; F.msg("Ficha excluída."); } catch (e) { F.msg("Não excluiu (" + e.code + ")"); } },
    duplicar: async c => { await gravarNovo(c); location.hash = "#ficha/" + c.id; F.msg("Ficha duplicada."); }
  });
}
function aviso(id) {
  if ($("avisoRemoto")) return;
  const p = document.createElement("p"); p.id = "avisoRemoto"; p.className = "fx-flags";
  p.innerHTML = 'Esta ficha foi alterada em outro lugar. <button type="button">Carregar versão nova</button>';
  p.querySelector("button").onclick = () => { F.aplicar(fichas.get(id)); p.remove(); };
  $("fxEditor").before(p);
}

/* ---------- painel do Mestre ---------- */
const flt = { q: "", raca: "", modo: "cards", ord: "rec" }, qv = {};
const RACAS = ["Shinigami", "Hollow", "Quincy", "Fullbringer"];
const nomeDe = uid => { const u = usuarios.get(uid); return (u && u.name) || (Object.values(dono).find(d => d.uid === uid) || {}).nome || "Jogador"; };
function mestre() {
  const v = $("vMestre");
  if (!$("mLista")) {
    const seg = (id, rot, op, atual) => `<div class="seg" role="group" aria-label="${rot}" id="${id}">${op.map(o => `<button type="button" data-v="${o[0]}" class="${o[0] === atual ? "on" : ""}">${o[1]}</button>`).join("")}</div>`;
    v.innerHTML = `<header class="ms-hero"><div class="ms-hero-t"><span class="seal">Mestre</span><h1>Painel do Mestre</h1><p>A mesa inteira ao vivo. Abra um cartão para editar a ficha ou aplique dano, cura, Reiatsu e XP direto daqui.</p></div><div id="mStats" class="ms-stats"></div></header>
    <div class="ms-tool" id="mTool">
      <label class="ms-search"><span class="sr">Buscar</span><input id="mQ" type="search" placeholder="Buscar personagem ou jogador" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Raça" id="mR"><button type="button" data-v="" class="on">Todas<em></em></button>${RACAS.map(r => `<button type="button" data-v="${r}" data-r="${r}">${r}<em></em></button>`).join("")}</div>
      ${seg("mO", "Ordem", [["rec", "Recentes"], ["niv", "Nível"], ["nom", "Nome"]], flt.ord)}
      ${seg("mM", "Exibir", [["cards", "Cartões"], ["tab", "Tabela"]], flt.modo)}
    </div>
    <div id="mLista"></div>`;
    $("mQ").oninput = e => { flt.q = e.target.value; mestreLista(); };
    const ligar = (id, chave) => $(id).addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; flt[chave] = b.dataset.v; mestreLista(); });
    ligar("mR", "raca"); ligar("mO", "ord"); ligar("mM", "modo");
    $("mLista").addEventListener("click", cliqueMestre);
    $("mLista").addEventListener("input", e => { if (e.target.classList.contains("qn")) qv[e.target.closest("[data-id]").dataset.id] = e.target.value; });
  }
  mestreLista();
}
function mestreLista() {
  const todas = [...fichas.values()], q = flt.q.trim().toLowerCase();
  const eff = F.attrEfetivo;
  let l = todas.filter(f => (!flt.raca || f.raca === flt.raca) && (!q || (f.nome + " " + nomeDe((dono[f.id] || {}).uid)).toLowerCase().includes(q)));
  l.sort(flt.ord === "niv" ? (a, b) => b.nivel - a.nivel : flt.ord === "nom" ? (a, b) => a.nome.localeCompare(b.nome) : (a, b) => b.atualizado - a.atualizado);
  const por = RACAS.map(r => [r, todas.filter(f => f.raca === r).length]);
  const media = todas.length ? Math.round(todas.reduce((s, f) => s + f.nivel, 0) / todas.length) : 0;
  const donos = new Set(todas.map(f => (dono[f.id] || {}).uid));
  const feridos = todas.filter(f => estadoHp(f) === "low").length, caidos = todas.filter(f => estadoHp(f) === "down").length;
  $("mStats").innerHTML = `<div class="ms-n"><b>${todas.length}</b><span>fichas</span></div><div class="ms-n"><b>${donos.size}</b><span>jogadores</span></div><div class="ms-n"><b>${media || "—"}</b><span>nível médio</span></div><div class="ms-n warn"><b>${feridos}</b><span>feridos</span></div><div class="ms-n bad"><b>${caidos}</b><span>caídos</span></div>` +
    `<div class="ms-dist" role="img" aria-label="Fichas por raça: ${por.map(p => p[1] + " " + p[0]).join(", ")}">${por.filter(p => p[1]).map(p => `<i data-r="${p[0]}" style="flex:${p[1]}" title="${p[0]}s: ${p[1]}"></i>`).join("")}</div>`;
  // estado dos controles
  const marcar = (id, val) => document.querySelectorAll("#" + id + " button[data-v]").forEach(b => b.classList.toggle("on", b.dataset.v === val));
  marcar("mR", flt.raca); marcar("mO", flt.ord); marcar("mM", flt.modo);
  document.querySelectorAll("#mR button[data-v]").forEach(b => { const n = b.dataset.v ? por.find(p => p[0] === b.dataset.v)[1] : todas.length; b.querySelector("em").textContent = n; });
  const box = $("mLista");
  if (!l.length) { box.innerHTML = `<div class="pane"><p class="fx-empty">Nenhuma ficha encontrada.</p></div>`; return; }
  if (flt.modo === "tab") {
    const barra = (cls, a, m) => `<span class="tb-g ${cls}"><i style="width:${pct(a, m)}%"></i></span>`;
    box.innerHTML = `<div class="pane tbpane"><div class="tbl-w"><table class="tbl"><thead><tr><th>Personagem</th><th>Jogador</th><th class="n">Nv</th><th>HP</th><th>Reiatsu</th>${F.ATTRS.map(a => `<th class="n" title="${a[1]}">${a[1].slice(0, 3)}</th>`).join("")}</tr></thead><tbody>` +
      l.map(f => { const rm = F.resMax(f, "rei"); return `<tr data-abrir="${esc(f.id)}" data-r="${esc(f.raca)}" class="${estadoHp(f)}"><td class="who"><i class="dot" title="${esc(f.raca)}"></i><b>${esc(f.nome)}</b></td><td>${esc(nomeDe((dono[f.id] || {}).uid))}</td><td class="n">${f.nivel}</td><td><span class="tb-v">${F.fmt(f.res.hp.a)}<i>/${F.fmt(f.res.hp.m)}</i></span>${barra("hp", f.res.hp.a, f.res.hp.m)}</td><td><span class="tb-v">${F.fmt(f.res.rei.a)}<i>/${F.fmt(rm)}</i></span>${barra("rei", f.res.rei.a, rm)}</td>${F.ATTRS.map(a => `<td class="n">${eff(f, a[0])}</td>`).join("")}</tr>`; }).join("") + `</tbody></table></div></div>`;
    return;
  }
  const grupos = new Map(); l.forEach(f => { const u = (dono[f.id] || {}).uid; if (!grupos.has(u)) grupos.set(u, []); grupos.get(u).push(f); });
  const ordem = [...grupos.keys()].sort((a, b) => a === eu.uid ? -1 : b === eu.uid ? 1 : nomeDe(a).localeCompare(nomeDe(b)));
  box.innerHTML = ordem.map(u => { const us = usuarios.get(u) || {};
    return `<section class="pane grp"><div class="pane-h"><h3><span class="av sm">${avatar(us.avatarImage, nomeDe(u))}</span>${u === eu.uid ? "Suas fichas · NPCs e vilões" : esc(nomeDe(u))}</h3><span class="badge">${grupos.get(u).length} ${grupos.get(u).length === 1 ? "ficha" : "fichas"}</span>${us.role === "master" && u !== eu.uid ? '<span class="badge">Mestre</span>' : ""}</div>
    <div class="grid mcs">${grupos.get(u).map(cartaoMestre).join("")}</div></section>`; }).join("");
  if (!flt.q && !flt.raca) {
    const sem = [...usuarios.entries()].filter(([id, u]) => !donos.has(id)).map(([, u]) => esc(u.name || u.email || "?"));
    if (sem.length) box.insertAdjacentHTML("beforeend", `<p class="fx-hint">Sem ficha ainda: ${sem.join(", ")}.</p>`);
  }
}
function cartaoMestre(f) {
  const rm = F.resMax(f, "rei"), st = estadoHp(f);
  return `<article class="fcard mc ${st}" data-r="${esc(f.raca)}" data-id="${esc(f.id)}">
  <button type="button" class="top" data-abrir="${esc(f.id)}"><span class="av">${avatar(f.retrato, f.nome)}</span><span class="who"><span class="tag">${esc(f.raca)}${st ? ` <em class="est">${st === "down" ? "Caído" : "Ferido"}</em>` : ""}</span><strong>${esc(f.nome)}</strong><small>editada há ${ago(f.atualizado)}</small></span><span class="lvl"><b>${f.nivel}</b><i>nível</i></span></button>
  <span class="gs">${medidor("hp", "HP", f.res.hp.a, f.res.hp.m)}${medidor("rei", "Reiatsu", f.res.rei.a, rm)}</span>
  <div class="qa"><input class="qn" type="number" min="0" aria-label="Valor" value="${esc(qv[f.id] || 10)}"><span class="qg"><button type="button" class="dmg" data-q="hp-">Dano</button><button type="button" class="heal" data-q="hp+">Cura</button></span><span class="qg"><button type="button" class="rei" data-q="rei-">− Rei</button><button type="button" class="rei" data-q="rei+">+ Rei</button></span><button type="button" class="xp" data-q="xp+">+ XP</button></div></article>`;
}
async function cliqueMestre(e) {
  const t = e.target.closest("[data-abrir],[data-q]"); if (!t) return;
  if (t.dataset.abrir) { location.hash = "#ficha/" + t.dataset.abrir; return; }
  const card = t.closest("[data-id]"), id = card.dataset.id, n = Math.max(0, parseInt(card.querySelector(".qn").value, 10) || 0), [k, sinal] = [t.dataset.q.slice(0, -1), t.dataset.q.slice(-1)];
  const d = sinal === "+" ? n : -n;
  try {
    const ref = doc(db, "shFichas", id);
    await runTransaction(db, async tx => {
      const x = (await tx.get(ref)).data(), f = F.normalize(JSON.parse(x.json)); f.id = id;
      if (k === "hp") f.res.hp.a = Math.max(0, Math.min(Math.max(f.res.hp.m, f.res.hp.a), f.res.hp.a + d));
      else if (k === "rei") f.res.rei.a = Math.max(0, Math.min(Math.max(F.resMax(f, "rei"), f.res.rei.a), f.res.rei.a + d));
      else f.xp = Math.max(0, f.xp + d);
      f.atualizado = Date.now(); const json = JSON.stringify(f); ultimoJson[id] = json;
      tx.update(ref, { json, updatedAt: Date.now() });
    });
    estado("Aplicado", "ok");
  } catch (er) { estado("Não aplicou (" + (er.code || er.message) + ")", "err"); }
}
