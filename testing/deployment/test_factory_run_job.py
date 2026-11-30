"""Manifest contract tests for `k8s/20-factory-run-job.yaml` (issue #118).

The concept-map gate persists the verified map onto the zivon-sources PVC
(subPath `syllabus`), seeded no-clobber from the image's baked syllabus by the
`seed-syllabus` initContainer. Cluster execution is founder-local (no cluster
in CI), so the ownership and seeding invariants that decide whether that write
can succeed at all are pinned here instead - the same class of check the CI
kube-linter/kubeconform job cannot make (they validate schema and security
settings, not cross-container ownership coherence).

Pinned (gotcha 17's rule: one uid per PVC for writer AND reader; the k8s/52
fsGroup precedent):

1. pod + both containers run as the same numeric uid 1000, non-root;
2. the pod securityContext carries fsGroup: 1000 (+ OnRootMismatch), so a
   root-owned provisioned PVC is group-writable for the seed and the factory;
3. the seed stays no-clobber (`cp -rn`) - an existing syllabus is never
   re-seeded/overwritten (the k8s/30 shell-seed pattern);
4. readOnlyRootFilesystem stays on both containers: all writes hit mounts;
5. the syllabus subPath is mounted at /app/sources/syllabus in the factory
   container (the tracked map path) and /target in the seed.
"""

from __future__ import annotations

import unittest
from pathlib import Path
from typing import Any

import yaml

from evals.config import EvalConfig

REPO_ROOT = Path(__file__).resolve().parents[2]
MANIFEST = REPO_ROOT / "k8s" / "20-factory-run-job.yaml"
EVAL_MANIFEST = REPO_ROOT / "k8s" / "52-eval-cronjob.yaml"
DOCKERFILE = REPO_ROOT / "Dockerfile"


def _load_manifest() -> dict[str, Any]:
    return yaml.safe_load(MANIFEST.read_text(encoding="utf-8"))


class FactoryRunJobOwnership(unittest.TestCase):
    """The seed and the factory must be able to write the PVC as one uid."""

    def setUp(self) -> None:
        self.manifest = _load_manifest()
        self.pod = self.manifest["spec"]["template"]["spec"]
        self.seed = next(
            c for c in self.pod["initContainers"] if c["name"] == "seed-syllabus"
        )
        self.factory = next(c for c in self.pod["containers"] if c["name"] == "factory")

    def test_seed_and_factory_share_the_writer_uid(self) -> None:
        pod_sc = self.pod["securityContext"]
        self.assertEqual(pod_sc["runAsUser"], 1000)
        self.assertTrue(pod_sc["runAsNonRoot"])
        self.assertEqual(self.seed["securityContext"]["runAsUser"], 1000)
        # the factory container inherits the pod uid (unset here, or 1000 if
        # ever pinned) - an explicit different uid would break the
        # one-uid-per-PVC rule, gotcha 17
        factory_uid = self.factory["securityContext"].get("runAsUser", 1000)
        self.assertEqual(factory_uid, 1000)

    def test_pod_carries_fs_group_for_the_pvc_writes(self) -> None:
        # issue #118 review follow-up (major): a provisioned PVC is typically
        # root-owned; without fsGroup the uid-1000 seed/factory cannot write
        # the syllabus subPath (the k8s/52 evals CronJob sets the same group).
        sc = self.pod["securityContext"]
        self.assertEqual(sc.get("fsGroup"), 1000)
        self.assertEqual(sc.get("fsGroupChangePolicy"), "OnRootMismatch")

    def test_seed_stays_no_clobber(self) -> None:
        # a re-triggered run must never overwrite an existing syllabus (the
        # pipeline extends it at runtime; re-seeding would clobber edits)
        command = " ".join(self.seed["command"])
        self.assertIn("cp -rn", command)
        self.assertIn("/app/sources/syllabus/", command)
        self.assertIn("/target/", command)
        # the seed MUST run the same image as the factory container: a bump
        # that updates one and not the other would seed an outdated syllabus
        self.assertEqual(self.seed["image"], self.factory["image"])

    def test_containers_keep_read_only_root_filesystem(self) -> None:
        self.assertTrue(self.seed["securityContext"]["readOnlyRootFilesystem"])
        self.assertTrue(self.factory["securityContext"]["readOnlyRootFilesystem"])

    def test_syllabus_subpath_mounts(self) -> None:
        seed_mounts = {m["mountPath"]: m for m in self.seed["volumeMounts"]}
        self.assertEqual(seed_mounts["/target"]["subPath"], "syllabus")
        factory_mounts = {m["mountPath"]: m for m in self.factory["volumeMounts"]}
        self.assertEqual(factory_mounts["/app/sources/syllabus"]["subPath"], "syllabus")
        # both mount the SAME claim, or the seed would fill a volume the
        # factory never reads
        self.assertEqual(
            seed_mounts["/target"]["name"],
            factory_mounts["/app/sources/syllabus"]["name"],
        )


class FactoryImageVersion(unittest.TestCase):
    """The eval provenance default and deployed factory image cannot drift."""

    def test_scheduled_suite_includes_integration_and_deployment(self) -> None:
        manifest = yaml.safe_load(
            (REPO_ROOT / "k8s" / "50-test-cronjob.yaml").read_text(encoding="utf-8")
        )
        command = manifest["spec"]["jobTemplate"]["spec"]["template"]["spec"][
            "containers"
        ][0]["command"][-1]
        self.assertIn("testing/content_factory/integration", command)
        self.assertIn("testing/deployment", command)

    def test_eval_default_matches_factory_eval_images_and_dockerfile(self) -> None:
        tag = EvalConfig.from_env({}).factory_image_tag
        factory_doc = _load_manifest()
        factory_pod = factory_doc["spec"]["template"]["spec"]
        factory = next(c for c in factory_pod["containers"] if c["name"] == "factory")
        seed = next(
            c for c in factory_pod["initContainers"] if c["name"] == "seed-syllabus"
        )
        eval_doc = yaml.safe_load(EVAL_MANIFEST.read_text(encoding="utf-8"))
        eval_pod = eval_doc["spec"]["jobTemplate"]["spec"]["template"]["spec"]
        evals = next(c for c in eval_pod["containers"] if c["name"] == "evals")
        env = {item["name"]: item.get("value") for item in evals.get("env", [])}

        self.assertEqual(factory["image"], f"zivon-factory:{tag}")
        self.assertEqual(seed["image"], factory["image"])
        self.assertEqual(evals["image"], factory["image"])
        self.assertEqual(env.get("ZIVON_FACTORY_IMAGE_TAG"), tag)
        self.assertIn(f"zivon-factory:{tag}", DOCKERFILE.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
