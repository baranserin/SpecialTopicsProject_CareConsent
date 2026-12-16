-- Protected storage manifest (decision D9). One row per stored record version.
-- Never exposed through the API: the CID is encrypted under the KEK and the wrapped key only
-- unwraps under the KEK for this exact versionId. Rows are append-only except for `retired`.
CREATE TABLE IF NOT EXISTS storage_manifest (
	version_id          BINARY(32)     NOT NULL PRIMARY KEY,
	owner_address       CHAR(42)       NOT NULL,
	resource_type       VARCHAR(64)    NOT NULL,
	replaces_version_id BINARY(32)     REFERENCES storage_manifest (version_id),
	cid_encrypted       VARBINARY(256) NOT NULL,
	wrapped_key         BINARY(65)     NOT NULL,
	ciphertext_digest   BINARY(32)     NOT NULL,
	mapping_version     VARCHAR(64)    NOT NULL,
	created_at          TIMESTAMP(6) WITH TIME ZONE NOT NULL,
	retired             BOOLEAN        DEFAULT FALSE NOT NULL
);

CREATE INDEX IF NOT EXISTS storage_manifest_owner ON storage_manifest (owner_address);

-- Resumable bundle import checkpoints (IR-04). Records which clinical resources of an accepted bundle
-- have already been encrypted and manifested, keyed by a KEK-derived HMAC of (owner, canonical bundle)
-- so no clinical text or unkeyed content hash is persisted. Retrying an interrupted (or unregistered)
-- import reuses existing versionIds instead of creating duplicates.
CREATE TABLE IF NOT EXISTS import_batch (
	import_key     BINARY(32)     NOT NULL,
	owner_address  CHAR(42)       NOT NULL,
	resource_index INT            NOT NULL,
	version_id     BINARY(32)     NOT NULL,
	created_at     TIMESTAMP(6) WITH TIME ZONE NOT NULL,
	PRIMARY KEY (import_key, owner_address, resource_index)
);

-- Which synthetic FHIR patient a wallet imports for (one-to-one). The patient id is stored only sealed
-- under the KEK; patient_key is a domain-separated SHA-256 of it that enforces uniqueness.
CREATE TABLE IF NOT EXISTS patient_binding (
	owner_address  CHAR(42)       NOT NULL PRIMARY KEY,
	patient_key    BINARY(32)     NOT NULL UNIQUE,
	patient_sealed VARBINARY(256) NOT NULL
);

-- Immutable scope manifests (FR-11). A patient registers the exact version list before signing a grant;
-- the key is the on-chain scopeCommitment = keccak256(abi.encode(patient, sortedVersionIds)). The list is
-- stored only sealed under the KEK, bound to the commitment; a row is never updated.
CREATE TABLE IF NOT EXISTS scope_manifest (
	scope_commitment   BINARY(32)       NOT NULL PRIMARY KEY,
	patient_address    CHAR(42)         NOT NULL,
	version_ids_sealed VARBINARY(16384) NOT NULL,
	created_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL
);

-- Clinical (treatment) access requests (FR-10). Off-chain only: a clinician asks, the patient refuses or
-- approves by signing grantAccess and linking the grant here. Holds opaque ids only, no clinical field.
CREATE TABLE IF NOT EXISTS access_request (
	request_id        BINARY(32)     NOT NULL PRIMARY KEY,
	clinician_address CHAR(42)       NOT NULL,
	patient_address   CHAR(42)       NOT NULL,
	version_ids       VARBINARY(8192) NOT NULL,
	requested_days    INT            NOT NULL,
	requested_at      TIMESTAMP(6) WITH TIME ZONE NOT NULL,
	state             VARCHAR(16)    NOT NULL,
	grant_id          BINARY(32)     UNIQUE,
	decided_at        TIMESTAMP(6) WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS access_request_patient ON access_request (patient_address);
CREATE INDEX IF NOT EXISTS access_request_clinician ON access_request (clinician_address);

-- Research request terms (K3): the study purpose and approved fields of a request funded on chain, bound
-- to its requestId and immutable once written. The version list is the scope manifest of scope_commitment.
CREATE TABLE IF NOT EXISTS research_terms (
	request_id         BINARY(32)    NOT NULL PRIMARY KEY,
	researcher_address CHAR(42)      NOT NULL,
	patient_address    CHAR(42)      NOT NULL,
	scope_commitment   BINARY(32)    NOT NULL,
	study_purpose      VARCHAR(500)  NOT NULL,
	fields             VARCHAR(1000) NOT NULL,
	created_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL
);

-- Release receipts (FR-20, FR-21, decision K1). One row per release attempt that reached the receipt step.
-- encrypted_receipt is the receipt JSON sealed under the KEK with the releaseId as AAD; the chain holds only
-- receipt_commitment = SHA-256(encrypted_receipt). delivery_status and settlement_state change after the
-- response attempt and are not part of the committed bytes. No clinical value is stored here.
CREATE TABLE IF NOT EXISTS release_receipt (
	release_id         BINARY(32)       NOT NULL PRIMARY KEY,
	kind               VARCHAR(16)      NOT NULL,
	patient_address    CHAR(42)         NOT NULL,
	grantee_address    CHAR(42)         NOT NULL,
	grant_id           BINARY(32)       NOT NULL,
	purpose            INT              NOT NULL,
	request_id         BINARY(32),
	encrypted_receipt  VARBINARY(65536) NOT NULL,
	receipt_commitment BINARY(32)       NOT NULL,
	anchor_state       VARCHAR(16)      NOT NULL,
	anchor_block       BIGINT,
	anchor_tx          BINARY(32),
	delivery_status    VARCHAR(24),
	settlement_state   VARCHAR(16),
	settlement_tx      BINARY(32),
	created_at         TIMESTAMP(6) WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS release_receipt_patient ON release_receipt (patient_address);
CREATE INDEX IF NOT EXISTS release_receipt_request ON release_receipt (request_id);
