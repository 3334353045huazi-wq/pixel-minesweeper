# Pixel Minesweeper

This is a zero-dependency static minesweeper game. Open `index.html` directly on a computer, or publish the folder to a static host for iPhone use.

## iPhone testing

The `file:///C:/...` address only works on this computer. For iPhone testing, serve the folder over HTTP and open that address on the phone while both devices are on the same Wi-Fi.

```powershell
python -m http.server 8080
```

Then open `http://YOUR_COMPUTER_IP:8080/` on the iPhone.

## iPhone install

After publishing to GitHub Pages, Netlify, Vercel, or any static host:

1. Open the website in Safari.
2. Tap Share.
3. Tap Add to Home Screen.

The app includes a web manifest, icons, and a service worker so it can behave like a small offline web app after it has loaded once from an HTTP or HTTPS address.
