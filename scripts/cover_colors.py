"""Extract paper and ink colours from cover artwork."""
from pathlib import Path
from PIL import Image

SNAPSHOT = Path(__file__).resolve().parents[1] / "content" / "bookshelf.json"


def accent(image):
    # The outer paper is more likely to be the background than the title.
    # Group near-identical shades, giving the edges twice the interior weight.
    from collections import Counter
    pixels = image.convert("RGB").resize((96, 144), Image.Resampling.NEAREST)
    votes = Counter(pixels.getdata())
    for box in [(0, 0, 96, 16), (0, 128, 96, 144), (0, 16, 10, 128), (86, 16, 96, 128)]:
        votes.update(pixels.crop(box).getdata())
    # Bin nearby pixels and use the most frequent actual shade per bin.
    bins = {}
    for rgb, count in votes.most_common():
        key = tuple(v // 32 for v in rgb)
        if key not in bins:
            bins[key] = [rgb, 0]
        bins[key][1] += count
    votes = dict(sorted(bins.values(), key=lambda item: -item[1])[:48])
    def support(rgb):
        return sum(n for other, n in votes.items()
                   if max(abs(x-y) for x,y in zip(rgb, other)) <= 24)
    paper = max(votes, key=lambda rgb: support(rgb) + votes[rgb])

    def luminance(rgb):
        channels = [v / 255 for v in rgb]
        return sum(w * (v / 12.92 if v <= .04045 else ((v+.055)/1.055)**2.4)
                   for w, v in zip((.2126, .7152, .0722), channels)) + .05
    bg = luminance(paper)
    candidates = [rgb for rgb, count in votes.items()
                  if count > 110 and max(bg, luminance(rgb)) / min(bg, luminance(rgb)) >= 4.5]
    ink = max(candidates, key=lambda rgb: votes[rgb]**.5 * (30 + max(rgb)-min(rgb)),
              default=(0,0,0) if bg**2 > .0525 else (255,255,255))
    return "#%02x%02x%02x" % paper, "#%02x%02x%02x" % ink
