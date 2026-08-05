// =============================================================
// SEED DATA — Dados iniciais de exemplo
// =============================================================
// Treinamentos padrão e colaboradores fictícios.
// ⚠️ Substitua pelos dados reais no seu ambiente local.
//    NUNCA commite dados reais de colaboradores no Git.
// =============================================================

const APP_SCHEMA_VERSION = 1;

const SEED_DATA = {
  "catalogo": [
    { "id": "t_nr_1_integracao", "nome": "NR-1 (Integração / GRO)", "meses": 24 },
    { "id": "t_nr_6_epi", "nome": "NR-6 (EPI)", "meses": 12 },
    { "id": "t_nr_10_eletrica", "nome": "NR-10 (Elétrica)", "meses": 24 },
    { "id": "t_nr_11_empilhadeira", "nome": "NR-11 OPERADOR DE EMPILHADEIRA", "meses": 12 },
    { "id": "t_nr_12_maquinas", "nome": "NR-12 MÁQUINAS E EQUIPAMENTOS", "meses": 12 },
    { "id": "t_nr_17_ergonomia", "nome": "NR-17 ERGONOMIA", "meses": 12 },
    { "id": "t_nr_18_pta", "nome": "NR-18 PTA", "meses": 12 },
    { "id": "t_nr_20_inflamaveis", "nome": "NR-20 (Inflamáveis)", "meses": 12 },
    { "id": "t_nr_23", "nome": "NR-23", "meses": 12 },
    { "id": "t_nr_26_sinalizacao", "nome": "NR-26 SINALIZAÇÃO E SEGURANÇA", "meses": 12 },
    { "id": "t_nr_33_espacos_confinados", "nome": "NR-33 (Espaços Confinados)", "meses": 12 },
    { "id": "t_nr_35_altura", "nome": "NR-35 (Trabalho em Altura)", "meses": 24 },
    { "id": "t_nr_5_cipa", "nome": "NR-5 CIPA", "meses": 12 },
    { "id": "t_cnh", "nome": "CNH", "meses": 12 },
    { "id": "t_aso", "nome": "ASO", "meses": 12 },
    { "id": "t_acv", "nome": "ACV'S", "meses": 12 },
    { "id": "t_ambientacao", "nome": "AMBIENTAÇÃO", "meses": 12 },
    { "id": "t_ferramentas_manuais", "nome": "FERRAMENTAS MANUAIS", "meses": 36 },
    { "id": "t_fit_teste", "nome": "FIT TESTE", "meses": 12 },
    { "id": "t_loto", "nome": "LOTO", "meses": 36 },
    { "id": "t_movimentacao_carga", "nome": "MOVIMENTAÇÃO DE CARGA", "meses": 36 },
    { "id": "t_permissao_trabalho", "nome": "PERMISSÃO DE TRABALHO", "meses": 36 },
    { "id": "t_servico_altura", "nome": "SERVIÇO EM ALTURA", "meses": 36 },
    { "id": "t_trabalho_quente", "nome": "TRABALHO A QUENTE", "meses": 36 }
  ],
  "colaboradores": [
    {
      "id": "c_joao_da_silva",
      "nome": "JOÃO DA SILVA",
      "setor": "Operacional",
      "matricula": "00000001",
      "admissao": "15/03/2020",
      "observacoes": ""
    },
    {
      "id": "c_maria_santos",
      "nome": "MARIA SANTOS",
      "setor": "Administrativo",
      "matricula": "00000002",
      "admissao": "01/06/2021",
      "observacoes": ""
    },
    {
      "id": "c_pedro_oliveira",
      "nome": "PEDRO OLIVEIRA",
      "setor": "Manutenção",
      "matricula": "00000003",
      "admissao": "10/01/2019",
      "observacoes": ""
    },
    {
      "id": "c_ana_costa",
      "nome": "ANA COSTA",
      "setor": "Qualidade",
      "matricula": "00000004",
      "admissao": "22/08/2022",
      "observacoes": ""
    },
    {
      "id": "c_carlos_souza",
      "nome": "CARLOS SOUZA",
      "setor": "Expedição",
      "matricula": "00000005",
      "admissao": "05/11/2023",
      "observacoes": ""
    }
  ],
  "registros": {
    "c_joao_da_silva": {
      "t_nr_6_epi": { "data": "15/03/2024", "meses": 12 },
      "t_nr_10_eletrica": { "data": "20/06/2023", "meses": 24 },
      "t_aso": { "data": "01/01/2025", "meses": 12 }
    },
    "c_maria_santos": {
      "t_nr_1_integracao": { "data": "01/06/2024", "meses": 24 },
      "t_nr_6_epi": { "data": "01/06/2024", "meses": 12 }
    },
    "c_pedro_oliveira": {
      "t_nr_12_maquinas": { "data": "10/07/2024", "meses": 12 },
      "t_nr_35_altura": { "data": "15/09/2023", "meses": 24 },
      "t_ferramentas_manuais": { "data": "01/03/2024", "meses": 36 }
    },
    "c_ana_costa": {
      "t_nr_6_epi": { "data": "22/08/2024", "meses": 12 },
      "t_nr_17_ergonomia": { "data": "10/05/2024", "meses": 12 }
    },
    "c_carlos_souza": {
      "t_nr_11_empilhadeira": { "data": "05/11/2024", "meses": 12 },
      "t_nr_6_epi": { "data": "05/11/2024", "meses": 12 },
      "t_nr_23": { "data": "05/11/2024", "meses": 12 }
    }
  },
  "requisitos": {
    "Operacional": ["t_nr_6_epi", "t_nr_1_integracao", "t_aso", "t_nr_23"],
    "Administrativo": ["t_nr_6_epi", "t_nr_1_integracao", "t_aso"],
    "Manutenção": ["t_nr_6_epi", "t_nr_1_integracao", "t_nr_10_eletrica", "t_nr_12_maquinas", "t_nr_35_altura", "t_ferramentas_manuais", "t_permissao_trabalho"],
    "Qualidade": ["t_nr_6_epi", "t_nr_1_integracao", "t_aso"],
    "Expedição": ["t_nr_6_epi", "t_nr_1_integracao", "t_nr_11_empilhadeira", "t_nr_23"]
  },
  "ignoredExpiries": {},
  "newCols": [],
  "actionLog": [],
  "deletedCols": []
};
