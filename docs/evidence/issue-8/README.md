# CareConsent Issue #8 verification evidence

These records cover the Python semantic reference, deterministic fixture generation, file integrity and the structural Requirements Traceability Matrix (RTM) audit. Integrated acceptance remains open across O1–O6. [RTM](../../requirements-traceability-matrix.md)

## Evidence and provenance

| Record | Classification | Provenance |
| --- | --- | --- |
| [Generator review](generator-review-2026-12-01.txt) | Sanitised historical execution | 1 December 2026, 16:53:47–16:54:06 UTC+03:00. Design 1.1 was a working-tree implementation at the pinned input revision. The recorded generator source hash matches the later generator commit. |
| [Permanent dataset](permanent-dataset-2026-12-01.txt) | Sanitised historical execution | 1 December 2026, 17:22:56–17:23:02 UTC+03:00. The generator ran at the generator commit and the independent audit compared its output with the reviewed temporary set. The permanent files were subsequently committed in the dataset commit. |
| [Portable verification transcript](rtm-validation-2026-12-02.txt) | Fresh local execution | 2 December 2026. Separate sections show the fixture audit, generator and negative verification, and RTM validation. Each section records its command, timestamps, output and exit status. The working tree contained the evidence tools and the evidence-link update to the RTM. |

| Revision role | Git object |
| --- | --- |
| Pinned generator input | `d0dc690de38b7445f4922d64e9ab730006052e66` |
| Generator commit | `c44eb96a5abb415cbc94d7411217e9981a09ae79` |
| Dataset commit | `ccaf8ce2faa9a9a69fb49c5825f78ab869a84e49` |
| Portable verification candidate HEAD | `5a09921518fa477038368b67498f028b1e373f9c` |

| Artifact | SHA-256 |
| --- | --- |
| [Generator source](../../../acceptance/tools/generate_fixtures.py) | `bbebc3588176d3e784c88e1617172094212eeb15b6e7bcd6cdde61ea70f83507` |
| [Dataset manifest](../../../acceptance/fixtures/manifest.json) | `d43fbf677d64215fd5f12159ab0a6ba71482c9d90ed72471ac8c0ad9ba6b0e46` |
| [Storage-negative manifest](../../../acceptance/fixtures/storage-negative-manifest.json) | `960e3b56ac7bb9ad8b201d091a8e5c16f97e65f0af1746206ef41f53a105f41a` |

These digests identify exact file bytes. Runtime registry and receipt commitments cover the respective encrypted bytes and require separate evidence.

## Historical results

The Design 1.1 review ran `semantic/tools/check.py` with Python 3.14.6 and exited **0** with **39 successful checks**. The count comprises three valid FHIR bundle checks, twenty malformed rule/field comparisons plus the negative-inventory check, three RDF comparison checks, ten labelled Python query outcomes plus the query-inventory check, and one opaque version-identifier check. The JSON-LD portion compares graph size. The labelled results came from the Python reference evaluator. [Historical generator review](generator-review-2026-12-01.txt) · [Reference runner](../../../semantic/tools/check.py)

The reviewed audit validated 50 synthetic patient bundles and reference-mapped 1,000 clinical resources. Two temporary runs produced 52 byte-identical files. The permanent run generated the 52 committed files afresh, verified the manifests and matched the reviewed `run-a` byte for byte. The review also recorded expected failures for content and manifest tampering, missing and extra files, overwrite, traversal and junctions. The historical Windows symbolic-link probe was **blocked** during link creation with WinError 1314. The historical source-drift probes used simulated inputs. [Historical generator review](generator-review-2026-12-01.txt) · [Historical permanent run](permanent-dataset-2026-12-01.txt)

## Reproduce the checks

Use a trusted Git checkout with Python 3.13 or newer and a Git version that supports `--no-lazy-fetch`. Keep the pinned input, generator, dataset and RTM baseline objects available locally. RTM link checks also require the local upstream report revision `36f65be8ea49f937344515d055e1b4ebcb52ddcf`. The tools use the standard library and local Git objects. A checkout missing a required object exits with an error. Use regular files and physical paths, and a stable, caller-controlled temporary parent outside the checkout.

