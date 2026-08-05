// =============================================================
// STORAGE.JS — Persistência de Dados (Supabase direto)
// =============================================================
// Lê e escreve DIRETO no Supabase. Sem localStorage.
// Sem debounce. Sem conflito de timestamp.
//
// FLUXO:
// Usuário faz alteração
//   → save() envia pro Supabase IMEDIATO
//   → Supabase salva e notifica todos via Realtime
//   → Outros browsers recebem e atualizam a tela
//
// FALLBACK:
// Se Realtime não funcionar, polling a cada 3 segundos
// checa o updated_at do servidor.
// =============================================================


// =============================================================
// CLASSE BASE — Interface genérica de storage
// =============================================================
class StorageAdapter {
  constructor(key) { this.key = key; }
  load() { throw new Error('Not implemented'); }
  save(data) { throw new Error('Not implemented'); }
  clear() { throw new Error('Not implemented'); }
}


// =============================================================
// SUPABASE ADAPTER — Lê e escreve direto no banco
// =============================================================
class SupabaseAdapter extends StorageAdapter {
  constructor() {
    super('shared_app_data');
    this._data = null;              // Dados em memória
    this._ready = false;
    this._userId = null;
    this._channel = null;
    this._onRemoteChange = null;
    this._lastKnownUpdate = null;
    this._saving = false;           // Flag pra ignorar Realtime do próprio save
    this._initPromise = this._init();
  }

  // -------------------------------------------------------
  // INIT
  // -------------------------------------------------------
  async _init() {
    try {
      let sessionResult;
      try {
        sessionResult = await Promise.race([
          supabase.auth.getSession(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('auth timeout')), 5000))
        ]);
      } catch(e) {
        console.warn('Auth getSession timeout:', e.message);
        this._updateConnBadge(false);
        return;
      }

