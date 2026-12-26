import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('qa_registry', Path(__file__).resolve().parents[2] / 'deploy/pull-qa-image.py')
registry = importlib.util.module_from_spec(spec)
spec.loader.exec_module(registry)


class RegistryGuardTests(unittest.TestCase):
    def test_accepts_only_immutable_qa_digest(self):
        registry.validate_reference(registry.REGISTRY_REPOSITORY + '@sha256:' + 'a' * 64, 'b' * 40)

    def test_rejects_mutable_tags_other_registries_and_production_images(self):
        for reference in [registry.REGISTRY_REPOSITORY + ':latest',
                          registry.REGISTRY_REPOSITORY.removesuffix('-qa') + '@sha256:' + 'a' * 64,
                          'other.invalid/image@sha256:' + 'a' * 64,
                          registry.REGISTRY_REPOSITORY + '@sha256:not-a-digest']:
            with self.subTest(reference=reference), self.assertRaises(ValueError):
                registry.validate_reference(reference, 'b' * 40)

    def test_validates_revision_environment_version_and_platform(self):
        info = {'Architecture': 'amd64', 'Os': 'linux', 'Config': {'Labels': {
            'org.opencontainers.image.revision': 'b' * 40,
            'org.opencontainers.image.version': '0.2.0-rc.5',
            'io.plankbevelen.site-env': 'qa'}}}
        registry.validate_image(info, 'b' * 40, '0.2.0-rc.5')
        for key, value in [('Architecture', 'arm64'), ('Os', 'windows')]:
            modified = copy.deepcopy(info)
            modified[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                registry.validate_image(modified, 'b' * 40, '0.2.0-rc.5')
        for key, value in [('org.opencontainers.image.revision', 'c' * 40),
                           ('org.opencontainers.image.version', '0.2.0-rc.4'),
                           ('io.plankbevelen.site-env', 'production')]:
            modified = copy.deepcopy(info)
            modified['Config']['Labels'][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                registry.validate_image(modified, 'b' * 40, '0.2.0-rc.5')


if __name__ == '__main__':
    unittest.main()
