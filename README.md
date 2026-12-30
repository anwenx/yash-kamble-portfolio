# Yash Kamble: portfolio

Plain HTML, CSS and JavaScript. No build step.

Preview: `python3 -m http.server 8000`, then open http://localhost:8000

## Deploy to GitHub Pages
```bash
git clone https://github.com/anwenx/yash-kamble-portfolio.git
cd yash-kamble-portfolio
git rm -q index.js                      # old script, replaced by script.js
unzip -o ~/Downloads/yash-portfolio.zip -d .
git add -A
git commit -m "Redesign portfolio with 3D black and violet theme"
git push
```
Pages redeploys in a minute or two. Hard refresh with Ctrl+Shift+R.
