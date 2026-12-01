#!/usr/bin/env python3
"""Generate or verify the CareConsent Issue #8 synthetic acceptance inputs.

Run from a checkout containing the pinned Git commit, using Python 3.13+ and Git:
  python -B acceptance/tools/generate_fixtures.py --output-dir DIR
  python -B acceptance/tools/generate_fixtures.py --output-dir DIR --verify

DIR is a new directory (with an existing parent) or an empty directory. Use a
temporary directory for trials. The only supported in-repository destination
is acceptance/fixtures. Verification reads the complete inventory and compares
exact bytes against a reconstruction from the pinned inputs. Both modes print
the detached SHA-256 of manifest.json on success. Save stdout as run evidence.
Use a stable parent directory controlled by the caller throughout generation
and verification. Path checks do not lock directories against replacement.
An interruption can leave partial output. Inspect it and retry in a fresh
empty directory. The tool never removes existing files.

Inputs come from local Git objects at REVISION, independently of HEAD and
working-tree edits. For a separate drift inspection use git diff <revision>
-- <path>. Source archives and shallow/partial clones missing the baseline
require a checkout containing the pinned commit, trees and blobs.
"""
import argparse
import calendar
import hashlib
import io
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from collections import Counter
from datetime import date, timedelta
from types import ModuleType

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
REVISION = "d0dc690de38b7445f4922d64e9ab730006052e66"
SCHEMA = "1.0"
DESIGN = "1.1"
DATASET = "careconsent-acc-1"
CASES = "docs/test-cases.md"
NEGATIVES = "semantic/fixtures/invalid/manifest.json"
QUERIES = "semantic/queries/fixtures/query-fixtures.json"
REFERENCE = "semantic/tools/semref.py"
STORAGE = "storage-negative-manifest.json"
TYPES = ("Condition", "MedicationStatement", "AllergyIntolerance", "Observation")
TAGS = ("cond", "med", "allergy", "obs")
CLOCK = "2026-12-01T00:00:00Z"
PERF_SEQUENCE = ("QF01", "QF05", "QF07", "QF09", "QF10")


def encode(data):
    return (json.dumps(data, ensure_ascii=False, sort_keys=True, indent=2,
                       allow_nan=False) + "\n").encode("utf-8")


