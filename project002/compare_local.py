"""Read-only comparison with an unpublished website worktree. No checkout or upload."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from build import ROOT, build

BASE='0cffbb3abd3d9433f2dfae4d666eee5771a4868c'


def git(folder,*args):
    return subprocess.check_output(['git','--no-optional-locks','-C',str(folder),*args])


def compare(folder,out,routes):
    folder=folder.resolve(strict=True)
    if folder==ROOT or Path(git(folder,'rev-parse','--show-toplevel').decode().strip()).resolve()!=folder:
        raise ValueError('Choose the root of a separate website checkout.')
    head=git(folder,'rev-parse','HEAD').decode().strip()
    ancestor=git(folder,'merge-base',BASE,'HEAD').decode().strip()
    # Only count other tracked and untracked paths. Never print private paths or diff bodies.
    changed=set(git(folder,'diff','--no-ext-diff','--no-textconv','--name-only','-z',ancestor,'--').split(b'\0'))-{b''}
    staged=set(git(folder,'diff','--cached','--name-only','-z','--').split(b'\0'))-{b''}
    untracked=set(git(folder,'ls-files','--others','--exclude-standard','-z').split(b'\0'))-{b''}
    summary={'head':head,'merge_base':ancestor,'matches_baseline_ancestry':ancestor==BASE,
             'tracked_changes_from_base':len(changed),'staged':len(staged),'untracked':len(untracked)}
    pages={'same':[],'different':[],'absent':[],'skipped':[]}
    for entry in routes:
        url=entry['route']
        path=Path(url.lstrip('/'))/'index.html'
        local=folder/path
        if local.resolve()!=local or (local.exists() and (not local.is_file() or local.stat().st_size>5000000)):
            category='skipped'
        elif not local.exists():
            category='absent'
        else:
            category='same' if hashlib.sha256(local.read_bytes()).digest()==hashlib.sha256((out/path).read_bytes()).digest() else 'different'
        pages[category].append(url)
    summary['route_counts']={k:len(v) for k,v in pages.items()}
    summary['different_public_routes']=pages['different']
    summary['skipped_public_routes']=pages['skipped']
    return summary


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('worktree',type=Path)
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        result=compare(parser.parse_args().worktree,out,build(out))
        print(json.dumps(result,indent=2))
        print('Review differences locally. Byte comparisons cannot decide which content to keep.')
