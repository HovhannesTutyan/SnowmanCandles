"""Armenian and Russian versions of the new Contact page texts."""

from django.db import migrations

FIELDS = ["contact_title", "contact_text"]


def fill(apps, schema_editor):
    from languages.catalog import translation_for

    content = apps.get_model("home", "HomePageContent").objects.filter(pk=1).first()
    if content is None:
        return  # created later with the new defaults (HomePageContent.load fills translations)
    for field in FIELDS:
        english = getattr(content, f"{field}_en") or getattr(content, field)
        setattr(content, f"{field}_en", english)
        for lang in ("hy", "ru"):
            current = (getattr(content, f"{field}_{lang}") or "").strip()
            if not current or current == english:  # new columns start with the English default
                setattr(content, f"{field}_{lang}", translation_for(english, lang) or "")
    content.save()


class Migration(migrations.Migration):
    dependencies = [
        ("languages", "0003_newsletter_success_text"),
        ("home", "0010_contact_page"),
    ]

    operations = [migrations.RunPython(fill, migrations.RunPython.noop)]
