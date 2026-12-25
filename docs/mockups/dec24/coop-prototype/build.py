"""Inline the CSS and scripts into one index.html (images and fonts stay files)."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
css = (src / 'style.css').read_text()
js = '\n'.join((src / f).read_text() for f in ['common.js', 'sort.js', 'tent.js', 'mockups.js', 'lobbyItems.js', 'lobby.js', 'app.js'])
body = (src / 'body.html').read_text()
html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hike in the Woods · Co-op games</title>
<meta name="claude:search" content="A gallery of nine co-op minigames for a pixel-art hiking board game, in a dark green handheld-GPS look. Two are playable in the browser, a sorting puzzle where each player's field notes only make sense together and a hedge maze where players fetch tent pieces back to camp, along with a lobby clearing to walk around in while players join. The other seven are drawn mock-ups with how each plays and its tiers.">
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{js}
</script>
</body>
</html>
"""
(root / 'index.html').write_text(html)
print('index.html', len(html))
