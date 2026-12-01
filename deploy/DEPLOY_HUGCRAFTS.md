# Deploying the `seo-and-hugcrafts` branch to hugcrafts.am

**Repository:** https://github.com/HovhannesTutyan/SnowmanCandles
**Branch:** `seo-and-hugcrafts` (one commit on top of `main`)
**Stack:** Django 5.2 (gunicorn) behind Apache, React frontend built with Vite, SQLite database.

## What this release changes on the server

1. **Django must answer every page request.** Each page now gets its own title, description, language links, preview tags, structured data and text from Django. If Apache serves `frontend/dist/index.html` itself (`DocumentRoot`, `FallbackResource` or rewrites to `index.html`), search engines get an empty page. The Apache config below sends everything to Django except `/assets/`, `/media/` and `/static/`.
2. **New URLs served by Django:** `/robots.txt` and `/sitemap.xml`. Unknown URLs now return a real 404.
3. **New settings in `backend/.env`:** `SITE_URL`, `SECURE_SSL_REDIRECT` and `SECURE_HSTS_SECONDS`. The existing `BEHIND_PROXY` is now required. Image URLs in the API currently come out as `http://`; with `SITE_URL` set they use `https://hugcrafts.am`.
4. **http → https and www → main address redirects.**
5. **Browser caching:** `/assets/` for a year (the file names are hashed), `/media/` for 30 days, `/static/` for a day.
6. **Two database migrations:** new SEO fields, and the shop's name becomes "HugCrafts".

**Order matters:** do not turn on `SECURE_SSL_REDIRECT=True` until Apache sends `X-Forwarded-Proto: https` (step 5). Otherwise every page redirects to itself.

Throughout this document, `/srv/CelebCandles` is the project folder. Replace it with the real path.

---

## 0. Record the current setup

```bash
sudo ss -ltnp | grep -E ':80 |:443 |:8000 '
systemctl list-units --type=service | grep -i -E 'gunicorn|candle|hug'
ls -l /etc/apache2/sites-enabled/
```

Note three things:
- **Gunicorn's port.** Plain http currently reaches gunicorn directly (`Server: gunicorn`), so it is probably bound to `:80` or `0.0.0.0`.
- **The gunicorn service name.** It is called `hugcrafts` below.
- **The active https site file.** With certbot it is often `*-le-ssl.conf`.

## 1. Back up

```bash
cd /srv/CelebCandles/backend
cp db.sqlite3 ~/db-backup-$(date +%F).sqlite3
cp .env ~/env-backup-$(date +%F)
sudo cp -r /etc/apache2/sites-available ~/apache-backup-$(date +%F)
```

## 2. Code, build, migrations

```bash
cd /srv/CelebCandles
git fetch origin
git checkout seo-and-hugcrafts
git pull

cd frontend
node -v                       # 20 or newer
npm ci
npm run build                 # writes frontend/dist/

cd ../backend
source .venv/bin/activate
pip install -r requirements.txt
pip install gunicorn          # not listed in requirements.txt
python manage.py migrate      # home.0007, seo.0001, shop.0009
python manage.py collectstatic --noinput
python manage.py check --deploy
```

`check --deploy` will still warn about HSTS (`SECURE_HSTS_SECONDS`), which is expected at this stage. Any other warning should be looked at.

## 3. Gunicorn: bind to localhost only

Edit the existing service, or create `/etc/systemd/system/hugcrafts.service`:

```ini
[Unit]
Description=HugCrafts (gunicorn)
After=network.target

[Service]
User=<owner of /srv/CelebCandles>
WorkingDirectory=/srv/CelebCandles/backend
ExecStart=/srv/CelebCandles/backend/.venv/bin/gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now hugcrafts      # or: sudo systemctl restart <existing service>
curl -I http://127.0.0.1:8000/en           # expect 200
```

Port 80 must be free for Apache afterwards.

## 4. `backend/.env`, first round

Keep `SECRET_KEY` and everything else that is already there. Add or change these lines:

```ini
DEBUG=False
SITE_URL=https://hugcrafts.am
ALLOWED_HOSTS=hugcrafts.am,www.hugcrafts.am
CSRF_TRUSTED_ORIGINS=https://hugcrafts.am,https://www.hugcrafts.am
BEHIND_PROXY=True
SECURE_SSL_REDIRECT=False
```

Remove `SERVE_MEDIA` if it's present, since Apache serves `/media/`. Then restart gunicorn: `sudo systemctl restart hugcrafts`.

## 5. Apache

```bash
sudo a2enmod ssl proxy proxy_http headers deflate
```

Site config: keep the existing certificate lines and replace everything else with the following.

