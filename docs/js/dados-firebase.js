// Banco de verdade (Firebase). Quem protege os dados são as regras do Firestore, não este arquivo.
//
//   config/mercado                 datas próprias do mercado (qualquer um lê)
//   config/acesso                  só administrador consegue ler: é assim que o app descobre quem é chefe
//   nomes/{joao-silva}             diz se o nome já tem dono e a versão da senha
//   funcionarios/{id}              nome, uid de quem entra com ele e quando entrou
//   escalas/{AAAA-MM}/pessoas/{id} os dias daquele mês
import { firebaseConfig } from "./firebase-config.js";
import { arrumarNome, chaveDoNome, mesDe, diaDe } from "./datas.js";
import { Aviso, SENHA_MINIMA } from "./comum.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const EMULADOR = new URLSearchParams(location.search).has("emulador") && ["localhost", "127.0.0.1"].includes(location.hostname);

// O funcionário não tem e-mail: o app monta um endereço que não existe (".invalid" é reservado para isso).
// A versão sobe quando o chefe troca a senha ou remove a pessoa, e a entrada antiga deixa de valer.
const emailDe = (chave, versao) => `${chave}.${versao}@escala.invalid`;
// O Firebase exige 6 letras; com o nome junto, uma senha curta como 1234 passa a valer.
const senhaDe = (chave, senha) => `${chave}#${senha}`;

const ERROS = {
  "auth/network-request-failed": "Sem internet. Confira a conexão e tente de novo.",
  "auth/too-many-requests": "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
  "auth/popup-blocked": "O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.",
  "auth/unauthorized-domain": "Este endereço ainda não foi liberado no Firebase.",
  "auth/operation-not-allowed": "Este tipo de entrada ainda não foi ligado no Firebase.",
  "permission-denied": "Você não tem permissão para fazer isso.",
  "unavailable": "Sem internet. Confira a conexão e tente de novo.",
};
const traduzir = (e) => {
  if (e instanceof Aviso) return e;
  console.error(e);
  return new Aviso(ERROS[e?.code] ?? "Não deu certo. Tente de novo daqui a pouco.");
};
const proteger = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { throw traduzir(e); } };

