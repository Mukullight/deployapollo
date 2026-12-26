# Apollo Research application: Mukul Namagiri

Portfolio, CV and cover letter for the Research Scientist/Engineer, AI Monitoring role at Apollo Research, San Francisco.

## Live site

- [Portfolio](https://mukullight.github.io/deployapollo/)
- [CV (PDF)](https://mukullight.github.io/deployapollo/assets/Mukul_Namagiri_CV_Apollo.pdf)
- [Cover letter (PDF)](https://mukullight.github.io/deployapollo/assets/Mukul_Namagiri_Cover_Letter_Apollo.pdf)

## Live dashboards

| Project | Dashboard | Documentation | Source |
|---|---|---|---|
| Monitor Lab | [Open dashboard](https://monitor-lab-opal.vercel.app/) | [Write-up](https://mukullight.github.io/deployapollo/writeups/monitor-lab/) | [Source](https://github.com/Mukullight/deployapollo/tree/main/fine-tuning-projects) |
| Watcher test bench | [Open dashboard](https://watcher-dashboard-inky.vercel.app/) | [Write-up](https://mukullight.github.io/deployapollo/writeups/watcher-test-bench/) | [Source](https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects) |
| Security cascade | [Open dashboard](https://security-cascade.vercel.app/) | [Write-up](https://mukullight.github.io/deployapollo/writeups/security-cascade/) | [Source](https://github.com/Mukullight/deployapollo/tree/main/hierarchical-projects/security-cascade) |
| Side-task arena | [Open dashboard](https://side-task-arena.vercel.app/) | [Write-up](https://mukullight.github.io/deployapollo/writeups/side-task-arena/) | [Source](https://github.com/Mukullight/deployapollo/tree/main/control-setting-projects/side-task-arena) |

## The four monitoring dashboards

Write-ups for Monitor lab, the Watcher test bench, Security cascade and Side-task arena live in `docs/writeups/`. One platform runs all four, from a Kaggle GPU to a live dashboard ([ops/ARCHITECTURE.md](ops/ARCHITECTURE.md)):

![The platform: a control plane on the laptop, Kaggle, GitHub and Vercel](docs/images/diagrams/platform.svg)

## Working on it

Built with MkDocs and a custom theme (`theme/main.html`, `docs/assets/site.css`, `docs/assets/site.js`).

```
mkdocs serve                       # preview locally
python3 application/build.py       # rebuild both PDFs and the social card (needs google-chrome and pdfinfo)
python3 application/contours.py    # redraw the contour-line artwork (needs numpy and matplotlib)
mkdocs gh-deploy                   # publish to the gh-pages branch
```

- Both PDFs keep the layout and text of the AE Studio application, in the Apollo palette (graphite, paper, mint). Each is one complete HTML page, text and styles together: `application/cv.html` for the CV and `application/cover_letter.html` for the cover letter.
- The cover-letter PDF has its own text. The site's Cover Letter page (`docs/about_me/me.md`) is separate, so editing one does not change the other.
- If the GitHub repository gets a name other than `ap_application`, update `site_url` in `mkdocs.yml` and the `ap_application` links in `application/cv.html` and `application/cover_letter.html`, then rebuild the PDFs.

This is a personal application and is not affiliated with Apollo Research.
