// =============================================================
// STATE.JS — Gerenciamento de Estado Centralizado
// =============================================================
// O AppState é o "cérebro" dos dados do app. Ele:
// - Carrega dados do storage na inicialização
// - Mergeia dados do seed com dados salvos
// - Notifica quando dados mudam remotamente (Realtime)
// - Salva estado da UI (painéis abertos, filtros, etc.)
//
// FLUXO DE DADOS:
// storage.load() → AppState.init() → render() → tela
// Usuário faz alteração → AppState.save() → storage.save() → Supabase
// Outro usuário muda → Realtime → onRemoteChange → AppState.data → render()
// =============================================================

// APP_SCHEMA_VERSION é definido em seed-data.js
// Usado para detectar quando o app precisa de migração

const AppState = {
  // -------------------------------------------------------
  // DADOS PRINCIPAIS
  // -------------------------------------------------------
  // data contém TODOS os dados do app sincronizados com Supabase:
  // - catalogo: lista de treinamentos disponíveis (ex: NR-35, CIPA)
  // - colaboradores: lista de colaboradores (nome, setor, matrícula)
  // - registros: treinamentos de cada colaborador (data, vencimento)
  // - requisitos: treinamentos obrigatórios por setor/colaborador
  // - ignoredExpiries: vencimentos que o usuário marcou como "ignorados"
  // - newCols: IDs de colaboradores adicionados recentemente
  // - actionLog: log de ações (quem fez o quê e quando)
  // - deletedCols: IDs de colaboradores excluídos (evita que voltem do seed)
  // - _backups: snapshots automáticos dos últimos 10 estados
  data: null,

  // -------------------------------------------------------
  // ESTADO DA UI (não sincroniza com Supabase)
  // -------------------------------------------------------
  // Controla a interface: painéis abertos, filtros, modais, etc.
  // Fica no sessionStorage (limpa ao fechar o navegador)
  ui: {
    openForm: null,              // Formulário aberto: { colId, treinoId }
    sectorOpenState: {},         // Quais setores estão expandidos: { "Setor": true/false }
    colOpenState: {},            // Quais colaboradores estão expandidos: { "col-id": true/false }
    pendingConfirmAction: null,  // Ação pendente de confirmação no modal
    reqModalState: null,         // Estado do modal de requisitos
    editColabId: null,           // ID do colaborador sendo editado
    transferColabId: null,       // ID do colaborador sendo transferido
    renovarState: null,          // Estado do modal de renovação
    priorityFilter: 'all',       // Filtro do painel de prioridade: 'all'|'vencido'|'v30'|'v60'
    hideExpiredTrainings: false, // Se deve recolher treinamentos vencidos
    searchDebounceTimer: null,   // Timer do debounce da busca
    unreadActions: 0             // Contador de ações não lidas no feed
  },


  // =============================================================
  // INIT — Inicialização do estado
  // =============================================================
  // Carrega dados do storage, mergeia com seed data,
  // e configura a sincronização em tempo real.
  init() {
    // Tenta carregar dados salvos (localStorage ou Supabase)
    const saved = storage.load();

    if (saved) {
      // Tem dados salvos → mergeia com seed data
      // Isso preserva dados do usuário enquanto atualiza a lista base
      this.data = this._mergeWithSeed(saved);
      // Migra dados antigos que ficavam só no localStorage
      this._migrateFromLocalStorage();
    } else {
      // Primeira vez → usa seed data (treinamentos padrão)
      this.data = deepClone(SEED_DATA);
      this.data.version = APP_SCHEMA_VERSION;
      this.data.schemaVersion = APP_SCHEMA_VERSION;
      this.data.ignoredExpiries = {};
      this.data.newCols = [];
      this.data.actionLog = [];
      this.data.deletedCols = [];
    }

    // Garante que todos os campos obrigatórios existam
    if (!this.data.ignoredExpiries) this.data.ignoredExpiries = {};
    if (!this.data.newCols) this.data.newCols = [];
    if (!this.data.actionLog) this.data.actionLog = [];
    if (!this.data.deletedCols) this.data.deletedCols = [];

    // Restaura estado da UI (painéis abertos, filtros, etc.)
    this._loadUIState();

    // Configura sincronização em tempo real
    this._setupRealtimeSync();
  },


  // =============================================================
  // REAL-TIME SYNC — Sincronização com outros usuários
  // =============================================================
  // Registra um callback no storage para quando outro usuário
  // fizer uma mudança. Quando isso acontece:
  // 1. Os dados novos chegam via WebSocket
  // 2. AppState.data é atualizado
  // 3. A tela é re-renderizada automaticamente
  // 4. Um toast aparece avisando "Dados atualizados por outro usuário"
  _setupRealtimeSync() {
    // Verifica se o storage suporta real-time (SupabaseAdapter)
    if (storage && typeof storage.onRemoteChange === 'function') {
      storage.onRemoteChange((remoteData) => {
        console.log('🔄 Dados remotos recebidos — atualizando interface');

        // Preserva o estado dos painéis abertos/fechados
        // (para não fechar tudo quando outro usuário faz uma alteração)
        const prevSectorOpen = { ...this.ui.sectorOpenState };
        const prevColOpen = { ...this.ui.colOpenState };

        // Atualiza os dados com os dados remotos
        this.data = remoteData;

        // Restaura estado da UI
        this.ui.sectorOpenState = prevSectorOpen;
        this.ui.colOpenState = prevColOpen;

        // Garante campos obrigatórios nos dados recebidos
        if (!this.data.ignoredExpiries) this.data.ignoredExpiries = {};
        if (!this.data.newCols) this.data.newCols = [];
        if (!this.data.actionLog) this.data.actionLog = [];
        if (!this.data.deletedCols) this.data.deletedCols = [];

        // Re-renderiza a interface
        if (typeof render === 'function') {
          render();
          updateNewBadge();
        }

        // Mostra notificação sutil
        if (typeof toast === 'function') {
          toast('Dados atualizados por outro usuário', 'info', 3000);
        }
      });
    }
  },


  // =============================================================
  // MIGRAÇÃO — Dados antigos do localStorage
  // =============================================================
  // Versões anteriores do app salvavam alguns dados (ignoredExpiries,
  // newCols) separadamente no localStorage. Esta função move esses
  // dados para dentro do AppState.data para sincronizar com Supabase.
  _migrateFromLocalStorage() {
    let migrated = false;

    // Migra ignoredExpiries (vencimentos ignorados)
    try {
      const ignRaw = localStorage.getItem(storage.key + '_ignored');
      if (ignRaw) {
        const oldIgnored = JSON.parse(ignRaw);
        if (oldIgnored && typeof oldIgnored === 'object' && Object.keys(oldIgnored).length > 0) {
          if (!this.data.ignoredExpiries) this.data.ignoredExpiries = {};
          Object.assign(this.data.ignoredExpiries, oldIgnored);
          migrated = true;
        }
        localStorage.removeItem(storage.key + '_ignored');
      }
    } catch (e) {}

    // Migra newCols (colaboradores novos)
    try {
      const ncRaw = localStorage.getItem(storage.key + '_new_cols');
      if (ncRaw) {
        const oldNewCols = JSON.parse(ncRaw);
        if (Array.isArray(oldNewCols) && oldNewCols.length > 0) {
          if (!this.data.newCols) this.data.newCols = [];
          for (const id of oldNewCols) {
            if (!this.data.newCols.includes(id)) this.data.newCols.push(id);
          }
          migrated = true;
        }
        localStorage.removeItem(storage.key + '_new_cols');
      }
    } catch (e) {}

    // Se migrou algo, salva no Supabase para sincronizar
    if (migrated) {
      try { storage.save(this.data); } catch (e) {}
    }
  },


  // =============================================================
  // SAVE — Salva o estado atual
  // =============================================================
  // Atualiza version, salva no storage (localStorage + Supabase),
  // e persiste o estado da UI no sessionStorage.
  save() {
    this.data.version = APP_SCHEMA_VERSION;
    this.data.schemaVersion = APP_SCHEMA_VERSION;
    storage.save(this.data);
    this._saveUIState();
  },


  // =============================================================
  // MERGE — Combina dados salvos com dados seed
  // =============================================================
  // Quando o app atualiza, o seed-data.js pode ter novos
  // treinamentos ou colaboradores. Esta função mergeia
  // os dados salvos pelo usuário com os dados base,
  // preservando tudo que o usuário já cadastrou.
  _mergeWithSeed(saved) {
    const seed = deepClone(SEED_DATA);

    // Mergeia catálogo de treinamentos (novo + salvo)
    const mergedCatalog = mergeCatalog(seed.catalogo, saved.catalogo || []);
    // Mergeia colaboradores (novo + salvo)
    const mergedCols = mergeCollaborators(seed.colaboradores, saved.colaboradores || []);
    const collaboratorMap = Array.from(mergedCols.oldToNew || []);

    // Mapeia IDs antigos para novos (caso tenham mudado no merge)
    const catalogMap = new Map();
    for (const savedCat of (saved.catalogo || [])) {
      const match = bestMatch(savedCat.nome, mergedCatalog.map(i => i.nome), 0.90);
      if (match) {
        const target = mergedCatalog.find(i => i.nome === match.value);
        if (savedCat.id) catalogMap.set(savedCat.id, target.id);
      }
    }

    // Filtra colaboradores que foram excluídos (não volta do seed)
    const deletedSet = new Set(saved.deletedCols || []);
    const filteredCols = mergedCols.result.filter(c => !deletedSet.has(c.id));

    // Monta o resultado final
    const result = {
      version: saved.version || saved.schemaVersion || 0,
      schemaVersion: saved.schemaVersion || saved.version || 0,
      catalogo: mergedCatalog,
      colaboradores: filteredCols,
      registros: mergeRecords(seed.registros, saved.registros || {}, collaboratorMap, catalogMap),
      requisitos: mergeRequirements(seed.requisitos, saved.requisitos || {}, collaboratorMap),
      ignoredExpiries: saved.ignoredExpiries || {},
      newCols: saved.newCols || [],
      actionLog: Array.isArray(saved.actionLog) ? saved.actionLog : [],
      deletedCols: Array.isArray(saved.deletedCols) ? saved.deletedCols : []
    };

    // Se a versão é antiga, reconcilia dados do seed
    if (Number(result.version || result.schemaVersion || 0) < APP_SCHEMA_VERSION) {
      reconcileCollaboratorSeedData(seed.colaboradores, result.colaboradores);
      result.version = APP_SCHEMA_VERSION;
      result.schemaVersion = APP_SCHEMA_VERSION;
      try { storage.save(result); } catch (e) {}
    }

    return result;
  },


  // =============================================================
  // UI STATE — Salva/restaura estado da interface
  // =============================================================
  // Salva no sessionStorage quais painéis estão abertos,
  // qual filtro está ativo, etc. Assim quando o usuário
  // recarrega a página, a interface volta igual.
  _loadUIState() {
    try {
      const raw = sessionStorage.getItem('treinamentos_ui_state');
      if (!raw) return;
      const ui = JSON.parse(raw);
      if (ui.sectorOpenState) this.ui.sectorOpenState = ui.sectorOpenState;
      if (ui.colOpenState) this.ui.colOpenState = ui.colOpenState;
      if (ui.priorityFilter) this.ui.priorityFilter = ui.priorityFilter;
      if (ui.hideExpiredTrainings !== undefined) this.ui.hideExpiredTrainings = ui.hideExpiredTrainings;
    } catch (e) {}
  },

  _saveUIState() {
    try {
      const ui = {
        sectorOpenState: this.ui.sectorOpenState,
        colOpenState: this.ui.colOpenState,
        priorityFilter: this.ui.priorityFilter,
        hideExpiredTrainings: this.ui.hideExpiredTrainings
      };
      sessionStorage.setItem('treinamentos_ui_state', JSON.stringify(ui));
    } catch (e) {}
  }
};
