"""Audit the exact committed Design 1.1 fixture set against its historical inputs."""

import argparse
import calendar
import hashlib
import json
import os
import stat
import subprocess
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from types import ModuleType

ROOT = Path(__file__).absolute().parents[2]
PINNED_REVISION = "d0dc690de38b7445f4922d64e9ab730006052e66"
GENERATOR_COMMIT = "c44eb96a5abb415cbc94d7411217e9981a09ae79"
DATASET_COMMIT = "ccaf8ce2faa9a9a69fb49c5825f78ab869a84e49"
DESIGN_DIGESTS = {
    "manifest.json": "d43fbf677d64215fd5f12159ab0a6ba71482c9d90ed72471ac8c0ad9ba6b0e46",
    "storage-negative-manifest.json": "960e3b56ac7bb9ad8b201d091a8e5c16f97e65f0af1746206ef41f53a105f41a",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def plain_path(path, *, directory=False):
    """Check every ancestor before opening a local regular file or directory."""
    path = Path(os.path.abspath(path))
    for part in (*reversed(path.parents), path):
        info = part.lstat()
        require(not stat.S_ISLNK(info.st_mode) and
                not (getattr(info, "st_file_attributes", 0) &
                     getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0)),
                f"Link or reparse point rejected: {part}")
    kind = stat.S_ISDIR if directory else stat.S_ISREG
    require(kind(info.st_mode), f"Expected a {'directory' if directory else 'regular file'}: {path}")
    return path


def read_file(path):
    return plain_path(path).read_bytes()


def git(root, *args):
    result = subprocess.run(
        ["git", "--no-replace-objects", "--no-lazy-fetch", "-C", str(root), *args],
        capture_output=True, check=False,
    )
    require(result.returncode == 0,
            f"Local Git command failed ({result.returncode}): {' '.join(args)}. "
            f"{result.stderr.decode('utf-8', errors='replace').strip()}")
    return result.stdout


def fixture_tree(directory):
    root = plain_path(directory, directory=True)
    children = {p.name: p for p in root.iterdir()}
    require(children.keys() == {"manifest.json", "storage-negative-manifest.json", "valid"},
            "Fixture root must contain only the two manifests and valid directory")
    valid = plain_path(children.pop("valid"), directory=True)
    files = {name: read_file(path) for name, path in children.items()}
    files.update({f"valid/{p.name}": read_file(p) for p in valid.iterdir()})
    return files


def load_reference(root):
    path = "semantic/tools/semref.py"
    ident = f"{PINNED_REVISION}:{path}"
    data = git(root, "cat-file", "blob", ident)
    oid = git(root, "rev-parse", "--verify", ident).decode("ascii").strip()
    require(blob_oid(data) == oid, "Historical semantic reference blob hash mismatch")
    mod = ModuleType("careconsent_pinned_semref")
    exec(compile(data, path, "exec"), mod.__dict__)
    return mod


def blob_oid(data):
    header = f"blob {len(data)}\0".encode("ascii")
    return hashlib.sha1(header + data).hexdigest()


