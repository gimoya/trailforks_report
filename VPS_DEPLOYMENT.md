# Deploying changes to the VPS

This app is served from `/opt/tf_reports` by the systemd service `tf-reports`. Make changes in the GitHub repository, push them, then update the VPS checkout and restart the service. Treat the repository as the source of truth; avoid editing application files directly on the VPS.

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

Push to the branch that the VPS checkout tracks.

## 3. Log in to the VPS

From Windows Command Prompt, run:

```cmd
ssh root@202.61.241.71
```

Enter the root password when prompted. After login, remain in the VPS shell and run the following commands one at a time or combined.

## 4. Update the VPS checkout

Enter the app directory:

```bash
cd /opt/tf_reports
```

Pull the latest committed changes:

```bash
git pull --ff-only
```

If `git pull` refuses because there are local modifications, inspect them first rather than discarding them.

## 5. Check and restart the app

Check the Node.js server syntax:

```bash
node --check server.js
```

If the syntax check succeeds, restart and inspect the service:

```bash
systemctl restart tf-reports
systemctl status tf-reports --no-pager -l
```

To inspect recent service logs if needed:

```bash
journalctl -u tf-reports -n 50 --no-pager
```

## Routine deployment checklist

1. In your local clone, check the branch and working tree, then pull with `git pull --ff-only`.
2. Edit and test locally.
3. Commit and push to the VPS-tracked branch.
4. From Windows Command Prompt, log in with `ssh root@202.61.241.71`.
5. Run `cd /opt/tf_reports`.
6. Run `git pull --ff-only`.
7. Run `node --check server.js`.
8. Restart `tf-reports` and check its status/logs.
