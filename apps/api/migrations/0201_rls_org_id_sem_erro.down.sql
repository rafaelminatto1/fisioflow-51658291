-- Reverte 0201_rls_org_id_sem_erro.sql
--
-- Restaura a forma que estoura `unrecognized configuration parameter` quando
-- `app.org_id` não está setado. Só existe para fechar o par up/down: reverter
-- aqui não recupera nada, apenas devolve o modo de falha pior. O isolamento é
-- idêntico nas duas versões.

ALTER POLICY policy_biomechanics_annotations_isolation ON biomechanics_annotations
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_events_isolation ON biomechanics_events
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_frames_isolation ON biomechanics_frames
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_jobs_isolation ON biomechanics_jobs
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_media_isolation ON biomechanics_media
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_review_actions_isolation ON biomechanics_review_actions
  USING (organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_biomechanics_protocols_hybrid_isolation ON biomechanics_protocols
  USING (organization_id IS NULL OR organization_id = (current_setting('app.org_id'))::uuid)
  WITH CHECK (organization_id IS NULL OR organization_id = (current_setting('app.org_id'))::uuid);

ALTER POLICY policy_patient_pathologies_isolation ON patient_pathologies
  USING (organization_id = (current_setting('app.org_id'))::uuid);
