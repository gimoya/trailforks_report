# Deploying changes to the VPS

This app is served from `/opt/tf_reports` by the systemd service `tf-reports`. Make changes in the GitHub repository, push them, then update the VPS checkout and restart the service. Treat the repository as the source of truth; avoid editing application files directly on the VPS.

## Quick deploy (from Windows Command Prompt)

Log in and deploy with one SSH command. Use double quotes around the remote command in Windows Command Prompt:

```cmd
ssh root@202.61.241.71 "cd /opt/tf_reports && git pull --ff-only && node --check server.js && systemctl restart tf-reports && systemctl status tf-reports --no-pager -l"
```

Each step runs only if the previous step succeeds. You can also log in first with `ssh root@202.61.241.71`, then run the deployment commands below separately.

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

## 3. Deploy on the VPS

Log in:

```bash
ssh root@202.61.241.71
```

After the change has been pushed, run this command in the SSH session to pull it, check the server syntax, restart the service, and show its status:

```bash
cd /opt/tf_reports && git pull --ff-only && node --check server.js && systemctl restart tf-reports && systemctl status tf-reports --no-pager -l
```

If the command stops, inspect the reported error before trying again. In particular, if `git pull` refuses because there are local modifications, inspect them first rather than discarding them.

To inspect recent service logs if needed:

```bash
journalctl -u tf-reports -n 50 --no-pager
```

## Routine deployment checklist

1. In your local clone, check the branch and working tree, then pull with `git pull --ff-only`.
2. Edit and test locally.
3. Commit and push to the VPS-tracked branch.
4. Log in with `ssh root@202.61.241.71`.
5. Run the combined VPS deployment command above.
