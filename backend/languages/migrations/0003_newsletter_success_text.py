"""Armenian and Russian versions of the new newsletter thank-you message."""

from django.db import migrations

FIELD = "newsletter_success_text"


def fill(apps, schema_editor):
    from languages.catalog import translation_for

    content = apps.get_model("home", "HomePageContent").objects.filter(pk=1).first()
    if content is None:
        return  # created later with the new defaults (HomePageContent.load fills translations)
    english = getattr(content, f"{FIELD}_en") or getattr(content, FIELD)
    setattr(content, f"{FIELD}_en", english)
    for lang in ("hy", "ru"):
        current = (getattr(content, f"{FIELD}_{lang}") or "").strip()
        if not current or current == english:  # new columns start with the English default
            setattr(content, f"{FIELD}_{lang}", translation_for(english, lang) or "")
    content.save()


class Migration(migrations.Migration):
    dependencies = [
        ("languages", "0002_free_delivery_texts"),
        ("home", "0009_newsletter_success_text"),
    ]

    operations = [migrations.RunPython(fill, migrations.RunPython.noop)]
