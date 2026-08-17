-- Rollback da migration 0001. Destrutivo: derruba o schema app inteiro.
-- Só é aceitável enquanto o ambiente contiver apenas fixtures sintéticas.
-- Depois do primeiro dado real, rollback vira restore por PITR, não este script.

BEGIN;

SET LOCAL ROLE app_owner;

DROP SCHEMA IF EXISTS app CASCADE;

RESET ROLE;

-- Capability roles são deliberadamente preservadas: podem ter grants em outros
-- schemas e sua remoção pertence ao bootstrap de infra, não à migration.

COMMIT;
