"""Enable pg_trgm extension when running against PostgreSQL (no-op on SQLite)."""

from django.db import migrations


def enable_pg_trgm(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm;")


def noop_reverse(apps, schema_editor):
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("traditions", "0002_shlokaofday_textcollection_verseentry"),
    ]

    operations = [
        migrations.RunPython(enable_pg_trgm, reverse_code=noop_reverse),
    ]
