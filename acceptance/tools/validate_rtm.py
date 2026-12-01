"""Validate the Issue #8 RTM, requirement relationships and portable evidence links."""
import argparse
import json
import os
import re
import sys
from pathlib import Path, PurePosixPath, PureWindowsPath
from urllib.parse import unquote, urlsplit

sys.dont_write_bytecode = True
from audit_fixtures import ROOT, DESIGN_DIGESTS, digest, git, plain_path, read_file, require

BASELINE = "5a09921518fa477038368b67498f028b1e373f9c"
UPSTREAM_REPORT = "36f65be8ea49f937344515d055e1b4ebcb52ddcf"
MATRIX = "docs/requirements-traceability-matrix.md"
PROPOSAL = "proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json"
EVIDENCE_NAMES = ("generator-review-2026-12-01.txt", "permanent-dataset-2026-12-01.txt",
                  "rtm-validation-2026-12-02.txt")


def read(path):
    return read_file(path).decode("utf-8").replace("\r\n", "\n")


def count_links(root, matrix, body, evidence):
    local, external, evidence_links = 0, 0, set()
    for link in re.findall(r"\]\(([^)]+)\)", body):
        url = urlsplit(link)
        if url.scheme:
            match = re.fullmatch(r"/baranserin/SpecialTopicsProject_CareConsent/blob/([a-f0-9]{40})/(.+)", url.path)
            require(url.scheme == "https" and url.netloc == "github.com" and match is not None
                    and match[1] == UPSTREAM_REPORT, f"Unexpected upstream link: {link}")
            git(root, "cat-file", "-e", f"{match[1]}:{match[2]}")
            external += 1
            continue
        path = unquote(url.path)
        require(not url.netloc and not PurePosixPath(path).is_absolute()
                and not PureWindowsPath(path).drive and "\\" not in path,
                f"Non-portable link: {link}")
        target = Path(matrix.parent, path).absolute() if path else matrix
        # Normalize lexical parent components, then reject links along the resulting path.
        target = Path(os.path.abspath(target))
        require(target.is_relative_to(root), f"Link leaves the repository: {link}")
        plain_path(target, directory=path.endswith("/"))
        if url.fragment:
            slugs = {re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")
                     for title in re.findall(r"^#+ (.*)$", read(target), re.M)}
            require(unquote(url.fragment) in slugs, f"Broken heading link: {link}")
        if target.parent == evidence and target.name in EVIDENCE_NAMES:
            evidence_links.add(target.name)
        local += 1
    require(evidence_links == set(EVIDENCE_NAMES), "RTM must link to all three portable execution records")
    return local, external


def check_evidence(root, evidence, body):
    review, permanent = [read(evidence / filename) for filename in EVIDENCE_NAMES[:2]]
    require(all(x.startswith("SANITISED HISTORICAL EXECUTION RECORD") for x in (review, permanent)),
            "Historical records must identify their evidence class")
    require(sum(line.startswith("PASS ") for line in review.splitlines()) == 39
            and len(re.findall(r"^PASS N\d\d\.json -> ", review, re.M)) == 20
            and len(re.findall(r"^PASS QF\d\d T\d ", review, re.M)) == 10
            and "RESULT: ALL CHECKS PASSED" in review,
            "Historical semantic counts lack supporting assertions")
    require("BLOCKED: symlink creation: [WinError 1314]" in review
            and "run-a 52 parsed" in review and "run-b 52 parsed" in review,
            "Historical generator verification or blocked symlink result is missing")
    require("permanent 52 parsed" in permanent and "All 52 relative paths and file bytes match" in permanent,
            "Permanent fixture comparison is missing")
    files = {"acceptance/tools/generate_fixtures.py":
             "bbebc3588176d3e784c88e1617172094212eeb15b6e7bcd6cdde61ea70f83507",
             **{f"acceptance/fixtures/{name}": sha for name, sha in DESIGN_DIGESTS.items()}}
    for path, sha in files.items():
        require(digest(read_file(root / path)) == sha
                and all(sha in text for text in (body, review, permanent)),
                f"Artifact hash or attribution mismatch: {path}")


