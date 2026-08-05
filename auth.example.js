// =============================================================
// AUTH.JS — Serviço de Autenticação
// =============================================================
// Gerencia login, cadastro e sessão via Supabase Auth.
// A matrícula é convertida em email interno: "12345@empresa.local"
//
// ⚠️ Substitua AUTHORIZED_MATRICULAS pelas matrículas reais
//    no seu ambiente local. NUNCA commite dados reais no Git.
// =============================================================

const AUTHORIZED_MATRICULAS = ['00000001', '00000002', '00000003'];

const LoginRateLimit = {
  MAX_ATTEMPTS: 4,
  LOCKOUT_MS: 2 * 60 * 60 * 1000,
  KEY: 'login_attempts',

  getAttempts() {
    try {
      const raw = sessionStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : { count: 0, lastAttempt: 0 };
    } catch (e) { return { count: 0, lastAttempt: 0 }; }
  },

  recordAttempt() {
    const data = this.getAttempts();
    data.count++;
    data.lastAttempt = Date.now();
    try { sessionStorage.setItem(this.KEY, JSON.stringify(data)); } catch (e) {}
  },

  isLocked() {
    const data = this.getAttempts();
    if (data.count < this.MAX_ATTEMPTS) return false;
    const elapsed = Date.now() - data.lastAttempt;
    if (elapsed >= this.LOCKOUT_MS) { this.reset(); return false; }
    return true;
  },

  remainingTime() {
    const data = this.getAttempts();
    const elapsed = Date.now() - data.lastAttempt;
    return Math.ceil((this.LOCKOUT_MS - elapsed) / 1000);
  },

  reset() {
    try { sessionStorage.removeItem(this.KEY); } catch (e) {}
  }
};

const AuthService = {
  currentUser: null,

  _matToEmail(mat) {
    return `${mat}@empresa.local`;
  },

  async init() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && session.user) {
        const meta = session.user.user_metadata || {};
        this.currentUser = {
          matricula: meta.matricula || session.user.email.replace('@empresa.local', ''),
          nome: meta.nome || ('M-' + (meta.matricula || '?')),
          supabaseUserId: session.user.id
        };
        return true;
      }
    } catch (e) {
      console.warn('Auth init error:', e.message);
    }
    return false;
  },

  async login(matricula, password) {
    if (LoginRateLimit.isLocked()) {
      const hrs = Math.ceil(LoginRateLimit.remainingTime() / 3600);
      return { success: false, error: `Acesso bloqueado. Tente novamente em ${hrs} hora(s).` };
    }

    try {
      const email = this._matToEmail(matricula);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        LoginRateLimit.recordAttempt();
        const attempts = LoginRateLimit.getAttempts().count;
        if (error.message.includes('Invalid login credentials')) {
          if (attempts >= 3) {
            return { success: false, error: 'Senha incorreta. Cuidado: próxima tentativa incorreta bloqueia o acesso por 2 horas.' };
          }
          return { success: false, error: 'Matrícula ou senha incorreta.' };
        }
        return { success: false, error: 'Erro ao conectar: ' + error.message };
      }

      LoginRateLimit.reset();
      const meta = data.user.user_metadata || {};
      this.currentUser = {
        matricula: meta.matricula || matricula,
        nome: meta.nome || ('M-' + matricula),
        supabaseUserId: data.user.id
      };
      return { success: true };
    } catch (e) {
      return { success: false, error: 'Erro de conexão: ' + e.message };
    }
  },

  async createAccount(matricula, password) {
    if (LoginRateLimit.isLocked()) {
      const hrs = Math.ceil(LoginRateLimit.remainingTime() / 3600);
      return { success: false, error: `Acesso bloqueado. Tente novamente em ${hrs} hora(s).` };
    }

    if (!AUTHORIZED_MATRICULAS.includes(matricula)) {
      LoginRateLimit.recordAttempt();
      return { success: false, error: 'Matrícula não autorizada para criar conta.' };
    }

    try {
      const email = this._matToEmail(matricula);
      const nome = 'M-' + matricula;

      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { matricula, nome } }
      });

      if (error) {
        if (error.message.includes('already registered') || error.message.includes('User already registered')) {
          return { success: false, error: 'Esta matrícula já possui conta. Faça login.' };
        }
        return { success: false, error: 'Erro ao criar conta: ' + error.message };
      }

      if (data.session === null && data.user !== null) {
        const loginResult = await supabase.auth.signInWithPassword({ email, password });
        if (loginResult.error) {
          return { success: false, error: 'Conta criada, mas login falhou. Verifique se a confirmação de email está desabilitada no Supabase.' };
        }
        data.session = loginResult.data.session;
        data.user = loginResult.data.user;
      }

      LoginRateLimit.reset();
      this.currentUser = {
        matricula,
        nome,
        supabaseUserId: data.user ? data.user.id : null
      };
      return { success: true };
    } catch (e) {
      return { success: false, error: 'Erro de conexão: ' + e.message };
    }
  },

  async logout() {
    this.currentUser = null;
    await supabase.auth.signOut();
  }
};