      const { data: { session } } = sessionResult;
      if (session && session.user) {
        this._userId = session.user.id;
        this._ready = true;
        this._updateConnBadge(true);

        supabase.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') {
            this._ready = false;
            this._userId = null;
            this._unsubscribeRealtime();
            clearInterval(this._pollingInterval);
            this._updateConnBadge(false);
          } else if (session && session.user) {
            this._userId = session.user.id;
            this._ready = true;
            this._subscribeRealtime();
            this._startPolling();
            this._updateConnBadge(true);
          }
        });

        // Carrega dados do servidor
        try {
          await Promise.race([
            this._syncFromServer(),
            new Promise((_, rej) => setTimeout(() => rej(new Error('sync timeout')), 6000))
          ]);
        } catch(e) {
          console.warn('Sync timeout:', e.message);
        }

        // Realtime + Polling
        this._subscribeRealtime();
        this._startPolling();

        // Sync quando volta pro tab
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && this._ready) {
            console.log('👁️ Tab visível — sincronizando...');
            this._syncFromServer();
          }
        });
      } else {
        this._updateConnBadge(false);
      }
    } catch (e) {
      console.warn('Supabase init failed:', e.message);
      this._updateConnBadge(false);
    }
  }


  // =============================================================
  // LOAD — Retorna dados em memória
  // =============================================================
  load() {
    return this._data;
  }


  // =============================================================
  // SAVE — Envia direto pro Supabase
  // =============================================================
  async save(data) {
    if (!data || typeof data !== 'object') return;
    if (!Array.isArray(data.colaboradores) || !Array.isArray(data.catalogo) || typeof data.registros !== 'object') {
      console.warn('Storage: dados inválidos, ignorando save');
      return;
    }

    // Atualiza memória
    this._data = data;

    // Envia pro Supabase
    await this._saveToServer(data);
  }


  // =============================================================
  // SYNC FROM SERVER — Busca dados do Supabase
  // =============================================================
  async _syncFromServer() {
    if (!this._ready) return;

    try {
      const { data, error } = await supabase
        .from('app_data')
        .select('data, updated_at')
        .eq('id', 'shared')
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Primeiro acesso — inicializa com seed data
          console.log('📝 Primeiro acesso — inicializando dados compartilhados');
          const seedCopy = this._initSeedData();
          await this._saveToServer(seedCopy);
          this._data = seedCopy;
          if (this._onRemoteChange) {
            this._onRemoteChange(seedCopy);
          } else if (typeof render === 'function') {
            render();
          }
          return;
        }
        console.warn('Supabase load error:', error.message);
        return;
      }

      if (data && data.data) {
        this._data = data.data;
        if (data.updated_at) this._lastKnownUpdate = new Date(data.updated_at).getTime();
        this._updateConnBadge(true);

        // Notifica o app (state.js) pra atualizar a interface
        if (this._onRemoteChange) {
          this._onRemoteChange(this._data);
        } else if (typeof AppState !== 'undefined' && AppState.data) {
          AppState.data = this._data;
          if (typeof render === 'function') render();
        }
      }
    } catch (e) {
      console.warn('Sync from server failed:', e.message);
      this._updateConnBadge(false);
    }
  }


  // =============================================================
  // SAVE TO SERVER
  // =============================================================
  async _saveToServer(data) {
    if (!this._ready) return;

    this._saving = true;

    try {
      const { error } = await supabase
        .from('app_data')
        .upsert({
          id: 'shared',
          data: data,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'id'
        });

      if (error) {
        console.warn('Supabase save error:', error.message);
        this._updateConnBadge(false);
      } else {
        this._updateConnBadge(true);
        this._lastKnownUpdate = Date.now();
      }
    } catch (e) {
      console.warn('Supabase save failed:', e.message);
      this._updateConnBadge(false);
    }

    // Aguarda um pouco pra garantir que o Realtime não pegue nosso próprio save
    setTimeout(() => { this._saving = false; }, 1000);
  }


  // =============================================================
  // REALTIME — Escuta mudanças em tempo real
  // =============================================================
  _subscribeRealtime() {
    if (this._channel) this._unsubscribeRealtime();

    this._channel = supabase
      .channel('app-data-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_data',
          filter: 'id=eq.shared'
        },
        (payload) => {
          console.log('📡 Realtime update received:', payload.eventType);

          // Ignora se foi nosso próprio save
          if (this._saving) {
            console.log('🔄 Ignorando — próprio save');
            return;
          }

          // Busca dados atualizados do servidor
          this._syncFromServer();
        }
      )
      .subscribe((status) => {
        console.log('📡 Realtime subscription status:', status);
        if (status === 'SUBSCRIBED') {
          this._updateConnBadge(true);
        } else if (status === 'CHANNEL_ERROR' || status === 'CLOSED') {
          this._updateConnBadge(false);
        }
      });
  }

  _unsubscribeRealtime() {
    if (this._channel) {
      supabase.removeChannel(this._channel);
      this._channel = null;
    }
  }


  // =============================================================
  // POLLING — Fallback se Realtime não funcionar
  // =============================================================
  _startPolling() {
    clearInterval(this._pollingInterval);
    this._pollingInterval = setInterval(async () => {
      if (!this._ready) return;
      try {
        const { data, error } = await supabase
          .from('app_data')
          .select('updated_at')
          .eq('id', 'shared')
          .single();
        if (error || !data) return;
        const serverTs = new Date(data.updated_at).getTime();
        if (this._lastKnownUpdate && serverTs <= this._lastKnownUpdate) return;
        console.log('🔄 Polling: dados mudaram no servidor');
        this._lastKnownUpdate = serverTs;
        await this._syncFromServer();
      } catch(e) {}
    }, 3000);
  }


  // =============================================================
  // INIT SEED DATA
  // =============================================================
  _initSeedData() {
    const seedCopy = (typeof deepClone === 'function')
      ? deepClone(SEED_DATA)
      : JSON.parse(JSON.stringify(SEED_DATA));
    seedCopy.version = (typeof APP_SCHEMA_VERSION !== 'undefined') ? APP_SCHEMA_VERSION : 1;
    seedCopy.schemaVersion = seedCopy.version;
    seedCopy.ignoredExpiries = {};
    seedCopy.newCols = [];
    seedCopy.actionLog = [];
    seedCopy.deletedCols = [];
    return seedCopy;
  }


  // =============================================================
  // BACKUPS
  // =============================================================
  async getBackups() {
    if (!this._ready) return [];
    try {
      const { data, error } = await supabase
        .from('app_data')
        .select('data')
        .eq('id', 'shared')
        .single();
      if (error || !data) return [];
      const appData = data.data;
      if (appData && appData._backups && Array.isArray(appData._backups)) {
        return appData._backups.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      }
      return [];
    } catch (e) {
      console.warn('Failed to load backups:', e);
      return [];
    }
  }

  async restoreBackup(backupData) {
    if (!backupData) return;
    this._data = backupData;
    await this._saveToServer(backupData);
  }

  async clear() {
    this._data = null;
    if (this._ready) {
      try {
        await supabase.from('app_data').delete().eq('id', 'shared');
      } catch (e) {
        console.warn('Supabase clear failed:', e.message);
      }
    }
  }


  // =============================================================
  // CALLBACK — Notifica app quando dados mudam remotamente
  // =============================================================
  onRemoteChange(callback) {
    this._onRemoteChange = callback;
  }


  // =============================================================
  // UI HELPERS
  // =============================================================
  _updateConnBadge(online) {
    const badge = document.getElementById('conn-badge');
    const text = document.getElementById('conn-text');
    if (!badge || !text) return;
    badge.className = 'conn-badge ' + (online ? 'online' : 'offline');
    text.textContent = online ? 'Online' : 'Offline';
  }
}


// =============================================================
// FACTORY
// =============================================================
function createStorage() {
  if (typeof supabase !== 'undefined') {
    console.log('☁️ Storage: Supabase direto (sem cache local)');
    return new SupabaseAdapter();
  }
  console.log('⚠️ Storage: Supabase não disponível — modo offline limitado');
  // Fallback localStorage para quando Supabase não carregar
  return new LocalStorageAdapter('controle_treinamentos_v4');
}

// LocalStorage adapter como fallback (apenas se Supabase não carregar)
class LocalStorageAdapter extends StorageAdapter {
  constructor(key) {
    super(key);
    this.LEGACY_KEYS = [
      'controle_treinamentos_v2',
      'controle_treinamentos'
    ];
  }
  load() {
    const allKeys = [this.key, ...this.LEGACY_KEYS];
    for (const k of allKeys) {
      try {
        const raw = localStorage.getItem(k);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
    }
    return null;
  }
  save(data) {
    try { localStorage.setItem(this.key, JSON.stringify(data)); } catch (e) {}
  }
  clear() {
    localStorage.removeItem(this.key);
    this.LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
  }
}

let storage = createStorage();