def validate(root, matrix, evidence):
    docs = root / "docs"
    s = read(matrix)
    proposal = json.loads(read(root / PROPOSAL))["proposal"]
    reqsrc=re.findall(r"^\| ((?:N?FR)-\d{2}) \| [^|]+ \|(.*)$", read(docs/"requirements.md"),re.M)
    usesrc=re.findall(r"^\| (UC-\d{2}) \| ([^|]+) \| [^|]+ \| ([^|]+) \|$", read(docs/"use-cases.md"),re.M)
    case_parts=re.split(r"^#### (TC-[A-Z]+-\d{3}) — ([^\n]+)\n",read(docs/"test-cases.md"),flags=re.M)
    objids=re.findall(r"^\| (O\d+) \|",read(docs/"acceptance-test-plan.md"),re.M)
    def rows(title, key):
        section=re.split(r"^#{2,3} ",s,flags=re.M)
        block=next(b for b in section if b.splitlines()[0]==title)
        pairs=[]
        for l in block.splitlines():
            if re.match(r"\| "+key+r" \|",l):
                cols=[c.strip() for c in l.strip("|").split("|")]
                pairs.append((cols[0],cols[1:]))
        require(len(dict(pairs))==len(pairs), 'Duplicate row in section')
        return dict(pairs)
    def seq(k,n): return [f"{k}{i}" for i in range(1,n+1)]
    def values(cell): return [] if cell=="—" else cell.split(", ")
    def ids(k, cell):return re.findall(k,cell)
    def eqsets(actual, expected):
        a=values(actual)
        require(len(a)==len(set(a)) and set(a)==set(expected), 'Check failed: len(a)==len(set(a)) and set(a)==set(expected) (see reported predicate)')
    r=rows("Primary requirements matrix",r"(?:N?FR)-\d{2}")
    u=rows("Use cases",r"UC-\d{2}")
    st=rows("User stories",r"S\d+")
    tc=rows("Detailed acceptance cases",r"TC-[A-Z]+-\d{3}")
    o=rows("Acceptance objectives",r"O\d+")
    scope=rows("Proposal scope areas",r"A\d+")
    epic=rows("Proposal epics",r"E\d+")
    dod=rows("Definition of Done",r"DoD\d+")
    require(list(r)==[k for k,_ in reqsrc]==[f"FR-{i:02}" for i in range(1,28)]+[f"NFR-{i:02}" for i in range(1,21)], 'Check failed: list(r)==[k for k,_ in reqsrc]==[f"FR-{i:02}" for i in range(1,28)]+[f"NFR-{i:02}" for i in range...')
    require(list(u)==[k for k,_,_ in usesrc]==[f"UC-{i:02}" for i in range(1,16)], 'Check failed: list(u)==[k for k,_,_ in usesrc]==[f"UC-{i:02}" for i in range(1,16)]')
    require(list(tc)==case_parts[1::3] and len(tc)==29, 'Check failed: list(tc)==case_parts[1::3] and len(tc)==29')
    for rows_,prefix,key,count in ((st,"S","stories",12),(o,"O","objectives",6),(scope,"A","areas",5),
                                  (epic,"E","epics",6),(dod,"DoD","dod",6)):
        require(len(proposal[key])==count and list(rows_)==seq(prefix,count), 'Check failed: len(proposal[key])==count and list(rows_)==seq(prefix,count)')
    require(objids==list(o), 'Check failed: objids==list(o)')
    tests={}
    for k,title,block in zip(case_parts[1::3],case_parts[2::3],case_parts[3::3],strict=True):
        tests[k]=[re.search(r"\*\*"+f+r"\.\*\* (.*)",block)[1] for f in
                  ("Related requirements","Related user stories","Related use cases","Acceptance objectives")]
        require(tc[k][0]==title, 'Check failed: tc[k][0]==title')
        for index, pat in enumerate((r"\b(?:N?FR)-\d+\b",r"\bS\d+\b",r"\bUC-\d+\b",r"\bO\d+\b"),1):
            eqsets(tc[k][index],ids(pat,tests[k][index-1]))
        require(values(tc[k][1]) and all(c in r for c in values(tc[k][1])), 'Check failed: values(tc[k][1]) and all(c in r for c in values(tc[k][1]))')
        require(all(c in st for c in values(tc[k][2])) and all(c in u for c in values(tc[k][3])), 'Check failed: all(c in st for c in values(tc[k][2])) and all(c in u for c in values(tc[k][3]))')
        require(all(c in o for c in values(tc[k][4])) and all(c in dod for c in values(tc[k][5])), 'Check failed: all(c in o for c in values(tc[k][4])) and all(c in dod for c in values(tc[k][5]))')
        require(tc[k][6] in ("Blocked","Not executed"), 'Check failed: tc[k][6] in ("Blocked","Not executed")')
    for k,stories in reqsrc:
        cols=r[k]
        require(len(cols)==12 and all(cols), 'Check failed: len(cols)==12 and all(cols)')
        for i, inv in ((1,scope),(2,epic),(3,st),(4,u),(5,o),(6,tc)):
            require(all(x in inv for x in values(cols[i])), 'Check failed: all(x in inv for x in values(cols[i])) (see reported predicate)')
        eqsets(cols[3],ids(r"\bS\d+\b",stories))
        eqsets(cols[6],[c for c,d in tc.items() if k in values(d[1])])
        require(values(cols[6]) and cols[10] in ("Blocked","Not executed") and len(cols[11])>=15, 'Check failed: values(cols[6]) and cols[10] in ("Blocked","Not executed") and len(cols[11])>=15')
    for k,v in st.items():
        require(v[1]==proposal["stories"][int(k[1:])-1]["epic"], 'Check failed: v[1]==proposal["stories"][int(k[1:])-1]["epic"]')
        eqsets(v[2],[q for q,d in r.items() if k in values(d[3])])
        eqsets(v[3],[q for q,d in u.items() if k in values(d[1])])
        eqsets(v[4],[q for q,d in tc.items() if k in values(d[2])])
    for k, title, stories in usesrc:
        v=u[k]
        require(v[0]==title.strip(), 'Check failed: v[0]==title.strip()')
        eqsets(v[1], ids(r"\bS\d+\b",stories))
        eqsets(v[2],[q for q,d in r.items() if k in values(d[4])])
        eqsets(v[3],[q for q,d in tc.items() if k in values(d[3])])
    for k,v in o.items():
        require(v[3].startswith("Blocked.") and len(v[3])>25, 'Check failed: v[3].startswith("Blocked.") and len(v[3])>25')
        eqsets(v[1],[q for q,d in r.items() if k in values(d[5])])
        eqsets(v[2],[q for q,d in tc.items() if k in values(d[4])])
    for k,v in scope.items():
        require(v[0]==proposal["areas"][int(k[1:])-1]["area"] and all(q in epic for q in values(v[1])), 'Check failed: v[0]==proposal["areas"][int(k[1:])-1]["area"] and all(q in epic for q in values(v[1]))')
        eqsets(v[2],[q for q,d in r.items() if k in values(d[1])])
    for k,v in epic.items():
        d=proposal["epics"][int(k[1:])-1]
        require((v[0],v[1])==(d["epic"],d["objective"]), 'Check failed: (v[0],v[1])==(d["epic"],d["objective"])')
        eqsets(v[2],[q for q,d in st.items() if d[1]==k])
        eqsets(v[3],[q for q,d in r.items() if k in values(d[2])])
    for k,v in dod.items():
        require(v[0]==proposal["dod"][int(k[3:])-1]["criterion"], 'Check failed: v[0]==proposal["dod"][int(k[3:])-1]["criterion"]')
        eqsets(v[1],[q for q,d in tc.items() if k in values(d[5])])
        require(v[1] and len(v[2])>25, 'Check failed: v[1] and len(v[2])>25')

    baseline = git(root, "cat-file", "blob", f"{BASELINE}:{MATRIX}").decode("utf-8")
    # The published edit is confined to evidence references outside all mapping tables.
    def mapping_rows(text):
        return [line for line in text.splitlines()
                if re.match(r"^\| (?:N?FR-\d\d|S\d+|UC-\d\d|TC-[A-Z]+-\d{3}|O\d+|A\d+|E\d+|DoD\d+) \|", line)]

    require(mapping_rows(s) == mapping_rows(baseline),
            "RTM mappings or acceptance statuses differ from the committed baseline")
    require(all(x in s for x in ("15 unsuccessful", "116/116", "WinError 1314", "second-member",
                                "decimal typing", "IA is pending across O1–O6")),
            "Required limitations or unresolved evidence issue missing")
    require(not re.search(r"(?i)\b(?:O[1-6]|integrated acceptance)\s+(?:has\s+|have\s+)?passed\b", s),
            "Unsupported acceptance claim")
    links, upstream = count_links(root, matrix, s, evidence)
    check_evidence(root, evidence, s)
    edges = sum(len(values(v[6])) for v in r.values())
    all_edges = sum(len(values(v[index])) for v in r.values() for index in range(1, 7))
    require(edges == 221 and all_edges == 685,
            f"Expected 221 test-case links and 685 explicit relationships, found {edges} and {all_edges}")
    print(f"PASS {len(r)} requirements (27 FR + 20 NFR), {len(st)} stories, {len(u)} use cases, "
          f"{len(tc)} test cases, {len(o)} objectives, {len(scope)} scope areas, "
          f"{len(epic)} epics and {len(dod)} Definition of Done criteria")
    print(f"PASS {edges} bidirectional requirement-to-test-case links; "
          f"{all_edges} explicit requirement relationships across six columns")
    print(f"PASS {links} portable local links, all three execution record links and "
          f"{upstream} pinned upstream paths checked using local Git")
    print("PASS unchanged mapping rows and acceptance statuses, historical evidence digests, "
          "and no integrated acceptance pass claims")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", default=ROOT, type=Path, help="checkout with baseline and upstream Git objects")
    parser.add_argument("--matrix", required=True, type=Path, help="RTM Markdown file to validate")
    parser.add_argument("--evidence-dir", required=True, type=Path, help="directory of portable execution records")
    args = parser.parse_args()
    try:
        root = plain_path(args.repo_root, directory=True)
        matrix = plain_path(args.matrix)
        evidence = plain_path(args.evidence_dir, directory=True)
        require(matrix.is_relative_to(root) and evidence.is_relative_to(root),
                "The RTM and evidence must be inside the selected repository")
        validate(root, matrix, evidence)
    except (OSError, ValueError, AttributeError, KeyError, IndexError, StopIteration, TypeError) as exc:
        parser.exit(1, f"RTM verification failed: {exc}\n")


if __name__ == "__main__":
    main()
