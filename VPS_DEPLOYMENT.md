# Deploying changes to the VPS

This app is served from `/opt/tf_reports` by the systemd service `tf-reports`. Make changes in the GitHub repository, push them, then fast-forward the VPS checkout and restart the service. Treat the repository as the source of truth; avoid editing application files directly on the VPS.

## 1. Sync your local clone before editing

On your development machine, make sure you are on the intended branch and check for local changes before pulling:

```bash
git status --short --branch
git pull --ff-only
```

If you have uncommitted changes, review and commit or stash them before pulling. If the branch has no upstream, pull explicitly from the correct remote and branch, for example `git pull --ff-only origin <branch>`.

## 2. Make, test, commit, and push the change

Edit and test the files locally, then review and commit the change:

```bash
git diff
git add <files>
git commit -m "Describe the change"
git push
```

Push to the branch that the VPS checkout tracks. If you are unsure which branch that is, check the VPS first using the commands in the next section.

## 3. Update the VPS checkout

Connect to the VPS over SSH and inspect the checkout before pulling:

```bash
cd /opt/tf_reports
git status --short --branch
git remote -v
git branch -vv
```

Confirm the branch and upstream are the ones you pushed to. If `git status` shows local modifications or untracked files, stop and inspect them before proceeding; do not discard them blindly.

Pull the latest commit with fast-forward-only behavior:

```bash
git pull --ff-only
```

If this reports that the branch has no upstream, use the correct remote and branch explicitly, for example `git pull --ff-only origin <branch>`.

## 4. Check and restart the app

Check the JavaScript syntax, then restart the app so Node loads the updated files:

```bash
node --check /opt/tf_reports/server.js
sudo systemctl restart tf-reports
sudo systemctl status tf-reports --no-pager -l
```

If the syntax check fails, do not restart; fix the error in the repository, push the correction, and pull again.

## 5. Verify the deployment

Test the app directly on the VPS, then through the public domain:

```bash
curl -i http://127.0.0.1:8765/
curl -i http://127.0.0.1:8765/icons/Trailforks_Icon.svg
curl -i https://tfreport.tiroltrailhead.com/icons/Trailforks_Icon.svg
```

The image requests should return `200 OK` and the SVG should have `Content-Type: image/svg+xml`.

- If the localhost image request returns `404`, check that `/icons/Trailforks_Icon.svg` is included in the `STATIC` object in `server.js` and that `icons/Trailforks_Icon.svg` exists in `/opt/tf_reports` with the same capitalization. Confirm the VPS pulled the commit containing the fix, then restart `tf-reports`.
- If localhost returns `200` but the public URL does not, check the nginx virtual host and proxy configuration for `tfreport.tiroltrailhead.com`.

For app logs after a restart:

```bash
sudo journalctl -u tf-reports -n 50 --no-pager
```

## Routine deployment checklist

1. In your local clone, check the branch and working tree, then pull with `git pull --ff-only`.
2. Edit and test locally.
3. Commit and push to the VPS-tracked branch.
4. SSH to the VPS and confirm `/opt/tf_reports` has no unexpected local changes.
5. Run `git pull --ff-only` on the VPS.
6. Run `node --check /opt/tf_reports/server.js`.
7. Restart `tf-reports`.
8. Verify the localhost and public URLs.
