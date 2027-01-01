# Evil Sudoku

A small website for GitHub Pages. GitHub builds it by itself after every change.

## Add a new guide

1. Open the folder `_posts` and choose **Add file**, then **Create new file**.
2. Name it like this: `2027-02-01-my-new-guide.md` (date first, then the address of the page).
3. Copy the text from `_drafts/article-template.md` into it and change it.
4. Choose **Commit changes**. The guide is online after about two minutes.

## Where things are

| File | What it is |
| --- | --- |
| `_config.yml` | Website name and your email |
| `index.html` | Home page text, title and description |
| `_includes/game.html` | The board and its buttons |
| `assets/js/game.js` | The game |
| `assets/js/engine.js` | The solver, the hints and the levels |
| `assets/js/puzzles.js` | The puzzle bank |
| `assets/css/` | The look of the website |
| `assets/downloads/` | The printable PDFs |
| `_posts/` | Guides |

To change a Google title, edit `seo_title` at the top of that page. To change the description, edit `description`.