def audit(root, directory):
    """Validate semantics and manifest structure independently of the generator."""
    rev = PINNED_REVISION
    ref = load_reference(root)

    def blob(path):
        return git(root, "cat-file", "blob", f"{rev}:{path}")

    kinds = ["Condition", "MedicationStatement", "AllergyIntolerance", "Observation"]
    names = [f"valid/acc{i:03}.fhir.json" for i in range(1, 51)]
    wanted = set(names) | {"manifest.json", "storage-negative-manifest.json"}
    queries = json.loads(blob("semantic/queries/fixtures/query-fixtures.json"))
    invalid = json.loads(blob("semantic/fixtures/invalid/manifest.json"))
    case_text = blob("docs/test-cases.md").decode()
    legacy = set()
    for i in range(1, 4):
        for entry in json.loads(blob(f"semantic/fixtures/valid/p{i:02}.fhir.json"))["entry"]:
            legacy.add(entry["resource"]["id"])
    tree = fixture_tree(directory)
    require(tree.keys() == wanted, "Expected the exact 52-file Design 1.1 inventory")
    for path, data in sorted(tree.items()):
        canonical = (json.dumps(json.loads(data), sort_keys=True, ensure_ascii=False,
                                indent=2, allow_nan=False) + "\n").encode("utf-8")
        require(data == canonical, f"Non-canonical UTF-8 or line endings: {path}")
        historical = git(root, "cat-file", "blob", f"{DATASET_COMMIT}:acceptance/fixtures/{path}")
        require(len(data) == len(historical) and digest(data) == digest(historical),
                f"File differs in length or SHA-256 from committed dataset: {path}")

    for path, expected in DESIGN_DIGESTS.items():
        require(digest(tree[path]) == expected, f"Unexpected Design 1.1 manifest digest: {path}")
    m = json.loads(tree["manifest.json"])
    require([r["path"] for r in m["profiles"]] == names, 'Check failed: [r["path"] for r in m["profiles"]] == names')
    require(m["sourceRevision"] == rev and m["schemaVersion"] == "1.0" and m["generatorDesignVersion"] == "1.1", 'Check failed: m["sourceRevision"] == rev and m["schemaVersion"] == "1.0" and m["generatorDesignVersion"] == "1.1"')
    require(m["validationDate"] == ref.EVAL_DATE and m["clinicalInterval"] == [
        "2024-12-01T00:00:00Z", "2026-12-01T00:00:00Z"], 'Check failed: m["validationDate"] == ref.EVAL_DATE and m["clinicalInterval"] == [ "2024-12-01T00:00:00Z", "2026...')
    require(m["generationOrder"]["clinicalTypes"] == kinds, 'Check failed: m["generationOrder"]["clinicalTypes"] == kinds')
    require(m["queryClock"] == "2026-12-01T00:00:00Z" and m["queryInterval"] == queries[0]["window"], 'Check failed: m["queryClock"] == "2026-12-01T00:00:00Z" and m["queryInterval"] == queries[0]["window"]')
    source_paths = git(root, "ls-tree", "-r", "--name-only", rev, "--",
        "semantic", "docs/test-cases.md", "docs/requirements.md", "docs/acceptance-test-plan.md",
        "docs/acceptance-test-fixtures.md",
        "proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json").decode().splitlines()
    require([r["path"] for r in m["sources"]] == source_paths, 'Check failed: [r["path"] for r in m["sources"]] == source_paths')
    for source in m["sources"]:
        data = blob(source["path"])
        require(len(data) == source["bytes"] and digest(data) == source["sha256"], 'Check failed: len(data) == source["bytes"] and digest(data) == source["sha256"]')
        require(blob_oid(data) == source["gitBlob"], 'Check failed: blob_oid(data) == source["gitBlob"]')

    ids, iris, dates, all_counts, observations = set(), set(), set(), Counter(), Counter()
    catalogue = ref.catalogue_graph()
    for i, row in enumerate(m["profiles"], 1):
        pid = f"ACC{i:03}"
        raw = tree[row["path"]]
        require(row["patientId"] == pid and row["bytes"] == len(raw) and row["sha256"] == digest(raw), 'Check failed: row["patientId"] == pid and row["bytes"] == len(raw) and row["sha256"] == digest(raw)')
        b = json.loads(raw)
        entries = b["entry"]
        require((b["resourceType"], b["type"], b["id"], len(entries)) == ("Bundle", "collection", f"acc-{i:03}", 21), 'Check failed: (b["resourceType"], b["type"], b["id"], len(entries)) == ("Bundle", "collection", f"acc-{i:03}", 21)')
        require(entries[0]["resource"] == {"id": pid, "resourceType": "Patient",
                                         "birthDate": str(date(1970, 1, 1) + timedelta(days=i-1))}, 'Check failed: entries[0]["resource"] == {"id": pid, "resourceType": "Patient", "birthDate": str(date(1970, 1, 1...')
        require(entries[0]["fullUrl"] == f"urn:fixture:Patient/{pid}" and pid not in ids, 'Check failed: entries[0]["fullUrl"] == f"urn:fixture:Patient/{pid}" and pid not in ids')
        ids.add(pid)
        require(ref.validate_bundle(b) == [], 'Check failed: ref.validate_bundle(b) == []')
        graph = ref.map_bundle(b, pid)
        require(len(graph) == 21 and ref.patient_iri(pid) in graph, 'Check failed: len(graph) == 21 and ref.patient_iri(pid) in graph')
        keys, counts, obs = [], Counter(), Counter()
        for slot, entry in enumerate(entries[1:]):
            r = entry["resource"]
            group, j = divmod(slot, 5)
            rt = kinds[group]
            rid = f"{pid}-{['cond','med','allergy','obs'][group]}-{j+1:02}"
            require(r["id"] == rid and r["resourceType"] == rt and rid not in ids, 'Check failed: r["id"] == rid and r["resourceType"] == rt and rid not in ids')
            require(entry["fullUrl"] == f"urn:fixture:{rt}/{rid}", 'Check failed: entry["fullUrl"] == f"urn:fixture:{rt}/{rid}"')
            ids.add(rid)
            keys.append(dict(patientId=pid, resourceType=rt, resourceId=rid))
            require(r["patient" if rt == "AllergyIntolerance" else "subject"] == {"reference": f"Patient/{pid}"}, 'Check failed: r["patient" if rt == "AllergyIntolerance" else "subject"] == {"reference": f"Patient/{pid}"}')
            counts[rt] += 1
            offset = (20 * (i-1) + slot) % 24
            month = (12 + offset - 1) % 12 + 1
            year = 2024 + (11 + offset) // 12
            event = date(year, month, 1)
            dates.add((year, month))
            start = str(event) + "T09:00:00Z"
            last = date(year, month, calendar.monthrange(year, month)[1])
            require(r["meta"]["lastUpdated"] == str(last) + "T12:00:00Z", 'Check failed: r["meta"]["lastUpdated"] == str(last) + "T12:00:00Z"')
            version = ref.version_iri(pid + "/" + rid)
            require(version not in iris, 'Check failed: version not in iris')
            iris.add(version)
            node = graph[version]["props"]
            require(node["sourceResource"][0][1] == rt + "/" + rid and node["subject"][0][1] == ref.patient_iri(pid), 'Check failed: node["sourceResource"][0][1] == rt + "/" + rid and node["subject"][0][1] == ref.patient_iri(pid)')
            require(node["concept"][0][1] in catalogue and node["recordedAt"][0][1] == r["meta"]["lastUpdated"], 'Check failed: node["concept"][0][1] in catalogue and node["recordedAt"][0][1] == r["meta"]["lastUpdated"]')
            if rt in ("Condition", "AllergyIntolerance"):
                require(r["verificationStatus"]["coding"][0]["code"] == "confirmed", 'Check failed: r["verificationStatus"]["coding"][0]["code"] == "confirmed"')
                statuses = ("active resolved inactive remission recurrence" if group == 0 else "active inactive resolved active active").split()
                require(r["clinicalStatus"]["coding"][0]["code"] == statuses[j], 'Check failed: r["clinicalStatus"]["coding"][0]["code"] == statuses[j]')
                if group == 0:
                    code = "LC-COND-00" + "12341"[j]
                    require(r["onsetDateTime"] == start, 'Check failed: r["onsetDateTime"] == start')
                else:
                    code = "LC-ALG-00" + "12312"[j]
            elif rt == "MedicationStatement":
                code = "A10BA02 C09AA03 J01CA04 J01FA10 J01XE01".split()[j]
                require(r["status"] == "completed completed completed active stopped".split()[j], 'Check failed: r["status"] == "completed completed completed active stopped".split()[j]')
                period = {"start": start}
                if j != 3:
                    period["end"] = str(event + timedelta(days=6)) + "T09:00:00Z"
                require(r["effectivePeriod"] == period, 'Check failed: r["effectivePeriod"] == period')
            else:
                require(r["status"] == "final" and r["effectiveDateTime"] == start, 'Check failed: r["status"] == "final" and r["effectiveDateTime"] == start')
                symptom = 3 if i % 2 else 2
                if j < symptom:
                    code = "LC-SYM-00" + "121"[j]
                    category, system, value, unit, kind = "symptom", ref.KIND_SYS, [None,2,3][j], "score", "symptom"
                else:
                    n = j - symptom
                    code = "LC-EXR-00" + "123"[n]
                    category, system, value, unit, kind = "activity", ref.OBS_CAT_SYS, [45,3.2,2500][n], ["min","km","m"][n], "exercise"
                require(r["category"][0]["coding"][0] == {"system": system, "code": category}, 'Check failed: r["category"][0]["coding"][0] == {"system": system, "code": category}')
                require(node["observationKind"][0][1] == kind, 'Check failed: node["observationKind"][0][1] == kind')
                obs[kind] += 1
                if value is None:
                    require("valueQuantity" not in r, 'Check failed: "valueQuantity" not in r')
                else:
                    require(r["valueQuantity"] == {"value": value, "unit": unit}, 'Check failed: r["valueQuantity"] == {"value": value, "unit": unit}')
            concept = r["medicationCodeableConcept" if group == 1 else "code"]["coding"][0]
            require(concept == {"system": ref.ATC_SYS if group == 1 else ref.LOCAL_SYS, "code": code}, 'Check failed: concept == {"system": ref.ATC_SYS if group == 1 else ref.LOCAL_SYS, "code": code}')
        require(row["resourceKeys"] == keys, 'Check failed: row["resourceKeys"] == keys')
        require(counts == dict.fromkeys(kinds, 5), 'Check failed: counts == dict.fromkeys(kinds, 5)')
        require(row["counts"] == {"Patient": 1, **counts, "entries": 21, "clinical": 20, "observations": obs}, 'Check failed: row["counts"] == {"Patient": 1, **counts, "entries": 21, "clinical": 20, "observations": obs}')
        all_counts.update(counts)
        observations.update(obs)
    require(len(ids) == 1050 and not ids & legacy and len(iris) == 1000, 'Check failed: len(ids) == 1050 and not ids & legacy and len(iris) == 1000')
    require(len(dates) == 24 and min(dates) == (2024,12) and max(dates) == (2026,11), 'Check failed: len(dates) == 24 and min(dates) == (2024,12) and max(dates) == (2026,11)')
    require(all_counts == dict.fromkeys(kinds, 250) and observations == {"exercise": 125, "symptom": 125}, 'Check failed: all_counts == dict.fromkeys(kinds, 250) and observations == {"exercise": 125, "symptom": 125}')
    require(m["totals"] == {"bundles": 50, "Patient": 50, "clinical": 1000, "entries": 1050,
                           **all_counts, "observations": observations}, 'Check failed: m["totals"] == {"bundles": 50, "Patient": 50, "clinical": 1000, "entries": 1050, **all_counts, "o...')
    require(m["sourceBytes"] == ("Hashes and lengths cover canonical blobs at sourceRevision. "
                                "Working-tree bytes and checkout line endings are independent of generation."), 'Check failed: m["sourceBytes"] == ("Hashes and lengths cover canonical blobs at sourceRevision. " "Working-tree...')
    require(m["scenarioBaselines"]["TC-RES-001"] == {
        "patient":"P01", "recipient":"Researcher", "purpose":"Research", "versions":["P01/ms04"],
        "studyPurpose":"Synthetic medication-use study",
        "allowedFields":["medicationCodeableConcept","effectivePeriod"],
        "excludedIdentifierMarker":"SYNTHETIC-DIRECT-ID", "feeTestCredits":10,
        "projectionCase":"TC-RES-002", "observe":["escrow","patient credit delta","refund","settlement events"]}, 'Check failed: m["scenarioBaselines"]["TC-RES-001"] == { "patient":"P01", "recipient":"Researcher", "purpose":"R...')
    require(m["integrationDependencies"] == [
        "Verify gateway resolution of relative Patient references alongside urn:fixture: fullUrls.",
        "Verify RDF-engine quantity datatypes. Reference Turtle emits whole numbers as integer literals while the Observation shape requires xsd:decimal."], 'Check failed: m["integrationDependencies"] == [ "Verify gateway resolution of relative Patient references along...')
    sn = m["storageNegatives"]
    require(sn["path"] == "storage-negative-manifest.json", "Unexpected storage-negative manifest path")
    storage = json.loads(tree[sn["path"]])
    require(sn["bytes"] == len(tree[sn["path"]]) and sn["sha256"] == digest(tree[sn["path"]]), 'Check failed: sn["bytes"] == len(tree[sn["path"]]) and sn["sha256"] == digest(tree[sn["path"]])')
    require(storage["sourceRevision"] == rev and storage["datasetId"] == m["datasetId"], 'Check failed: storage["sourceRevision"] == rev and storage["datasetId"] == m["datasetId"]')
    require(storage["sourceSelection"]["ascendingSortKeys"] == ["patientId","resourceType","resourceId"], 'Check failed: storage["sourceSelection"]["ascendingSortKeys"] == ["patientId","resourceType","resourceId"]')
    require(storage["sourceSelection"]["takeFirst"] == 10, 'Check failed: storage["sourceSelection"]["takeFirst"] == 10')
    require(storage["sourceSelection"]["prerequisite"] == "Successful O2 registration baseline and verified retrieval controls", 'Check failed: storage["sourceSelection"]["prerequisite"] == "Successful O2 registration baseline and verified r...')
    require(storage["sourceSelection"]["eligible"] == "Successfully registered O2 versions with non-empty ciphertext bodies", 'Check failed: storage["sourceSelection"]["eligible"] == "Successfully registered O2 versions with non-empty cip...')
    require(storage["sourceSelection"]["reuse"] == "Restore the control after each variant. Record unavailable sources as blocked.", 'Check failed: storage["sourceSelection"]["reuse"] == "Restore the control after each variant. Record unavailabl...')
    require(storage["generatorDesignVersion"] == "1.1" and storage["schemaVersion"] == "1.0", 'Check failed: storage["generatorDesignVersion"] == "1.1" and storage["schemaVersion"] == "1.0"')
    require(len(storage["variants"]) == 20, 'Check failed: len(storage["variants"]) == 20')
    for n, v in enumerate(storage["variants"]):
        require(v["id"] == f"ST-X{n+1:02}" and v["source"] == f"V{n%10+1:02}" and v["sourceOrdinal"] == n%10+1, 'Check failed: v["id"] == f"ST-X{n+1:02}" and v["source"] == f"V{n%10+1:02}" and v["sourceOrdinal"] == n%10+1')
        require(v["expectedStage"] == ("digest-before-decryption" if n<10 else "AES-GCM-authentication"), 'Check failed: v["expectedStage"] == ("digest-before-decryption" if n<10 else "AES-GCM-authentication")')
        require(v["expectedDigestMatch"] == v["expectedDecryptCall"] == (n>=10), 'Check failed: v["expectedDigestMatch"] == v["expectedDecryptCall"] == (n>=10)')
        require(all(v[k] is False for k in ("expectedPlaintextRelease","expectedKeyDisclosure","expectedSettlement")), 'Check failed: all(v[k] is False for k in ("expectedPlaintextRelease","expectedKeyDisclosure","expectedSettlemen...')
        require(v["testCase"] == "TC-STO-002" and v["objective"] == "O2", 'Check failed: v["testCase"] == "TC-STO-002" and v["objective"] == "O2"')
        require(v["fault"] == ("Flip the low bit of the first ciphertext-body byte in a retrieval copy. Preserve the original envelope and registered digest." if n < 10 else
                              "Return the original envelope and supply a known different test key at decryption."), 'Check failed: v["fault"] == ("Flip the low bit of the first ciphertext-body byte in a retrieval copy. Preserve ...')
    require(len(m["malformedInputs"]) == 20 and len(m["queryFixtures"]) == 10, 'Check failed: len(m["malformedInputs"]) == 20 and len(m["queryFixtures"]) == 10')
    for raw, row in zip(invalid, m["malformedInputs"]):
        require(all(row[k] == v for k,v in raw.items()), 'Check failed: all(row[k] == v for k,v in raw.items())')
        require(row["id"] == raw["file"][:-5] and row["testCase"] == "TC-IMP-002" and row["objective"] == "O1", 'Check failed: row["id"] == raw["file"][:-5] and row["testCase"] == "TC-IMP-002" and row["objective"] == "O1"')
        require(ref.validate_bundle(json.loads(blob(row["path"]))) == [(raw["expectedRule"], raw["expectedField"])], 'Check failed: ref.validate_bundle(json.loads(blob(row["path"]))) == [(raw["expectedRule"], raw["expectedField"])]')
    for q, row in zip(queries, m["queryFixtures"]):
        require(all(row[k] == v for k,v in q.items()) and (row["testCase"], row["objective"]) == ("TC-QRY-001","O4"), 'Check failed: all(row[k] == v for k,v in q.items()) and (row["testCase"], row["objective"]) == ("TC-QRY-001","O4")')
    seen = set()
    for row in m["scenarios"]:
        ident = row["id"]
        require(ident not in seen and f"| {ident} | {row['action']} | {row['expected']} |" in case_text, 'Check failed: ident not in seen and f"| {ident} | {row[\'action\']} | {row[\'expected\']} |" in case_text')
        seen.add(ident)
        require(row["source"] == "docs/test-cases.md", 'Check failed: row["source"] == "docs/test-cases.md"')
        require(row.get("parent") == (ident[:3] if len(ident) == 4 else None), 'Check failed: row.get("parent") == (ident[:3] if len(ident) == 4 else None)')
        if ident.startswith("C"):
            number = int(ident[1:3])
            case = 1 if number<=5 else 2 if number<=23 else 3
            require((row["testCase"],row["objective"]) == (f"TC-CON-{case:03d}","O3"), 'Check failed: (row["testCase"],row["objective"]) == (f"TC-CON-{case:03d}","O3")')
        else:
            require((row["testCase"],row["objective"]) == ("TC-RES-001","O5"), 'Check failed: (row["testCase"],row["objective"]) == ("TC-RES-001","O5")')
    require(seen == {f"C{i:02}" for i in range(1,28)} | {f"R{i:02}" for i in range(1,11)} | {"C15a","C15b","R04a","R04b","R09a","R09b"}, 'Check failed: seen == {f"C{i:02}" for i in range(1,28)} | {f"R{i:02}" for i in range(1,11)} | {"C15a","C15b","R...')
    require(len(m["performanceWorkload"]) == 100, 'Check failed: len(m["performanceWorkload"]) == 100')
    for n, p in enumerate(m["performanceWorkload"]):
        q = queries[[0,4,6,8,9][n%5]]
        require((p["id"],p["ordinal"],p["cycle"],p["position"]) == (f"PERF-{n+1:03}",n+1,n//5+1,n%5+1), 'Check failed: (p["id"],p["ordinal"],p["cycle"],p["position"]) == (f"PERF-{n+1:03}",n+1,n//5+1,n%5+1)')
        require((p["expectedFixture"],p["template"],p["testCase"],p["objective"]) == (q["id"],q["template"],"TC-PERF-001","O4"), 'Check failed: (p["expectedFixture"],p["template"],p["testCase"],p["objective"]) == (q["id"],q["template"],"TC-P...')
        params = {"patient": q["patient"]}
        if "window" in q:
            params.update(windowStart=q["window"][0],windowEnd=q["window"][1])
        require(p["parameters"] == params and p["grant"] == "P01-full-Treatment" and p["expectedOutcome"] == "authorised-content", 'Check failed: p["parameters"] == params and p["grant"] == "P01-full-Treatment" and p["expectedOutcome"] == "aut...')
    print(f"PASS {len(tree)} canonical files match dataset commit by path, bytes and SHA-256")
    print(f"PASS {len(source_paths)} pinned blobs, {len(m['profiles'])} bundles validated, "
          f"{len(iris)} clinical records mapped, {len(ids)} FHIR entries with unique resource IDs, "
          f"{len(dates)} months")
    print(f"PASS distribution {dict(all_counts)}, observations {dict(observations)}")
    print("PASS resource references, 20 malformed rule/field pairs, 10 pinned query oracles, "
          "43 consent/research scenarios, 20 storage-negative definitions and 100 ordered requests")
    print("Detached manifest SHA-256:", digest(tree["manifest.json"]))
    return tree


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT, help="Git checkout with pinned objects")
    parser.add_argument("--fixtures", type=Path, required=True, help="exact fixture directory to audit")
    parser.add_argument("--compare-to", type=Path, help="optional second fixture tree for byte comparison")
    args = parser.parse_args()
    try:
        root = plain_path(args.repo_root, directory=True)
        actual = audit(root, args.fixtures)
        if args.compare_to:
            require(actual == fixture_tree(args.compare_to), "Fixture trees differ in paths or bytes")
            print("PASS two fixture trees match byte for byte")
    except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
        parser.exit(1, f"Fixture audit failed: {exc}\n")


if __name__ == "__main__":
    main()
