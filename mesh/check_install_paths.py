"""Conservative path preflight for the unprivileged Linux monitor installer."""
import os
from pathlib import Path
import stat
import sys


def check_directory(path):
    path = Path(path)
    if not path.is_absolute() or '..' in path.parts:
        raise ValueError('Expected an absolute path without parent traversal')
    uid = os.getuid()
    for part in (*reversed(path.parents), path):
        try:
            info = part.lstat()
        except FileNotFoundError:
            continue
        if not stat.S_ISDIR(info.st_mode) or info.st_uid not in (0, uid):
            raise ValueError('Untrusted directory component')
        sticky_root = info.st_uid == 0 and bool(info.st_mode & stat.S_ISVTX)
        if info.st_mode & 0o022 and not sticky_root:
            raise ValueError('Writable directory component')
        if part == path and (info.st_uid != uid or info.st_mode & 0o022):
            raise ValueError('Managed directory must be user-owned and not shared-writable')


def check_file(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return
    if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
            or info.st_nlink != 1 or info.st_mode & 0o022):
        raise ValueError('Unsafe existing managed file')


def main():
    try:
        data, config = map(Path, sys.argv[1:])
        for directory, name in ((data, 'dm-private-mesh-host'),
                                (config, 'com.dm.private_mesh.json')):
            check_directory(directory)
            check_file(directory / name)
    except (ValueError, OSError) as exc:
        print(f'Unsafe monitor installation paths: {exc}', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
