# Publishing Reel Studio

Keep main ready to install. Users receive merged changes whenever they run `git pull --ff-only`. Tags identify tested releases. There is no background updater.

## First publication

1. Confirm the GitHub destination is `odaiclet/reel-studio`. If it changes, replace every clone link and assistant prompt in README.md. Choose the software license and contribution terms you want. The bundled licenses cover the fonts only.
2. Review `git ls-files` and `git status --ignored`. Keep .env, credentials, personal files and browser exports out of Git. Publish only this repository.
3. Create an empty GitHub repository and connect it with `git remote add origin https://github.com/odaiclet/reel-studio.git`. After the checks below, push with `git push -u origin main`.

## Each release

1. Develop on a branch. Update package.json and both languages in CHANGELOG.md. Increment patch for fixes, minor for features, major for breaking changes. Announce runtime or data migrations before shipping.
2. Keep existing storage keys. Test migrations against a disposable profile with saved Reels, weekly plans and image drafts. Avoid destructive migrations and provide a backup path before any incompatible change.
3. Run `npm run check` and `npm start` in a clean clone without credentials. Check both languages, profile persistence, a script prompt, PNG export and the footer. Test a fast-forward upgrade from the previous release with a dummy ignored .env and the same browser origin.
4. Merge tested changes to main and push. For version 0.1.0 run `git tag -a v0.1.0 -m "Reel Studio 0.1.0"` and `git push origin v0.1.0`. Substitute the new version each time. Publish matching GitHub release notes in both languages.
5. If a regression ships, revert the faulty commit on a branch, retest and publish a patch. Never rewrite published history or move an existing tag. Check data compatibility before recommending a downgrade.