```apache
<VirtualHost *:80>
    ServerName hugcrafts.am
    ServerAlias www.hugcrafts.am
    Redirect permanent / https://hugcrafts.am/
</VirtualHost>

<VirtualHost *:443>
    ServerName hugcrafts.am
    ServerAlias www.hugcrafts.am
    # --- existing SSL lines (SSLCertificateFile, SSLCertificateKeyFile, Include …) ---

    # Built JS/CSS: hashed file names, cache for a year
    Alias /assets/ /srv/CelebCandles/frontend/dist/assets/
    <Directory /srv/CelebCandles/frontend/dist/assets>
        Require all granted
        Header set Cache-Control "public, max-age=31536000, immutable"
    </Directory>

    # Uploaded photos/videos: new uploads always get a new file name
    Alias /media/ /srv/CelebCandles/backend/media/
    <Directory /srv/CelebCandles/backend/media>
        Require all granted
        Header set Cache-Control "public, max-age=2592000"
    </Directory>

    # Django admin static files (collectstatic)
    Alias /static/ /srv/CelebCandles/backend/staticfiles/
    <Directory /srv/CelebCandles/backend/staticfiles>
        Require all granted
        Header set Cache-Control "public, max-age=86400"
    </Directory>

    AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml application/xml text/plain

    # Everything else (pages, robots.txt, sitemap.xml, /api/, /admin/) -> Django
    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "https"
    ProxyPass /assets/ !
    ProxyPass /media/ !
    ProxyPass /static/ !
    ProxyPass / http://127.0.0.1:8000/
    ProxyPassReverse / http://127.0.0.1:8000/
</VirtualHost>
```

Remove from the old config anything that serves the frontend's `index.html` directly: `DocumentRoot …/frontend/dist`, `FallbackResource`, or `RewriteRule … index.html`.

```bash
sudo apachectl configtest     # "Syntax OK"
sudo systemctl reload apache2
```

Apache runs as `www-data` and needs read access to `frontend/dist/assets`, `backend/media` and `backend/staticfiles`, and `x` permission on each parent folder.

## 6. www.hugcrafts.am

1. **DNS:** add an `A` record for `www` with the same IP as `hugcrafts.am`. Today `www.hugcrafts.am` doesn't resolve.
2. **Certificate:** once it resolves, add `www` to the certificate:
   ```bash
   sudo certbot --apache -d hugcrafts.am -d www.hugcrafts.am
   ```

## 7. Turn on the https redirect

First confirm that https through Apache answers 200:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://hugcrafts.am/en     # must be 200
```

Then set this in `backend/.env` and restart gunicorn (`sudo systemctl restart hugcrafts`):

```ini
SECURE_SSL_REDIRECT=True
```

**Later:** after one to two weeks with no https problems, add `SECURE_HSTS_SECONDS=31536000` and restart gunicorn. Browsers cache this setting, so don't add it earlier.

## 8. Checks

| Command | Expected |
| --- | --- |
| `curl -I http://hugcrafts.am/` | `301`, `Location: https://hugcrafts.am/` |
| `curl -I https://www.hugcrafts.am/` | `301`, `Location: https://hugcrafts.am/` |
| `curl -s https://hugcrafts.am/robots.txt` | ends with `Sitemap: https://hugcrafts.am/sitemap.xml` |
| `curl -s https://hugcrafts.am/sitemap.xml \| head -5` | XML starting with `<urlset` |
| `curl -s https://hugcrafts.am/en \| grep "<title"` | `<title data-ssr>HugCrafts — hand-painted candles &amp; candle sets</title>` |
| `curl -s https://hugcrafts.am/en \| grep -c 'rel="alternate"'` | `4` |
| `curl -s -o /dev/null -w "%{http_code}" https://hugcrafts.am/no-such-page` | `404` |
| `curl -s https://hugcrafts.am/api/candles/ \| grep -o '"image":"[^"]*"' \| head -2` | addresses start with `https://hugcrafts.am/media/` |
| `curl -sI https://hugcrafts.am/assets/<any .js file in dist/assets> \| grep -i cache-control` | `public, max-age=31536000, immutable` |
| `curl -sI https://hugcrafts.am/en \| grep -i cache-control` | contains `no-cache` (pages are never cached) |

In the browser:
- **The shop:** https://hugcrafts.am opens and works in all three languages. Opening a product page and adding it to the basket works.
- **The admin:** https://hugcrafts.am/admin/ shows "HugCrafts Admin" and a "Search engine settings" entry.
- **Google's data:** run a product page URL through https://search.google.com/test/rich-results. Expected: "Product" and "Breadcrumbs" detected.

## Rollback

```bash
cd /srv/CelebCandles && git checkout main
cd frontend && npm ci && npm run build
cp ~/env-backup-<date> /srv/CelebCandles/backend/.env
sudo systemctl restart hugcrafts
```

The old code runs fine with the migrated database. Restore `~/db-backup-<date>.sqlite3` only if really needed, because doing so loses orders placed since the backup. To undo the Apache change, copy the backed-up site file back and run `sudo systemctl reload apache2`.

## When done

1. **Report back:** send the output of the checks in step 8.
2. **Merge:** merge `seo-and-hugcrafts` into `main` on GitHub, so later deployments come from `main`.
