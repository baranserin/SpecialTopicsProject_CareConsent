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
