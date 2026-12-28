import gzip
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('qa_archive', Path(__file__).resolve().parents[2] / 'deploy/normalize-qa-image.py')
archive = importlib.util.module_from_spec(spec)
spec.loader.exec_module(archive)


class ImageArchiveTests(unittest.TestCase):
    def test_reuses_normalized_partial_archive_and_keeps_existing_progress(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            previous = root / 'previous'
            previous.mkdir()
            data = b'a' * 64 + b'.json' + b'\0' * 31 + b'partial data'
            (previous / 'qa-image.tar').write_bytes(data)
            destination = root / 'transfer'
            archive.seed_transfer(destination, root)
            self.assertEqual((destination / 'qa-image.tar').read_bytes(), data)
            (destination / 'qa-image.tar').write_bytes(b'newer progress')
            archive.seed_transfer(destination, root)
            self.assertEqual((destination / 'qa-image.tar').read_bytes(), b'newer progress')
            self.assertEqual((previous / 'qa-image.tar').read_bytes(), data)

    def test_rejects_transfer_directory_outside_qa_root(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaises(ValueError):
                archive.seed_transfer(root.parent / 'outside', root)

    def fixture(self, destination, compressed, invalid=False):
        layer = io.BytesIO()
        with tarfile.open(fileobj=layer, mode='w') as inner:
            entry = tarfile.TarInfo('app/example')
            entry.size = 3
            inner.addfile(entry, io.BytesIO(b'new'))
        data = layer.getvalue()
        config = json.dumps({'rootfs': {'diff_ids': ['sha256:' + ('0' * 64 if invalid else hashlib.sha256(data).hexdigest())]}}).encode()
        with tarfile.open(destination, 'w') as saved:
            for name, value in {
                'config.json': config,
                'blobs/layer': gzip.compress(data) if compressed else data,
                'manifest.json': json.dumps([{'Config': 'config.json', 'RepoTags': ['plankbevelen-blog-qa:example'], 'Layers': ['blobs/layer']}]).encode(),
            }.items():
                entry = tarfile.TarInfo(name)
                entry.size = len(value)
                saved.addfile(entry, io.BytesIO(value))
        return config, data

    def test_compressed_and_raw_layers_normalize_to_identical_loadable_archive(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            outputs = []
            for compressed in [False, True]:
                source, result = root / 'source.tar', root / f'{compressed}.tar'
                config, layer = self.fixture(source, compressed)
                archive.normalize(source, result)
                with tarfile.open(result) as saved:
                    manifest = json.load(saved.extractfile('manifest.json'))[0]
                    self.assertEqual(saved.extractfile(manifest['Config']).read(), config)
                    self.assertEqual(manifest['RepoTags'], ['plankbevelen-blog-qa:example'])
                    self.assertEqual(saved.extractfile(manifest['Layers'][0]).read(), layer)
                outputs.append(result.read_bytes())
            self.assertEqual(outputs[0], outputs[1])

    def test_rejects_corrupt_layer_and_overwriting_input(self):
        with tempfile.TemporaryDirectory() as directory:
            source, result = Path(directory) / 'source.tar', Path(directory) / 'result.tar'
            self.fixture(source, True, invalid=True)
            with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
                archive.normalize(source, result)
            self.assertFalse(Path(str(result) + '.layer').exists())
            with self.assertRaisesRegex(ValueError, 'must differ'):
                archive.normalize(source, source)
