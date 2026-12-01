"""Run generator verification and fault tests using only disposable fixture copies."""
import argparse
import errno
import json
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory, gettempdir
from types import ModuleType
from unittest.mock import patch

sys.dont_write_bytecode = True
from audit_fixtures import (  # noqa: E402
    GENERATOR_COMMIT, ROOT, digest, fixture_tree, git, plain_path, read_file, require,
)

GENERATOR = "acceptance/tools/generate_fixtures.py"


def expect_child(root, tool, path, *, verify=False, expected=0, fragment=""):
    command = [sys.executable, "-B", "-X", "utf8", str(tool), "--output-dir", str(path)]
    if verify:
        command.append("--verify")
    result = subprocess.run(command, cwd=root, capture_output=True, encoding="utf-8")
    output = result.stdout.strip() + result.stderr.strip()
    require(result.returncode == expected and fragment in output,
            f"Unexpected generator result for {path.name} (exit {result.returncode}): {output}")
    print(f"  generator {'--verify' if verify else 'generation'} exit {result.returncode}: {output}")


def make_copy(root, name, files):
    case = root / name
    case.mkdir()
    (case / "valid").mkdir()
    for rel, data in files.items():
        with (case / rel).open("xb") as stream:
            stream.write(data)
    return case


def mutate(case, rel, transform):
    path = case / rel
    before = read_file(path)
    after = transform(before)
    require(before != after, f"Mutation did not change {rel}")
    path.write_bytes(after)
    return after


def link_checks(root, tool, work):
    for kind in ("symbolic link", "junction"):
        if kind == "junction" and os.name != "nt":
            print("NOT APPLICABLE Windows junction creation on this operating system")
            continue
        slug = kind.replace(" ", "-")
        target = work / f"{slug}-target"
        target.mkdir()
        link = work / slug
        try:
            if kind == "junction":
                import _winapi
                _winapi.CreateJunction(str(target), str(link))
            else:
                link.symlink_to(target, target_is_directory=True)
        except OSError as exc:
            if exc.errno in (errno.EACCES, errno.EPERM, errno.ENOSYS, errno.ENOTSUP) or \
                    getattr(exc, "winerror", None) in (1, 50, 1314):
                print(f"BLOCKED actual {kind} creation "
                      f"(errno={exc.errno}, WinError={getattr(exc, 'winerror', None)})")
                continue
            raise
        try:
            expect_child(root, tool, link / "unused", expected=1, fragment="Linked output paths")
            expect_child(root, tool, link, verify=True, expected=1, fragment="Linked output paths")
            require(not list(target.iterdir()), "Linked destination received output")
            print(f"PASS actual {kind} rejection for generation and verification")
        finally:
            # Remove only the link itself. Its target stays inside this disposable tree.
            if kind == "junction":
                link.rmdir()
            else:
                link.unlink()


def check_actual(root, tool, fixtures, work, expected):
    # The committed tree is consumed in read-only verification and ordinary byte reads.
    expect_child(root, tool, fixtures, verify=True, fragment="Verified 52 files.")
    a, b = work / "run-a", work / "run-b"
    for directory in (a, b):
        expect_child(root, tool, directory, fragment="Verified 52 files.")
        expect_child(root, tool, directory, verify=True, fragment="Verified 52 files.")
        require(fixture_tree(directory) == expected, "Fresh run differs from the permanent set")
    print("PASS two actual fresh runs match the permanent 52-file tree byte for byte")
    fixture = "valid/acc027.fhir.json"
    for name in ("modified", "missing", "extra", "overwrite", "consistent-tamper",
                 "main-manifest", "storage-manifest"):
        case = make_copy(work, name, expected)
        verify = name != "overwrite"
        if name in ("modified", "consistent-tamper"):
            data = mutate(case, fixture, lambda raw: raw.replace(b"ACC027", b"ACC028", 1))
            if name == "consistent-tamper":
                def rehash(raw):
                    manifest = json.loads(raw)
                    row = next(row for row in manifest["profiles"] if row["path"] == fixture)
                    row.update(sha256=digest(data), bytes=len(data))
                    return (json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2)
                            + "\n").encode("utf-8")
                mutate(case, "manifest.json", rehash)
            fragment = "File differs"
        elif name == "missing":
            (case / fixture).unlink()
            fragment = "missing ['acc027.fhir.json']"
        elif name == "extra":
            (case / "valid/user-note.txt").write_bytes(b"preserve me")
            fragment = "extra ['user-note.txt']"
        elif name == "overwrite":
            fragment = "requires an empty output directory"
        else:
            filename = "manifest.json" if name == "main-manifest" else "storage-negative-manifest.json"
            mutate(case, filename, lambda raw: raw.replace(b'"1.1"', b'"2.1"', 1))
            fragment = f"File differs from pinned design: {filename}"
        expect_child(root, tool, case, verify=verify, expected=1, fragment=fragment)
        if name == "overwrite":
            require(fixture_tree(case) == expected, "Rejected overwrite changed a file")
        if name == "extra":
            require(read_file(case / "valid/user-note.txt") == b"preserve me", "Extra file changed")
        print(f"PASS actual {name} rejection")
    expect_child(root, tool, a / ".." / "unused", expected=1, fragment="traversal")
    require(not (work / "unused").exists(), "Traversal attempt created an output")
    print("PASS actual traversal rejection")
    link_checks(root, tool, work)


