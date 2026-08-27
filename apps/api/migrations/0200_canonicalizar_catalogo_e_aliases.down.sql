-- As referências são consolidadas; use o snapshot/PITR anterior para reversão total.
UPDATE exercises e SET is_active=true,updated_at=now() FROM catalog_merge_audit a WHERE a.entity_type='exercise' AND a.source_id=e.id;
UPDATE clinical_test_templates t SET deleted_at=NULL,updated_at=now() FROM catalog_merge_audit a WHERE a.entity_type='clinical_test' AND a.source_id=t.id;
