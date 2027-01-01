#!/usr/bin/env python3
"""Verify a Ligis payment-memory evidence pack without importing Ligis code.

Default input is the public production pack. Input may also be a local JSON
file or an explicit http(s) URL. The verifier checks the v0 schema invariants,
recomputes the canonical SHA-256 pack hash, and reports which chain artifacts
are present, pending or independently verified. A passing result means the
bundle is internally consistent; it does not by itself prove payment execution.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

SCHEMA = "ligis.payment-memory-evidence/v0"
DEFAULT_URL = "https://ligis.vercel.app/api/parano1d/evidence-pack"
TRUTHS = {
    "chain-verified",
    "hash-consistent",
    "operator-attested",
    "unverified",
    "unknown",
}
STATES = {"present", "pending", "not-applicable"}
HEX64 = re.compile(r"^[0-9a-f]{64}$")
CHAIN_ARTIFACT_PREFIX = "parano1d-"
DECISION_PATHS = (
    ("paid", "first"),
    ("paid", "unresolvedRetry"),
    ("paid", "afterSettlement"),
    ("failed", "first"),
    ("failed", "unresolvedRetry"),
    ("failed", "afterSettlement"),
)


class CanonicalError(ValueError):
    pass


def utf16_sort_key(value: str) -> bytes:
    return value.encode("utf-16-be", "surrogatepass")


def canonical(value: Any) -> str:
    """Serialize the JSON subset used by schema v0 in key-sorted form."""
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            raise CanonicalError(
                "schema v0 canonicalization supports integer numbers only"
            )
        return str(int(value))
    if isinstance(value, list):
        return "[" + ",".join(canonical(item) for item in value) + "]"
    if isinstance(value, dict):
        parts = []
        for key in sorted(value, key=utf16_sort_key):
            if not isinstance(key, str):
                raise CanonicalError("canonical object keys must be strings")
            parts.append(
                json.dumps(key, ensure_ascii=False, separators=(",", ":"))
                + ":"
                + canonical(value[key])
            )
        return "{" + ",".join(parts) + "}"
    raise CanonicalError(f"unsupported canonical value type: {type(value).__name__}")


def canonical_hash(bundle: dict[str, Any]) -> str:
    body = {key: value for key, value in bundle.items() if key != "packHash"}
    return hashlib.sha256(canonical(body).encode("utf-8")).hexdigest()


def fetch_url(url: str, timeout: float) -> str:
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "ligis-payment-memory-verifier/0",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read().decode("utf-8")


def load_input(source: str, timeout: float) -> tuple[str, str]:
    if source == "-":
        return sys.stdin.read(), "stdin"
    if source.startswith("https://") or source.startswith("http://"):
        return fetch_url(source, timeout), source
    path = Path(source)
    return path.read_text(encoding="utf-8"), str(path)


def nested(value: Any, path: tuple[str, ...]) -> Any:
    current = value
    for part in path:
        if not isinstance(current, dict):
            return None
        current = current.get(part)
    return current


def iso_time(value: str) -> bool:
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
        return True
    except ValueError:
        return False


def validate(bundle: Any) -> tuple[dict[str, Any], list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    details: dict[str, Any] = {}

    if not isinstance(bundle, dict):
        return details, ["top-level value is not a JSON object"], warnings

    required = [
        "schema",
        "generatedBy",
        "generatedAt",
        "status",
        "subject",
        "summary",
        "decisions",
        "totals",
        "artifacts",
        "truthLabels",
        "limitations",
        "packHash",
    ]
    for key in required:
        if key not in bundle:
            errors.append(f"missing required top-level key: {key}")

    if bundle.get("schema") != SCHEMA:
        errors.append(
            f"schema is {bundle.get('schema')!r}, expected {SCHEMA!r}"
        )

    pack_hash = bundle.get("packHash")
    if not isinstance(pack_hash, str) or not HEX64.fullmatch(pack_hash):
        errors.append("packHash is missing or is not lowercase sha256 hex")
        computed_hash = None
    else:
        try:
            computed_hash = canonical_hash(bundle)
            if computed_hash != pack_hash:
                errors.append(
                    f"packHash mismatch: published {pack_hash}, recomputed {computed_hash}"
                )
        except CanonicalError as exc:
            computed_hash = None
            errors.append(f"cannot recompute canonical pack hash: {exc}")

    truth_labels = bundle.get("truthLabels")
    if not isinstance(truth_labels, dict):
        errors.append("truthLabels is not an object")
    else:
        missing_truths = sorted(TRUTHS - set(truth_labels))
        if missing_truths:
            errors.append(
                "truthLabels missing definitions for: " + ", ".join(missing_truths)
            )

    artifacts = bundle.get("artifacts")
    artifact_rows: list[dict[str, str]] = []
    if not isinstance(artifacts, list) or not artifacts:
        errors.append("artifacts is missing, empty or not a list")
    else:
        ids: set[str] = set()
        for index, artifact in enumerate(artifacts):
            label = f"artifacts[{index}]"
            if not isinstance(artifact, dict):
                errors.append(f"{label} is not an object")
                continue
            artifact_id = artifact.get("id")
            truth = artifact.get("truth")
            state = artifact.get("state")
            for key in ("id", "title", "truth", "state", "summary"):
                if not isinstance(artifact.get(key), str) or not artifact.get(key):
                    errors.append(f"{label}.{key} is missing or not a non-empty string")
            if isinstance(artifact_id, str):
                if artifact_id in ids:
                    errors.append(f"duplicate artifact id: {artifact_id}")
                ids.add(artifact_id)
            if truth not in TRUTHS:
                errors.append(f"{label}.truth is not a defined truth label: {truth!r}")
            if state not in STATES:
                errors.append(f"{label}.state is invalid: {state!r}")
            if truth == "chain-verified" and state != "present":
                errors.append(
                    f"{label} claims chain-verified while state is {state!r}"
                )
            if all(isinstance(artifact.get(k), str) for k in ("id", "truth", "state")):
                artifact_rows.append(
                    {"id": artifact_id, "truth": truth, "state": state}
                )

    decisions = bundle.get("decisions")
    decision_times: list[str] = []
    evidence_hashes: list[str] = []
    verdicts: list[str] = []
    if not isinstance(decisions, dict):
        errors.append("decisions is not an object")
    else:
        for branch, name in DECISION_PATHS:
            decision = nested(decisions, (branch, name))
            label = f"decisions.{branch}.{name}"
            if not isinstance(decision, dict):
                errors.append(f"{label} is missing or not an object")
                continue
            for key in ("decisionId", "verdict", "reason", "evidenceHash", "at"):
                if not isinstance(decision.get(key), str) or not decision.get(key):
                    errors.append(f"{label}.{key} is missing or not a non-empty string")
            evidence_hash = decision.get("evidenceHash")
            if isinstance(evidence_hash, str):
                if not HEX64.fullmatch(evidence_hash):
                    errors.append(f"{label}.evidenceHash is not lowercase sha256 hex")
                else:
                    evidence_hashes.append(evidence_hash)
            if isinstance(decision.get("at"), str):
                if not iso_time(decision["at"]):
                    errors.append(f"{label}.at is not an ISO timestamp")
                decision_times.append(decision["at"])
            if isinstance(decision.get("verdict"), str):
                verdicts.append(decision["verdict"])

    generated_at = bundle.get("generatedAt")
    if not isinstance(generated_at, str) or not generated_at:
        errors.append("generatedAt is missing or not a non-empty string")
    elif not iso_time(generated_at):
        errors.append("generatedAt is not an ISO timestamp")
    elif decision_times and len(decision_times) == len(DECISION_PATHS):
        latest_decision = max(decision_times)
        if generated_at != latest_decision:
            errors.append(
                f"generatedAt {generated_at} does not equal the final deterministic decision time {latest_decision}"
            )

    chain_artifacts = [
        row for row in artifact_rows if row["id"].startswith(CHAIN_ARTIFACT_PREFIX)
    ]
    if bundle.get("status") == "fixture-only-no-chain-artifacts":
        for row in chain_artifacts:
            if row["state"] != "pending" or row["truth"] != "unknown":
                errors.append(
                    f"fixture-only pack has chain artifact {row['id']} as {row['state']}/{row['truth']}, expected pending/unknown"
                )
        warnings.append(
            "status is fixture-only: no funded Parano1d opening, call receipt, bypass outcome or recovery artifact is present"
        )

    if chain_artifacts and not any(
        row["truth"] == "chain-verified" for row in chain_artifacts
    ):
        warnings.append(
            "no Parano1d artifact is labeled chain-verified; treat payment execution as unproven"
        )
    if any(row["truth"] == "operator-attested" for row in artifact_rows):
        warnings.append(
            "operator-attested artifacts are reproducibility evidence, not independent chain facts"
        )
    warnings.append(
        "a matching packHash proves only that this bundle is internally unaltered under the v0 canonicalization"
    )

    truth_counts = Counter(row["truth"] for row in artifact_rows)
    state_counts = Counter(row["state"] for row in artifact_rows)
    details.update(
        {
            "schema": bundle.get("schema"),
            "status": bundle.get("status"),
            "generatedAt": generated_at,
            "packHash": pack_hash,
            "computedHash": computed_hash,
            "artifactCount": len(artifact_rows),
            "truthCounts": dict(sorted(truth_counts.items())),
            "stateCounts": dict(sorted(state_counts.items())),
            "chainArtifacts": chain_artifacts,
            "verdicts": verdicts,
            "decisionCount": len(verdicts),
            "evidenceHashCount": len(evidence_hashes),
        }
    )
    return details, errors, warnings


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Independently verify a Ligis payment-memory evidence pack.",
        epilog=(
            "Input may be omitted (production URL), a local JSON file, or an "
            "http(s) URL. Exit 0 means the v0 bundle is internally consistent; "
            "read the printed limits before treating any artifact as chain proof."
        ),
    )
    parser.add_argument(
        "input",
        nargs="?",
        default=DEFAULT_URL,
        help=f"pack JSON file, URL or '-' for stdin (default: {DEFAULT_URL})",
    )
    parser.add_argument(
        "--expect-hash",
        help="require the published packHash to equal this lowercase sha256 hex value",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=20.0,
        help="URL fetch timeout in seconds (default: 20)",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="emit a machine-readable verification report",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    try:
        raw, source_label = load_input(args.input, args.timeout)
    except (OSError, UnicodeDecodeError, urllib.error.URLError) as exc:
        print(f"error: cannot load evidence pack: {exc}", file=sys.stderr)
        return 2

    try:
        bundle = json.loads(raw)
    except json.JSONDecodeError as exc:
        print(f"error: input is not valid JSON: {exc}", file=sys.stderr)
        return 2

    details, errors, warnings = validate(bundle)
    if args.expect_hash:
        expected = args.expect_hash.lower()
        if not HEX64.fullmatch(expected):
            errors.append("--expect-hash is not lowercase sha256 hex")
        elif details.get("packHash") != expected:
            errors.append(
                f"published packHash {details.get('packHash')} does not equal expected {expected}"
            )

    ok = not errors
    report = {
        "ok": ok,
        "source": source_label,
        **details,
        "errors": errors,
        "warnings": warnings,
    }

    if args.json:
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        print("Ligis payment-memory evidence pack verification")
        print(f"source: {source_label}")
        print(f"schema: {details.get('schema')}")
        print(f"status: {details.get('status')}")
        print(f"packHash: {details.get('packHash')}")
        print(f"recomputed: {details.get('computedHash')}")
        print(f"artifacts: {details.get('artifactCount')}")
        print(f"truth counts: {json.dumps(details.get('truthCounts'), sort_keys=True)}")
        pending_chain = [
            row["id"]
            for row in details.get("chainArtifacts", [])
            if row.get("state") == "pending"
        ]
        print(
            "pending chain artifacts: "
            + (", ".join(pending_chain) if pending_chain else "none")
        )
        for error in errors:
            print(f"error: {error}")
        for warning in warnings:
            print(f"limit: {warning}")
        print("result: " + ("PASS" if ok else "FAIL"))

    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