def check_simulated(module, work, expected):
    original_git = module.pinned_git
    original_read = Path.read_bytes
    historical_source = original_git("cat-file", "blob", f"{module.REVISION}:{module.REFERENCE}")

    def require_historical_git(*args, **kwargs):
        require("HEAD" not in args and (args[0] != "ls-tree" or module.REVISION in args),
                "Simulation attempted to resolve moving inputs")
        return original_git(*args, **kwargs)

    for label, changed in (
        ("edited semantic source", historical_source + b"\n# local edit\n"),
        ("CRLF semantic checkout", historical_source.replace(b"\n", b"\r\n")),
        ("mixed semantic checkout", historical_source.replace(b"\n", b"\r\n", 1)),
    ):
        reads = []

        def overlay(path):
            if path == module.ROOT / module.REFERENCE:
                reads.append(path)
                return changed
            return original_read(path)

        with patch.object(Path, "read_bytes", overlay), \
                patch.object(module, "pinned_git", require_historical_git):
            require(module.expected_files() == expected and not reads,
                    f"Working-tree overlay changed results: {label}")
        print(f"PASS simulated {label} leaves all 52 expected files unchanged")

    def expect_input_fault(fragment):
        try:
            module.pinned_inputs()
        except ValueError as exc:
            require(fragment in str(exc), f"Wrong pinned-input failure: {exc}")
        else:
            raise ValueError(f"Pinned-input problem was accepted: {fragment}")
        print(f"PASS simulated {fragment}")

    with patch.object(module, "ROOT", work):
        expect_input_fault("Use a Git checkout")
    with patch.object(module, "REVISION", "0" * 40):
        expect_input_fault("Use a Git checkout")
    for missing in (True, False):
        def bad_blob(*args, data=None):
            response = original_git(*args, data=data)
            if args[0] != "cat-file":
                return response
            header, sep, payload = response.partition(b"\n")
            if missing:
                return header.split()[0] + b" missing\n"
            return header + sep + bytes([payload[0] ^ 1]) + payload[1:]

        with patch.object(module, "pinned_git", bad_blob):
            expect_input_fault("Missing pinned blob" if missing else "Invalid pinned Git blob")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT, help="Git checkout with pinned objects")
    parser.add_argument("--fixtures", type=Path, required=True, help="Design 1.1 fixture tree to compare")
    parser.add_argument("--temp-parent", type=Path, default=Path(gettempdir()),
                        help="regular directory outside the checkout for isolated test copies")
    args = parser.parse_args()
    try:
        root = plain_path(args.repo_root, directory=True)
        fixtures = plain_path(args.fixtures, directory=True)
        parent = plain_path(args.temp_parent, directory=True)
        require(not parent.is_relative_to(root), "Temporary test directory must be outside the checkout")
        tool = plain_path(root / GENERATOR)
        source = read_file(tool)
        require(source == git(root, "cat-file", "blob", f"{GENERATOR_COMMIT}:{GENERATOR}"),
                "Working generator differs from the pinned generator commit")
        module = ModuleType("careconsent_pinned_generator")
        module.__file__ = str(tool)
        exec(compile(source, GENERATOR, "exec"), module.__dict__)
        expected = fixture_tree(fixtures)
        require(len(expected) == 52, "Expected 52 fixture files")
        with TemporaryDirectory(prefix="careconsent-negative-", dir=parent) as directory:
            work = plain_path(directory, directory=True)
            check_actual(root, tool, fixtures, work, expected)
            check_simulated(module, work, expected)
        require(fixture_tree(fixtures) == expected, "Input fixture tree changed")
        print("PASS input fixture tree remained identical; platform limitations are listed above")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.exit(1, f"Negative verification failed: {exc}\n")


if __name__ == "__main__":
    main()
