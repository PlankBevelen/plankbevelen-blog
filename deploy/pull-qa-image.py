#!/usr/bin/env python3
"""Pull a verified QA image using a short-lived CI token."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import shutil
import subprocess
import tempfile

ROOT = Path('/var/www/plankbevelen-blog-qa')
REGISTRY_REPOSITORY = 'ghcr.io/plankbevelen/plankbevelen-blog-qa'
PRIVATE_CONFIG = Path('/var/backups/plankbevelen-qa-registry')
ARCHIVE_ROOT = Path('/var/backups/plankbevelen-qa-images')


def validate_archive(archive, checksum):
    if not re.fullmatch(r'[0-9a-f]{64}', checksum):
        raise ValueError('Missing QA archive SHA256')
    with archive.open('rb') as stream:
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != checksum:
        raise ValueError('QA archive checksum mismatch; running containers were not changed')


def validate_reference(reference, revision):
    if (not re.fullmatch(r'[0-9a-f]{40}', revision)
            or not re.fullmatch(re.escape(REGISTRY_REPOSITORY) + r'@sha256:[0-9a-f]{64}', reference)):
        raise ValueError('Require an immutable digest from this repository\'s QA registry')


def validate_image(info, revision, version):
    labels = info.get('Config', {}).get('Labels') or {}
    if (labels.get('org.opencontainers.image.revision') != revision
            or labels.get('io.plankbevelen.site-env') != 'qa'
            or labels.get('org.opencontainers.image.version') != version
            or info.get('Architecture') != 'amd64' or info.get('Os') != 'linux'):
        raise ValueError('QA image revision, environment, version or platform mismatch')


def interrupted(signum, frame):
    raise RuntimeError('QA image pull interrupted; running containers were not changed')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--image', required=True)
    parser.add_argument('--revision', required=True)
    parser.add_argument('--registry-user')
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--archive-sha256')
    parser.add_argument('--keep-archive', action='store_true')
    args = parser.parse_args()
    validate_reference(args.image, args.revision)
    if os.geteuid() != 0 or Path.cwd().resolve() != ROOT:
        raise ValueError('Run from the isolated QA checkout as root')
    actual = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    if actual != args.revision:
        raise ValueError('QA checkout does not match the built revision')
    subprocess.run(['git', 'merge-base', '--is-ancestor', args.revision, 'origin/qa'], check=True)
    memory = dict(line.split(':', 1) for line in Path('/proc/meminfo').read_text().splitlines())
    if int(memory['MemAvailable'].split()[0]) < 1048576:
        raise ValueError('At least 1GiB available memory is required before pulling QA')
    docker_root = subprocess.check_output(['docker', 'info', '--format', '{{.DockerRootDir}}'], text=True).strip()
    if shutil.disk_usage(docker_root).free < 5 * 1024 ** 3:
        raise ValueError('At least 5GiB free Docker disk space is required')
    if args.archive:
        archive = args.archive.resolve(strict=True)
        if not archive.is_relative_to(ARCHIVE_ROOT) or args.archive.is_symlink():
            raise ValueError('QA archive must be inside the isolated image directory')
        validate_archive(archive, args.archive_sha256 or '')
        subprocess.run(['docker', 'load', '--input', str(archive)], check=True, timeout=300)
        image = 'plankbevelen-blog-qa:' + args.revision[:12]
        info = json.loads(subprocess.check_output(['docker', 'image', 'inspect', image]))[0]
        version = json.loads((ROOT / 'package.json').read_text())['version']
        validate_image(info, args.revision, version)
        if not args.keep_archive:
            archive.unlink()
        print(f'QA archive image verified: v{version} ({args.revision})')
        return
    if not re.fullmatch(r'[A-Za-z0-9_-]+(?:\[bot\])?', args.registry_user or ''):
        raise ValueError('Invalid registry account')
    token = os.environ.pop('QA_REGISTRY_TOKEN', '')
    if not token or any(ord(char) < 32 for char in token):
        raise ValueError('Missing short-lived registry credential')
    os.umask(0o077)
    PRIVATE_CONFIG.mkdir(parents=True, mode=0o700, exist_ok=True)
    if PRIVATE_CONFIG.is_symlink():
        raise ValueError('Registry credential directory cannot be a symlink')
    directory = Path(tempfile.mkdtemp(prefix='job-', dir=PRIVATE_CONFIG))
    docker = ['docker', '--config', str(directory)]
    previous_handler = signal.signal(signal.SIGTERM, interrupted)
    try:
        # Only this private temporary config is used. Existing production Docker
        # credentials are untouched, and the token never appears in argv/logs.
        result = subprocess.run([*docker, 'login', 'ghcr.io', '--username', args.registry_user,
                                 '--password-stdin'], input=token + '\n', text=True, capture_output=True)
        if result.returncode:
            raise RuntimeError('Short-lived GHCR authentication failed')
        for attempt in range(2):
            try:
                subprocess.run([*docker, 'pull', args.image], check=True, timeout=480)
                break
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                if attempt == 1:
                    raise RuntimeError('QA registry pull failed; running containers were not changed') from None
        info = json.loads(subprocess.check_output(['docker', 'image', 'inspect', args.image]))[0]
        version = json.loads((ROOT / 'package.json').read_text())['version']
        validate_image(info, args.revision, version)
        image = 'plankbevelen-blog-qa:' + args.revision[:12]
        subprocess.run(['docker', 'tag', args.image, image], check=True)
        print(f'QA image verified: v{version} ({args.revision})')
    finally:
        if directory.parent == PRIVATE_CONFIG and not directory.is_symlink():
            shutil.rmtree(directory)
        signal.signal(signal.SIGTERM, previous_handler)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error))
