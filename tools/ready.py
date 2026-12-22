"""Make ready what the gate needs, then run one command: python3 tools/ready.py [--browser] <program> [arguments]

.agent/gate.toml puts it before the unit tests and the build. The check `gate` on a pull request is the toolkit's locked
workflow: it installs package-lock.json and requirements.txt and knows nothing of this repo's font bundle, which is
git-ignored. So: no bundle (public/fonts/gf/manifest.json, which the fetch writes last): fetch it from npm. --browser,
on GitHub Actions only: install the Chromium of the installed playwright when it is not there; on a person's machine
nothing is installed. Both there already: it only runs the command. The exit code is the command's, or that of the step
that failed; a failed fetch never goes on to the command."""
import os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, 'public', 'fonts', 'gf', 'manifest.json')


def step(*args):
    print('ready: ' + ' '.join(args), flush=True)
    code = subprocess.run([sys.executable, *args], cwd=ROOT).returncode
    if code:
        sys.exit(code)


def no_chromium():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        return not os.path.exists(p.chromium.executable_path)


def main(args):
    browser = args[:1] == ['--browser']
    command = args[1:] if browser else args
    if not command:
        sys.exit(__doc__)
    if not os.path.exists(MANIFEST):
        step(os.path.join('tools', 'fetch_fonts.py'), '--from', 'npm')
    if browser and os.environ.get('GITHUB_ACTIONS') == 'true' and no_chromium():
        step('-m', 'playwright', 'install', '--with-deps', 'chromium')
    return subprocess.run([shutil.which(command[0]) or command[0], *command[1:]]).returncode


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