def fingerprint(path, data):
    return {"path": path, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def pinned_git(*args, data=None):
    try:
        return subprocess.check_output(
            ["git", "--no-replace-objects", "--no-lazy-fetch", *args], cwd=ROOT,
            input=data, stderr=subprocess.PIPE,
        )
    except subprocess.CalledProcessError as error:
        reason = error.stderr.decode("utf-8", errors="replace").strip()
        raise ValueError(f"Cannot read pinned inputs at {REVISION}. Use a Git checkout "
                         f"containing the baseline commit, trees and blobs. Git: {reason}") from error


def pinned_inputs():
    """Read Git blobs in one batch. Hash canonical bytes, never checkout CRLF."""
    targets = ("semantic", CASES, "docs/requirements.md", "docs/acceptance-test-plan.md",
               "docs/acceptance-test-fixtures.md",
               "proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json")
    tree = pinned_git("ls-tree", "--full-tree", "-r", REVISION, "--", *targets)
    entries = []
    for line in tree.decode("utf-8").splitlines():
        mode, kind, oid, path = line.split(maxsplit=3)
        if kind != "blob" or mode not in ("100644", "100755"):
            raise ValueError(f"Unexpected source entry: {path}")
        entries.append((oid, path))
    request = "".join(oid + "\n" for oid, _ in entries).encode("ascii")
    batch = pinned_git("cat-file", "--batch", data=request)
    stream = io.BytesIO(batch)
    contents, sources = {}, []
    for oid, path in entries:
        header = stream.readline().decode("ascii").split()
        if len(header) != 3 or header[:2] != [oid, "blob"]:
            raise ValueError(f"Missing pinned blob for {path} at {REVISION}. "
                             "Use a checkout with the complete baseline objects.")
        size = int(header[2])
        blob = stream.read(size)
        object_id = hashlib.sha1(f"blob {size}\0".encode("ascii") + blob).hexdigest()
        if len(blob) != size or stream.read(1) != b"\n" or object_id != oid:
            raise ValueError(f"Invalid pinned Git blob for {path}")
        contents[path] = blob
        sources.append({**fingerprint(path, blob), "gitBlob": oid})
    return contents, sources


def reference_module(contents):
    # Load the exact trusted revision just checked, bypassing any stale .pyc.
    module = ModuleType("semref")
    exec(compile(contents[REFERENCE], REFERENCE, "exec"), module.__dict__)
    if module.EVAL_DATE != CLOCK[:10]:
        raise ValueError("Reference evaluation date differs from fixture design")
    return module


def coding(code, system=None):
    value = {"code": code}
    if system:
        value["system"] = system
    return {"coding": [value]}


def clinical_fields(ref, kind, index, ordinal, day):
    start = f"{day}T09:00:00Z"
    if kind == "MedicationStatement":
        code = ("A10BA02", "C09AA03", "J01CA04", "J01FA10", "J01XE01")[ordinal]
        status = ("completed", "completed", "completed", "active", "stopped")[ordinal]
        period = {"start": start}
        if status != "active":
            period["end"] = f"{day + timedelta(days=6)}T09:00:00Z"
        return {"medicationCodeableConcept": coding(code, ref.ATC_SYS),
                "status": status, "effectivePeriod": period}

    if kind in ("Condition", "AllergyIntolerance"):
        if kind == "Condition":
            code = f"LC-COND-{1 + ordinal % 4:03d}"
            status = ("active", "resolved", "inactive", "remission", "recurrence")[ordinal]
            fields = {"onsetDateTime": start}
        else:
            code = f"LC-ALG-{1 + ordinal % 3:03d}"
            status = ("active", "inactive", "resolved", "active", "active")[ordinal]
            fields = {}
        return {**fields, "code": coding(code, ref.LOCAL_SYS),
                "clinicalStatus": coding(status), "verificationStatus": coding("confirmed")}

    symptom_count = 2 + index % 2
    if ordinal < symptom_count:
        code = f"LC-SYM-{1 + ordinal % 2:03d}"
        category = coding("symptom", ref.KIND_SYS)
        value, unit = (None, 2, 3)[ordinal], "score"
    else:
        exercise = ordinal - symptom_count
        code = f"LC-EXR-{1 + exercise:03d}"
        category = coding("activity", ref.OBS_CAT_SYS)
        value, unit = ((45, "min"), (3.2, "km"), (2500, "m"))[exercise]
    fields = {"code": coding(code, ref.LOCAL_SYS), "category": [category],
              "status": "final", "effectiveDateTime": start}
    if value is not None:
        fields["valueQuantity"] = {"value": value, "unit": unit}
    return fields


def bundle_for(index, ref):
    pid = f"ACC{index:03d}"
    resources = [{"resourceType": "Patient", "id": pid,
                  "birthDate": str(date(1970, 1, 1) + timedelta(days=index - 1))}]
    for slot in range(20):
        group, ordinal = divmod(slot, 5)
        kind = TYPES[group]
        offset = (20 * (index - 1) + slot) % 24
        years, month = divmod(11 + offset, 12)
        day = date(2024 + years, month + 1, 1)
        last = day.replace(day=calendar.monthrange(day.year, day.month)[1])
        owner = "patient" if kind == "AllergyIntolerance" else "subject"
        resources.append({
            "resourceType": kind, "id": f"{pid}-{TAGS[group]}-{ordinal + 1:02d}",
            owner: {"reference": f"Patient/{pid}"}, "meta": {"lastUpdated": f"{last}T12:00:00Z"},
            **clinical_fields(ref, kind, index, ordinal, day),
        })
    return {"resourceType": "Bundle", "type": "collection", "id": f"acc-{index:03d}",
            "entry": [{"resource": r, "fullUrl": f"urn:fixture:{r['resourceType']}/{r['id']}"}
                      for r in resources]}


def profile_row(bundle, ref, catalogue, path, data):
    resources = [e["resource"] for e in bundle["entry"]]
    pid = resources[0]["id"]
    errors = ref.validate_bundle(bundle)
    if errors:
        raise ValueError(f"{pid} failed reference validation: {errors}")
    graph = ref.map_bundle(bundle, pid)
    keys = []
    counts = dict.fromkeys(TYPES, 0)
    observations = {"symptom": 0, "exercise": 0}
    for resource in resources[1:]:
        kind, rid = resource["resourceType"], resource["id"]
        props = graph[ref.version_iri(f"{pid}/{rid}")]["props"]
        if (props["concept"][0][1] not in catalogue
                or props["subject"][0][1] != ref.patient_iri(pid)
                or props["sourceResource"][0][1] != f"{kind}/{rid}"):
            raise ValueError(f"Invalid mapped concept, subject or source for {rid}")
        counts[kind] += 1
        if kind == "Observation":
            observations[props["observationKind"][0][1]] += 1
        keys.append({"patientId": pid, "resourceType": kind, "resourceId": rid})
    patients = sum(r["resourceType"] == "Patient" for r in resources)
    return {**fingerprint(path, data), "patientId": pid, "resourceKeys": keys,
            "counts": {"Patient": patients, **counts, "observations": observations,
                       "clinical": len(keys), "entries": len(resources)}}


def storage_manifest():
    variants = []
    for index in range(20):
        tamper = index < 10
        ordinal = index % 10 + 1
        variants.append({
            "id": f"ST-X{index + 1:02d}", "source": f"V{ordinal:02d}", "sourceOrdinal": ordinal,
            "fault": ("Flip the low bit of the first ciphertext-body byte in a retrieval copy. "
                      "Preserve the original envelope and registered digest." if tamper else
                      "Return the original envelope and supply a known different test key at decryption."),
            "expectedStage": "digest-before-decryption" if tamper else "AES-GCM-authentication",
            "expectedDigestMatch": not tamper, "expectedDecryptCall": not tamper,
            "expectedPlaintextRelease": False, "expectedKeyDisclosure": False,
            "expectedSettlement": False, "testCase": "TC-STO-002", "objective": "O2",
        })
    return {"schemaVersion": SCHEMA, "generatorDesignVersion": DESIGN, "sourceRevision": REVISION,
            "datasetId": DATASET, "sourceSelection": {
                "prerequisite": "Successful O2 registration baseline and verified retrieval controls",
                "eligible": "Successfully registered O2 versions with non-empty ciphertext bodies",
                "ascendingSortKeys": ["patientId", "resourceType", "resourceId"], "takeFirst": 10,
                "reuse": "Restore the control after each variant. Record unavailable sources as blocked.",
            }, "variants": variants}


def scenarios(markdown):
    """Retain the pinned table's action and oracle verbatim, including subvariants."""
    rows = []
    for line in markdown.splitlines():
        if line.startswith("#### TC-"):
            case = line.split()[1]
        if re.match(r"^\| [CR]\d\d[ab]? \|", line):
            ident, action, expected = (cell.strip() for cell in line.strip("|").split("|"))
            row = {"id": ident, "source": CASES, "testCase": case,
                   "objective": "O3" if ident.startswith("C") else "O5",
                   "action": action, "expected": expected}
            if len(ident) == 4:
                row["parent"] = ident[:3]
            rows.append(row)
    primary = {f"C{i:02d}" for i in range(1, 28)} | {f"R{i:02d}" for i in range(1, 11)}
    parents = {"C15a": "C15", "C15b": "C15", "R04a": "R04", "R04b": "R04",
               "R09a": "R09", "R09b": "R09"}
    expected = primary | parents.keys()
    if len(rows) != len(expected) or {row["id"] for row in rows} != expected:
        raise ValueError("Consent or research scenario inventory differs from the fixture specification")
    for row in rows:
        if row.get("parent") != parents.get(row["id"]):
            raise ValueError(f"Incorrect parent for {row['id']}")
    return rows


def performance(queries):
    by_id = {q["id"]: q for q in queries}
    requests = []
    for index in range(100):
        cycle, position = divmod(index, len(PERF_SEQUENCE))
        q = by_id[PERF_SEQUENCE[position]]
        params = {"patient": q["patient"]}
        if "window" in q:
            params.update(zip(("windowStart", "windowEnd"), q["window"]))
        requests.append({"id": f"PERF-{index + 1:03d}", "ordinal": index + 1,
                         "cycle": cycle + 1, "position": position + 1, "template": q["template"],
                         "parameters": params, "grant": "P01-full-Treatment", "expectedFixture": q["id"],
                         "expectedOutcome": "authorised-content", "testCase": "TC-PERF-001",
                         "objective": "O4"})
    return requests


def dataset_totals(profiles):
    counts, observations = Counter(), Counter()
    for profile in profiles:
        counts.update({k: v for k, v in profile["counts"].items() if k != "observations"})
        observations.update(profile["counts"]["observations"])
    totals = {"bundles": len(profiles), **counts, "observations": dict(observations)}
    targets = {"bundles": 50, "Patient": 50, "clinical": 1000, "entries": 1050,
               **dict.fromkeys(TYPES, 250), "observations": {"symptom": 125, "exercise": 125}}
    if totals != targets:
        raise ValueError(f"Observed dataset totals differ from the fixture specification: {totals}")
    return totals


def expected_files():
    contents, sources = pinned_inputs()
    ref = reference_module(contents)
    catalogue = ref.catalogue_graph()
    profiles, files = [], {}
    for index in range(1, 51):
        bundle = bundle_for(index, ref)
        path = f"valid/acc{index:03d}.fhir.json"
        files[path] = encode(bundle)
        profiles.append(profile_row(bundle, ref, catalogue, path, files[path]))
    files[STORAGE] = encode(storage_manifest())
    negatives = []
    for row in json.loads(contents[NEGATIVES]):
        path = "semantic/fixtures/invalid/" + row["file"]
        negatives.append({**row, "path": path, "id": Path(path).stem, "source": NEGATIVES,
                          "testCase": "TC-IMP-002", "objective": "O1"})
    queries = [{**q, "source": QUERIES, "testCase": "TC-QRY-001", "objective": "O4"}
               for q in json.loads(contents[QUERIES])]
    files["manifest.json"] = encode({
        "datasetId": DATASET, "schemaVersion": SCHEMA, "generatorDesignVersion": DESIGN,
        "sourceRevision": REVISION, "sources": sources,
        "sourceBytes": "Hashes and lengths cover canonical blobs at sourceRevision. "
                       "Working-tree bytes and checkout line endings are independent of generation.",
        "outputBytes": "Exact UTF-8 bytes, sorted keys, two-space indentation, LF and one final LF.",
        "validationDate": ref.EVAL_DATE, "clinicalInterval": ["2024-12-01T00:00:00Z", CLOCK],
        "queryClock": CLOCK, "queryInterval": ["2025-12-01T00:00:00Z", CLOCK],
        "intervalConvention": "Inclusive start, exclusive end",
        "generationOrder": {"patients": "ACC001 through ACC050 ascending", "firstEntry": "Patient",
                            "clinicalTypes": TYPES, "typeOrdinals": "01 through 05 ascending",
                            "monthOffset": "(20 * (patientIndex - 1) + zeroBasedClinicalSlot) mod 24"},
        "totals": dataset_totals(profiles),
        "profiles": profiles, "storageNegatives": fingerprint(STORAGE, files[STORAGE]),
        "malformedInputs": negatives, "queryFixtures": queries,
        "scenarios": scenarios(contents[CASES].decode("utf-8")),
        "scenarioBaselines": {
            "TC-CON-001": {"patient": "P01", "recipient": "Clinician A", "purpose": "Treatment",
                           "requestedVersions": ["P01/ms04", "P01/ms05"], "excludedVersion": "P01/a01"},
            "TC-CON-002": {"owner": "P01", "recipient": "Clinician A", "purpose": "Treatment",
                           "grantVersions": ["P01/ms04", "P01/ms05"], "expiry": "T",
                           "observe": ["initial decision", "key access", "final decision",
                                       "confirmed anchor", "response"]},
            "TC-CON-003": {"owner": "P01", "state": "active Treatment grant",
                           "observe": ["caller", "grant state", "release state", "confirmed events"]},
            "TC-RES-001": {"patient": "P01", "recipient": "Researcher", "purpose": "Research",
                           "studyPurpose": "Synthetic medication-use study", "versions": ["P01/ms04"],
                           "allowedFields": ["medicationCodeableConcept", "effectivePeriod"],
                           "excludedIdentifierMarker": "SYNTHETIC-DIRECT-ID",
                           "feeTestCredits": 10, "projectionCase": "TC-RES-002",
                           "observe": ["escrow", "patient credit delta", "refund", "settlement events"]},
        },
        "performanceWorkload": performance(queries),
        "datasetCoverage": {"O1": ["TC-IMP-001", "TC-IMP-002", "TC-IMP-003"],
                            "O2": ["TC-STO-001", "TC-STO-002", "TC-SEC-001"],
                            "O6": ["TC-REP-001", "TC-REP-002"]},
        "integrationDependencies": [
            "Verify gateway resolution of relative Patient references alongside urn:fixture: fullUrls.",
            "Verify RDF-engine quantity datatypes. Reference Turtle emits whole numbers as integer "
            "literals while the Observation shape requires xsd:decimal.",
        ],
    })
    return files


def reject_link(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return
    if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError(f"Linked output paths are unsafe: {path}")


def destination(argument):
    path = Path(argument).expanduser()
    if os.name == "nt" and (path.drive.startswith("\\\\") or (path.drive and not path.root)):
        raise ValueError("Use a local output directory with an unambiguous drive path")
    if ".." in path.parts or (os.name == "nt" and any(
            os.path.isreserved(part) for part in path.parts if part != path.anchor)):
        raise ValueError("Use a direct output path without traversal or reserved names")
    path = path.absolute()
    for ancestor in (*reversed(path.parents), path):
        reject_link(ancestor)
    path = path.resolve()
    if (path == path.parent or path == Path.home() or path == Path.cwd()
            or path in ROOT.parents or ".git" in (p.lower() for p in path.parts)
            or (path.is_relative_to(ROOT) and path != ROOT / "acceptance/fixtures")):
        raise ValueError(f"Unsafe output location: {path}")
    return path


def verify(directory, expected):
    # Enumerate both levels explicitly to reject extra directories and special files.
    for folder, names in ((directory, {"manifest.json", STORAGE, "valid"}),
                          (directory / "valid", {Path(p).name for p in expected if p.startswith("valid/")})):
        reject_link(folder)
        found = {p.name for p in folder.iterdir()}
        if found != names:
            raise ValueError(f"Inventory mismatch in {folder}: missing {sorted(names - found)}, "
                             f"extra {sorted(found - names)}")
    for relative, data in expected.items():
        path = directory / relative
        reject_link(path)
        if not path.is_file() or path.stat().st_size != len(data) or path.read_bytes() != data:
            raise ValueError(f"File differs from pinned design: {relative}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--output-dir", required=True, help="directory for the 52 fixture files")
    parser.add_argument("--verify", action="store_true", help="verify existing files without writing")
    args = parser.parse_args()
    try:
        directory = destination(args.output_dir)
        files = expected_files()
        if not args.verify:
            directory = destination(args.output_dir)
            if directory.exists() and any(directory.iterdir()):
                raise ValueError(f"Generation requires an empty output directory: {directory}")
            directory.mkdir(exist_ok=True)
            (directory / "valid").mkdir()
            # Exclusive creation preserves existing files. Publish the main manifest last.
            for relative, data in files.items():
                with (directory / relative).open("xb") as file:
                    file.write(data)
        verify(directory, files)
        digest = hashlib.sha256((directory / "manifest.json").read_bytes()).hexdigest()
        print(f"Verified {len(files)} files. Detached manifest.json SHA-256: {digest}")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Fixture error: {error}\n")


if __name__ == "__main__":
    main()
