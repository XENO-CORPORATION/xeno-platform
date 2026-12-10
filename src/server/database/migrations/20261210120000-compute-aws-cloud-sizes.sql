-- XENO Compute AWS Cloud Studio & GPU Spot sizes (`win-cpu`, `gpu-t4`, `gpu-l4` 150 GB disk),
-- optional per-machine Volume / Pack metadata, and parallel Cloud Wave launch timeline events.
-- Spec: xeno-compute@685e5be (`SIZE_CATALOG` + `POST /v1/waves` + `GET /v1/machines/:id/boot-log`).
--
-- Fail-closed invariants preserved:
--   * `win-cpu` and `gpu-t4` ship with rate_micro_per_hour = NULL (unpriced, staff sets prices via PUT /api/compute/rates/:size)
--   * `gpu-l4` disk_gb bumped from 120 GB to 150 GB to match the baked Windows/Linux UE5.8 AMI root volume
--   * `compute_machines.volume` & `volume_pack_url` store optional Cloud Studio Volume metadata for create/start/waves

INSERT INTO compute_rates (size, rank, vcpus, memory_gb, disk_gb, rate_micro_per_hour, billing_mode, gpu_model, gpu_vram_gb, driver) VALUES
  ('win-cpu', 5, 8, 32, 150, NULL, 'metered', NULL,               NULL, 'gpu-pool'),
  ('gpu-t4',  8, 8, 32, 150, NULL, 'metered', 'NVIDIA Tesla T4',    16, 'gpu-pool')
ON CONFLICT (size) DO NOTHING;

UPDATE compute_rates
   SET disk_gb = 150, updated_at = now()
 WHERE size = 'gpu-l4' AND disk_gb < 150;

ALTER TABLE compute_machines
  ADD COLUMN IF NOT EXISTS volume          text CHECK (volume IS NULL OR char_length(volume) <= 120),
  ADD COLUMN IF NOT EXISTS volume_pack_url text CHECK (volume_pack_url IS NULL OR char_length(volume_pack_url) <= 2000);

ALTER TABLE compute_events DROP CONSTRAINT IF EXISTS compute_events_kind_check;
ALTER TABLE compute_events ADD CONSTRAINT compute_events_kind_check
  CHECK (kind IN (
    'created', 'started', 'stopped', 'deleted', 'failed', 'billed',
    'unfunded', 'funded', 'capped', 'idle_stop_set', 'agent_task',
    'port_opened', 'escalated', 'pool_rented', 'pool_settled', 'wave_launched'
  ));