Run from the repository root. Each program prints its checks and exits 0 on success or nonzero on failure. `--help` lists the supported options. A caller can select a different checkout with `--repo-root`. The audit takes one fixture directory and optionally compares a second with `--compare-to`. The negative runner reads the fixture input, runs the committed generator, and confines writes to its own disposable temporary subtree. Set `--temp-parent` if the platform's default temporary location uses a link. The RTM validator takes the Markdown file and the directory containing the portable transcripts.

```text
python -B -O -X utf8 acceptance/tools/audit_fixtures.py --fixtures acceptance/fixtures
python -B -O -X utf8 acceptance/tools/verify_negative_cases.py --fixtures acceptance/fixtures
python -B -O -X utf8 acceptance/tools/validate_rtm.py --matrix docs/requirements-traceability-matrix.md --evidence-dir docs/evidence/issue-8
```

The audit reads the pinned semantic reference from Git, verifies its blob identity, and checks the committed dataset objects and the exact working fixture bytes. It exercises reference mapping and validation, including negative rule/field results. The ten query oracles are checked against their pinned definitions in the fresh audit. Their execution results are in the historical Python log. The negative runner reports executable generator tests, simulated source faults, and platform limitations separately. The RTM validator checks forward and reverse links and matches protected mapping rows and statuses against the committed baseline.

## Fresh results

The recorded run used Anaconda Python 3.14.6 and Git 2.56.1.windows.1 on Windows. All three tools ran with Python optimisation enabled, which exercises their explicit validation checks under `-O`. [Fresh transcript](rtm-validation-2026-12-02.txt)

| Tool | Exit code | Observed result |
| --- | --- | --- |
| [Fixture audit](../../../acceptance/tools/audit_fixtures.py) | 0 | All 52 canonical files matched the dataset commit by path, length and SHA-256. The audit checked 49 source blobs, 50 bundles, 1,000 mapped clinical records, 1,050 unique resource IDs, 20 storage-negative definitions and 100 ordered requests. |
| [Negative verification](../../../acceptance/tools/verify_negative_cases.py) | 0 | The committed generator verified the permanent tree. Two fresh disposable runs matched its bytes. Tampering, missing and extra files, overwrite, traversal and both junction probes were rejected. The fresh symlink probe was blocked by WinError 1314. Simulated working-tree drift and invalid Git objects were exercised separately. |
| [RTM validation](../../../acceptance/tools/validate_rtm.py) | 0 | Verified 47 requirements, 221 bidirectional requirement-to-test-case links and 685 explicit relationships across the six mapping columns. The protected rows and acceptance statuses matched the committed RTM. All three transcript links and both pinned upstream paths resolved. |

## Publication and integrity

The historical originals were verified by SHA-256 before conversion to BOM-free UTF-8 with LF endings. Workstation paths, internal Codex refs and unnecessary personal attribution were replaced with placeholders or omitted. The technical commands, times with UTC offset, exit codes and outcomes were retained. The new transcript uses `python` for the invoked interpreter and a placeholder for the disposable negative-test directory. The evidence manifest lists original lengths and hashes separately from the published files and distinguishes the historical scripts from the adapted tools. [Evidence manifest](evidence-manifest.json)

Manifest lengths and digests describe the intended LF Git blobs. On a checkout with CRLF transformation, use the Git blob for comparison or convert CRLF pairs to LF before hashing the listed text files. Fixture JSON verification still uses exact bytes. The evidence manifest omits its own digest.

## Acceptance boundary

The 20 storage-negative definitions describe future altered-envelope and wrong-key cases. The fresh negative runner tests generator behavior on disposable fixture files. Runtime encryption, private IPFS retrieval, key-service behavior and storage fault execution require separate evidence.

Full FHIR R4 conformance, Jena SHACL validation and RDF decimal typing, real SPARQL, authenticated gateway enforcement, receipt delivery, research settlement integration and runtime performance remain pending. Same-workstation reproduction covers deterministic bytes. The independent second-member walkthrough still needs its own execution record. Team-reported Foundry and frontend component evidence stays in the RTM as a separate class, including the unresolved 101/116 versus 116/116 browser evidence. [RTM evidence and status](../../requirements-traceability-matrix.md#evidence-and-status)