export async function abrir() {
  const [appM, A, F] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")]);
  const config = EMULADOR ? { apiKey: "demo", projectId: "demo-uniao", authDomain: "demo-uniao.firebaseapp.com" } : firebaseConfig;
  const app = appM.initializeApp(config);
  const auth = A.getAuth(app);
  auth.languageCode = "pt-BR";
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (EMULADOR) {
    A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  const refNome = (chave) => F.doc(db, "nomes", chave);
  const refFunc = (id) => F.doc(db, "funcionarios", id);
  const refMes = (mes, id) => F.doc(db, "escalas", mes, "pessoas", id);
  const refMercado = F.doc(db, "config", "mercado");

  let avisarSessao = () => {};
  let pararPerfil = null;
  let cadastrando = false;

  /** Descobre se quem entrou é administrador ou funcionário e avisa a tela. */
  async function reconhecer(user) {
    pararPerfil?.(); pararPerfil = null;
    if (!user) return avisarSessao(null);
    if (user.providerData.some((p) => p.providerId === "google.com")) {
      try {
        await F.getDoc(F.doc(db, "config", "acesso"));
        avisarSessao({ papel: "chefe", nome: user.displayName || user.email });
      } catch (e) {
        if (e.code !== "permission-denied") {
          // Sem internet: quem já entrou como chefe neste aparelho continua vendo a última escala.
          return avisarSessao({ papel: "chefe", nome: user.displayName || user.email });
        }
        const email = user.email;
        await A.signOut(auth);
        avisarSessao(null, `A conta ${email} não é de administrador. Se você é funcionário, entre com seu nome e senha.`);
      }
      return;
    }
    const minha = F.query(F.collection(db, "funcionarios"), F.where("uid", "==", user.uid));
    pararPerfil = F.onSnapshot(minha, { includeMetadataChanges: true }, (s) => {
      if (!s.empty) return avisarSessao({ papel: "funcionario", ...lerFunc(s.docs[0]) });
      if (s.metadata.fromCache) return; // ainda esperando a resposta do servidor
      pararPerfil?.(); pararPerfil = null;
      A.signOut(auth).then(() => avisarSessao(null, "Sua entrada mudou. Entre de novo com seu nome e a senha nova, ou fale com o chefe."));
    }, () => avisarSessao(null, "Não deu para abrir sua escala. Tente entrar de novo."));
  }

  const lerFunc = (d) => { const f = d.data(); return { id: d.id, nome: f.nome, chave: f.chave, uid: f.uid, versao: f.versao, meses: f.meses ?? [], horario: f.horario ?? null, entrouEm: f.entrouEm?.toDate?.() ?? null }; };
  const ouvir = (ref, usar) => F.onSnapshot(ref, usar, (e) => { if (e.code !== "permission-denied") console.error(e); });

  /** Cria a conta de um nome. Se ela sobrou de uma tentativa que caiu no meio, tenta entrar nela. */
  async function criarConta(chave, versao, senha) {
    try {
      await A.createUserWithEmailAndPassword(auth, emailDe(chave, versao), senhaDe(chave, senha));
    } catch (e) {
      if (e.code !== "auth/email-already-in-use") throw e;
      try { await A.signInWithEmailAndPassword(auth, emailDe(chave, versao), senhaDe(chave, senha)); }
      catch { throw new Aviso("Este nome já foi começado com outra senha. Peça ao chefe uma senha nova."); }
    }
  }

  return {
    demo: false,

    observarSessao(cb) {
      avisarSessao = cb;
      A.onAuthStateChanged(auth, (u) => { if (!cadastrando) reconhecer(u); });
    },

    entrarComGoogle: proteger(async () => {
      const g = new A.GoogleAuthProvider();
      g.setCustomParameters({ prompt: "select_account" });
      try { await A.signInWithPopup(auth, g); }
      catch (e) { if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e.code)) throw e; }
    }),

    async sair() {
      pararPerfil?.(); pararPerfil = null;
      await A.signOut(auth);
      // Num aparelho dividido, a escala guardada não pode ficar para a próxima pessoa.
      try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch {}
      location.reload();
    },

    /** "livre": ninguém usa ainda. "esperando": está na equipe, mas sem senha. "usado": já tem senha. */
    situacaoDoNome: proteger(async (nome) => {
      const s = await F.getDoc(refNome(chaveDoNome(nome)));
      return !s.exists() ? "livre" : s.data().usado ? "usado" : s.data().funcionarioId ? "esperando" : "livre";
    }),

    entrarComNome: proteger(async (nome, senha) => {
      const chave = chaveDoNome(nome);
      const s = await F.getDoc(refNome(chave));
      if (!s.exists()) throw new Aviso("Não achei esse nome. Confira se escreveu igual ao da primeira vez.");
      try { await A.signInWithEmailAndPassword(auth, emailDe(chave, s.data().versao), senhaDe(chave, senha)); }
      catch (e) {
        if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(e.code)) throw new Aviso("Senha errada. Se esqueceu, peça ao chefe uma senha nova.");
        throw e;
      }
    }),

    primeiraVez: proteger(async (nomeDigitado, senha) => {
      const nome = arrumarNome(nomeDigitado), chave = chaveDoNome(nome);
      if (senha.length < SENHA_MINIMA) throw new Aviso(`A senha precisa ter pelo menos ${SENHA_MINIMA} letras ou números.`);
      cadastrando = true;
      try {
        const antes = await F.getDoc(refNome(chave));
        const n = antes.exists() ? antes.data() : { versao: 1, usado: false, funcionarioId: null };
        if (n.usado) throw new Aviso("Esse nome já tem dono. Se é você, entre com a sua senha.");
        await criarConta(chave, n.versao, senha);
        const uid = auth.currentUser.uid;
        const lote = F.writeBatch(db);
        const id = n.funcionarioId ?? F.doc(F.collection(db, "funcionarios")).id;
        if (n.funcionarioId) lote.update(refFunc(id), { uid, entrouEm: F.serverTimestamp() }); // o chefe já tinha posto o nome
        else lote.set(refFunc(id), { nome, chave, uid, versao: n.versao, meses: [], criadoEm: F.serverTimestamp(), entrouEm: F.serverTimestamp() });
        lote.set(refNome(chave), { funcionarioId: id, versao: n.versao, usado: true });
        await lote.commit();
      } finally {
        cadastrando = false;
        reconhecer(auth.currentUser);
      }
    }),

    observarMercado: (cb) => ouvir(refMercado, (s) => cb({ datas: s.data()?.datas ?? {} })),
    salvarData: proteger((chave, nome) => F.setDoc(refMercado, { datas: { [chave]: nome ?? F.deleteField() } }, { mergeFields: [new F.FieldPath("datas", chave)] })),

    observarEquipe: (cb) => ouvir(F.collection(db, "funcionarios"), (s) => cb(s.docs.map(lerFunc))),

    /** horario: o de sempre da pessoa { entrada, almoco, volta, saida }, ou null. */
    adicionar: proteger(async (nomeDigitado, horario = null) => {
      const nome = arrumarNome(nomeDigitado), chave = chaveDoNome(nome);
      await F.runTransaction(db, async (t) => {
        const s = await t.get(refNome(chave));
        if (s.data()?.funcionarioId) throw new Aviso(`${nome} já está na equipe.`);
        const versao = s.data()?.versao ?? 1;
        const novo = F.doc(F.collection(db, "funcionarios"));
        t.set(novo, { nome, chave, uid: null, versao, meses: [], horario, criadoEm: F.serverTimestamp(), entrouEm: null });
        t.set(refNome(chave), { funcionarioId: novo.id, versao, usado: false });
      });
    }),

    /** Muda o nome e o horário de sempre. Quem já tem senha continua entrando com o nome antigo. */
    editar: proteger(async (f, { nome: digitado, horario }) => {
      const nome = arrumarNome(digitado), chave = chaveDoNome(nome);
      await F.runTransaction(db, async (t) => {
        const atual = (await t.get(refFunc(f.id))).data(), novo = { nome, horario: horario ?? null };
        if (!atual.uid && chave !== atual.chave) {
          const dono = (await t.get(refNome(chave))).data();
          if (dono?.funcionarioId) throw new Aviso(`Já existe ${nome} na equipe.`);
          Object.assign(novo, { chave, versao: dono?.versao ?? 1 });
          t.set(refNome(atual.chave), { funcionarioId: null, versao: atual.versao, usado: false });
          t.set(refNome(chave), { funcionarioId: f.id, versao: novo.versao, usado: false });
        }
        t.update(refFunc(f.id), novo);
      });
    }),

    remover: proteger(async (f) => {
      const lote = F.writeBatch(db);
      for (const mes of f.meses) lote.delete(refMes(mes, f.id));
      lote.delete(refFunc(f.id));
      lote.set(refNome(f.chave), { funcionarioId: null, versao: f.versao + 1, usado: false });
      await lote.commit();
    }),

    /** O chefe dá uma senha nova. Cria outra conta por trás, sem tirar o chefe da dele. */
    trocarSenha: proteger(async (f, senha) => {
      const aux = appM.initializeApp(config, "troca-" + Date.now());
      try {
        const authAux = A.initializeAuth(aux, { persistence: A.inMemoryPersistence });
        if (EMULADOR) A.connectAuthEmulator(authAux, "http://127.0.0.1:9099", { disableWarnings: true });
        let versao = f.versao, uid = null;
        while (!uid) {
          versao += 1;
          try { uid = (await A.createUserWithEmailAndPassword(authAux, emailDe(f.chave, versao), senhaDe(f.chave, senha))).user.uid; }
          catch (e) { if (e.code !== "auth/email-already-in-use" || versao > f.versao + 20) throw e; }
        }
        const lote = F.writeBatch(db);
        lote.update(refFunc(f.id), { uid, versao });
        lote.set(refNome(f.chave), { funcionarioId: f.id, versao, usado: true });
        await lote.commit();
      } finally { await appM.deleteApp(aux); }
    }),

    /** Chefe: o mês de todo mundo. cb({ idDaPessoa: { "01": dia, … } }) */
    observarMes: (mes, cb) => ouvir(F.collection(db, "escalas", mes, "pessoas"), (s) => cb(Object.fromEntries(s.docs.map((d) => [d.id, d.data().dias ?? {}])))),
    /** Funcionário: só o próprio mês. cb({ "01": dia, … }) */
    observarMeuMes: (mes, id, cb) => ouvir(refMes(mes, id), (s) => cb(s.data()?.dias ?? {})),
    lerMes: proteger(async (mes, id) => (await F.getDoc(refMes(mes, id))).data()?.dias ?? {}),

    /** mudancas: [{ id, dias: { "AAAA-MM-DD": dia ou null para apagar } }] */
    salvarDias: proteger(async (mudancas) => {
      const lote = F.writeBatch(db);
      for (const { id, dias } of mudancas) {
        const porMes = {};
        for (const [iso, dia] of Object.entries(dias)) (porMes[mesDe(iso)] ??= {})[diaDe(iso)] = dia ?? F.deleteField();
        for (const [mes, doMes] of Object.entries(porMes)) {
          lote.set(refMes(mes, id), { dias: doMes }, { mergeFields: Object.keys(doMes).map((d) => new F.FieldPath("dias", d)) });
        }
        lote.update(refFunc(id), { meses: F.arrayUnion(...Object.keys(porMes)) });
      }
      await lote.commit();
    }),
  };
}
