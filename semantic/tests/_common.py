"""Shared helpers for the semantic-module tests (no third-party dependencies)."""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import semref as S  # noqa: E402

PIDS = ("P01", "P02", "P03")


def load_bundle(pid):
    return json.loads((ROOT / "fixtures/valid" / f"{pid.lower()}.fhir.json").read_text())


def build_dataset():
    """Return (graph_all, labels, catalogue) for P01-P03. labels maps version IRI -> '<patient>/<resource id>'."""
    cat = S.catalogue_graph()
    graph_all, labels = {}, {}
    for pid in PIDS:
        b = load_bundle(pid)
        graph_all.update(S.map_bundle(b, pid))
        for e in b["entry"]:
            r = e["resource"]
            if r["resourceType"] != "Patient":
                labels[S.version_iri(f"{pid}/{r['id']}")] = f"{pid}/{r['id']}"
    return graph_all, labels, cat


def scoped(graph_all, allowed_labels):
    """Temporary dataset containing only the granted versions (mirrors the backend's scoped Jena dataset)."""
    allowed = {S.version_iri(l) for l in allowed_labels}
    return {k: v for k, v in graph_all.items() if "HealthRecordVersion" not in v["types"] or k in allowed}


def run(template, patient, window=(None, None), grant=None):
    graph_all, labels, cat = build_dataset()
    g = graph_all if grant is None else scoped(graph_all, grant)
    return [labels[i] for i in S.run_template(template, g, cat, patient, window[0], window[1])]
