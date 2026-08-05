// =============================================================
// CONFIG.JS — Configuração do Supabase
// =============================================================
// Copie este arquivo para config.js e preencha com seus dados.
// NUNCA commite o config.js no Git.
// =============================================================

const SUPABASE_URL = 'https://SEU_PROJETO.supabase.co';
const SUPABASE_ANON_KEY = '***';

const supabase = (function() {
  if (typeof window.supabase === 'undefined' || typeof window.supabase.createClient !== 'function') {
    console.error('Supabase SDK nao carregou! Verifique a conexao com unpkg.com');
    return {
      auth: {
        getSession: () => Promise.resolve({ data: { session: null } }),
        signInWithPassword: () => Promise.resolve({ data: {}, error: new Error('Supabase SDK nao carregou.') }),
        signUp: () => Promise.resolve({ data: {}, error: new Error('Supabase SDK nao carregou.') }),
        signOut: () => Promise.resolve(),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } })
      },
      from: () => ({
        select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: { code: 'PGRST116' } }) }) }),
        upsert: () => Promise.resolve({ error: null }),
        delete: () => ({ eq: () => Promise.resolve() })
      })
    };
  }
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
})();
