#!/usr/bin/env python3
"""Convert Docker save archives to uncompressed layers for rsync delta reuse."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import sys
import tarfile


def seed_transfer(destination, root=Path('/var/backups/plankbevelen-qa-images')):
    destination, root = Path(destination), Path(root)
    if destination.is_symlink() or destination.resolve().parent != root.resolve():
        raise ValueError('Transfer directory must be directly inside the QA image directory')
    destination.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = destination / 'qa-image.tar'
    if target.is_symlink():
        raise ValueError('Transfer archive cannot be a symlink')
    if target.exists():
        return
    # A partial archive is only a byte-reuse source. Full SHA256 is checked
    # after rsync and before Docker loads anything.
    candidates = sorted(root.glob('*/qa-image.tar'), key=lambda path: path.stat().st_mtime, reverse=True)
    for candidate in candidates:
        if candidate.is_symlink() or not candidate.resolve().is_relative_to(root.resolve()):
            continue
        with candidate.open('rb') as stream:
            name = stream.read(100).split(b'\0', 1)[0]
        if not re.fullmatch(rb'[0-9a-f]{64}\.json', name):
            continue
        shutil.copyfile(candidate, target)
        target.chmod(0o600)
        print('Reusing normalized QA transfer bytes from ' + candidate.parent.name)
        return


def normalize(source, destination):
    source, destination = Path(source), Path(destination)
    if source.resolve() == destination.resolve():
        raise ValueError('Source and destination archives must differ')
    with tarfile.open(source, 'r:*') as saved, tarfile.open(destination, 'w') as result:
        manifests = json.load(saved.extractfile('manifest.json'))
        if len(manifests) != 1:
            raise ValueError('Expected one QA image in the archive')
        manifest = manifests[0]
        config = saved.extractfile(manifest['Config']).read()
        settings = json.loads(config)
        diff_ids = settings['rootfs']['diff_ids']
        if len(diff_ids) != len(manifest['Layers']):
            raise ValueError('Layer count does not match image configuration')

        def add_bytes(name, data):
            member = tarfile.TarInfo(name)
            member.size = len(data)
            member.mode = 0o600
            result.addfile(member, io.BytesIO(data))

        config_name = hashlib.sha256(config).hexdigest() + '.json'
        add_bytes(config_name, config)
        layers = []
        for index, (path, diff_id) in enumerate(zip(manifest['Layers'], diff_ids)):
            if not re.fullmatch(r'sha256:[0-9a-f]{64}', diff_id):
                raise ValueError('Invalid layer diff ID')
            # A temporary layer keeps memory bounded and supplies its tar size.
            temporary = destination.with_name(destination.name + '.layer')
            try:
                with saved.extractfile(path) as raw:
                    magic = raw.read(4)
                if magic == b'\x28\xb5\x2f\xfd':
                    raise ValueError('Zstandard image layers are not supported')
                with saved.extractfile(path) as raw, temporary.open('wb') as output:
                    stream = gzip.GzipFile(fileobj=raw) if magic[:2] == b'\x1f\x8b' else raw
                    digest = hashlib.sha256()
                    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                        digest.update(chunk)
                        output.write(chunk)
                if 'sha256:' + digest.hexdigest() != diff_id:
                    raise ValueError('Uncompressed image layer checksum mismatch')
                name = f'{index}/layer.tar'
                member = tarfile.TarInfo(name)
                member.size = temporary.stat().st_size
                member.mode = 0o600
                with temporary.open('rb') as stream:
                    result.addfile(member, stream)
                layers.append(name)
            finally:
                temporary.unlink(missing_ok=True)
        add_bytes('manifest.json', json.dumps([{
            'Config': config_name, 'RepoTags': manifest['RepoTags'], 'Layers': layers,
        }], separators=(',', ':')).encode())


if __name__ == '__main__':
    if sys.argv[1] == '--seed':
        seed_transfer(sys.argv[2])
    else:
        normalize(sys.argv[1], sys.argv[2])
