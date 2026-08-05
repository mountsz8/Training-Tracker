-- =============================================================
-- Controle de Treinamentos
-- Schema para Supabase (PostgreSQL)
-- =============================================================
-- Este arquivo deve ser rodado NO SUPABASE (SQL Editor).
-- Cria a tabela principal e configura segurança (RLS).
--
-- COMO RODAR:
-- 1. Acesse o painel do Supabase
-- 2. Vá em "SQL Editor" (menu lateral esquerdo)
-- 3. Clique em "New query"
-- 4. Cole TODO este conteúdo
-- 5. Clique em "Run"
-- 6. Deve aparecer "Success. No rows returned"
-- =============================================================


-- =============================================================
-- TABELA PRINCIPAL: app_data
-- =============================================================
-- Armazena TODO o estado do app em um único registro JSONB.
-- TODOS os usuários compartilham o MESMO registro (id='shared').
-- Isso garante que todos vejam os mesmos dados.
--
-- Colunas:
--   id          → Chave primária. Sempre 'shared' (dado compartilhado)
--   data        → JSONB com todos os dados (colaboradores, treinamentos, etc.)
--   updated_at  → Timestamp da última alteração (auto-atualizado por trigger)
--   updated_by  → UUID do último usuário que fez alteração
--   created_at  → Timestamp de criação do registro
-- =============================================================
CREATE TABLE IF NOT EXISTS app_data (
  id TEXT PRIMARY KEY DEFAULT 'shared',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ìndice para buscar rapidamente pelo timestamp
CREATE INDEX IF NOT EXISTS idx_app_data_updated_at ON app_data(updated_at);


-- =============================================================
-- TRIGGER: atualiza updated_at automaticamente
-- =============================================================
-- Sempre que um registro for atualizado, o campo updated_at
-- recebe o timestamp atual automaticamente.
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_updated_at ON app_data;
CREATE TRIGGER trigger_update_updated_at
  BEFORE UPDATE ON app_data
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();


-- =============================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================
-- RLS controla quem pode fazer o quê no banco.
-- Neste caso: qualquer usuário AUTENTICADO pode ler e escrever
-- no dado compartilhado.
--
-- Por quê? Porque o app usa Supabase Auth — só quem fez login
-- consegue acessar. E como todos compartilham o mesmo registro,
-- todos precisam de permissão de leitura E escrita.
-- =============================================================

-- Ativa RLS na tabela
ALTER TABLE app_data ENABLE ROW LEVEL SECURITY;

-- Política de LEITURA: qualquer autenticado pode ler
DROP POLICY IF EXISTS "Shared data readable by all authenticated" ON app_data;
CREATE POLICY "Shared data readable by all authenticated"
  ON app_data FOR SELECT
  TO authenticated
  USING (true);

-- Política de INSERÇÃO: qualquer autenticado pode inserir
DROP POLICY IF EXISTS "Shared data writable by all authenticated" ON app_data;
CREATE POLICY "Shared data writable by all authenticated"
  ON app_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Política de ATUALIZAÇÃO: qualquer autenticado pode atualizar
DROP POLICY IF EXISTS "Shared data updatable by all authenticated" ON app_data;
CREATE POLICY "Shared data updatable by all authenticated"
  ON app_data FOR UPDATE
  TO authenticated
  USING (true);

-- Política de EXCLUSÃO: qualquer autenticado pode deletar
DROP POLICY IF EXISTS "Shared data deletable by all authenticated" ON app_data;
CREATE POLICY "Shared data deletable by all authenticated"
  ON app_data FOR DELETE
  TO authenticated
  USING (true);


-- =============================================================
-- REALTIME: habilita sincronização em tempo real
-- =============================================================
-- Isso permite que o Supabase notifique todos os clientes
-- conectados quando houver mudança na tabela app_data.
-- O app usa isso para atualizar a tela em tempo real.
-- =============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE app_data;
