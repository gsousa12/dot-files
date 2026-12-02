#!/usr/bin/env python3
"""Restaura as preferências locais do backup no Anki Desktop para Linux."""

import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import NamedTemporaryFile

from aqt.profiles import ProfileManager

BACKUP = Path(__file__).with_name("backup.json")
GLOBAL_KEYS = {
    "answer_keys", "browser_layout", "currentTagsCollapsed", "defaultLang",
    "updates", "check_for_updates", "check_for_addon_updates", "theme", "uiScale",
    "reduce_motion", "minimalist_mode", "spacebar_rates_card",
    "hide_top_bar", "hide_bottom_bar",
}
PROFILE_KEYS = {
    "allowHTML", "autoSync", "deleteMedia", "importMode", "lastColour",
    "lastHighlightColor", "lastTextColor", "numBackups", "stripHTML", "syncMedia",
    "autoSyncMediaMinutes", "browserTableTooltips", "middleClickPasteEnabled",
    "networkTimeout",
}
BETTER_SEARCH = "1052724801"
DEEP_DIVE = "1498951013"
REVIEW_EDITOR = "2117554822"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_text(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, mode="w", encoding="utf-8", delete=False) as file:
        temporary = Path(file.name)
        file.write(text)
    temporary.replace(path)


def write_json(path, data):
    write_text(path, json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n")


def choose_profile(db, requested):
    names = [row[0] for row in db.execute("SELECT name FROM profiles WHERE name != '_global'")]
    if requested in names:
        return requested
    if requested is None and len(names) == 1:
        return names[0]
    raise SystemExit("Informe um perfil existente em --perfil. Perfis: " + ", ".join(names))


def deep_dive_config(addon_root, profile):
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", profile).strip("._-") or "default"
    return addon_root / DEEP_DIVE / "user_files" / "config" / f"{safe_name}.json"


def profile_settings(db, manager, profile):
    row = db.execute("SELECT data FROM profiles WHERE name = ?", (profile,)).fetchone()
    return manager._unpickle(row[0])


def select_keys(settings, keys):
    return {key: value for key, value in settings.items() if key in keys}


def restore(base, requested):
    backup = read_json(BACKUP)
    root = base / "addons21"
    addons = backup["complementos"]
    if not all(code.isdecimal() for code in addons):
        raise SystemExit("O backup contém um código de complemento inválido.")
    missing = [code for code in addons if not (root / code / "meta.json").is_file()]
    if missing:
        raise SystemExit("Instale no Anki os complementos com estes códigos: " + ", ".join(missing))
    metadata = {code: read_json(root / code / "meta.json") for code in addons}

    db_path = base / "prefs21.db"
    if not db_path.is_file():
        raise SystemExit("Abra o Anki uma vez para criar o perfil e feche-o antes de restaurar.")
    manager = ProfileManager(base)
    with closing(sqlite3.connect(db_path)) as db, db:
        profile = choose_profile(db, requested)
        global_settings = select_keys(backup["preferencias"]["globais"], GLOBAL_KEYS)
        if "answer_keys" in global_settings:
            global_settings["answer_keys"] = {
                int(number): key for number, key in global_settings["answer_keys"].items()
            }
        profile_overrides = select_keys(backup["preferencias"]["perfil"], PROFILE_KEYS)
        for name, overrides in (("_global", global_settings), (profile, profile_overrides)):
            stored = profile_settings(db, manager, name)
            stored.update(overrides)
            db.execute("UPDATE profiles SET data = ? WHERE name = ?", (manager._pickle(stored), name))

    for code, settings in addons.items():
        meta = metadata[code]
        meta["disabled"] = not settings["ativo"]
        if "config" in settings:
            meta["config"] = settings["config"]
        if code == REVIEW_EDITOR and "supporter_opt_out" in settings:
            meta["supporter_opt_out"] = settings["supporter_opt_out"]
        if code == BETTER_SEARCH:
            files = root / code / "user_files"
            for filename in ("config_old", "config_new", "use_this_version"):
                if filename in settings.get("arquivos", {}):
                    write_text(files / filename, settings["arquivos"][filename])
        if code == DEEP_DIVE:
            if "config_perfil" in settings:
                write_json(deep_dive_config(root, profile), settings["config_perfil"])
            flag = root / code / "user_files" / "pinned_disabled.flag"
            if settings.get("widgets_fixados", True):
                flag.unlink(missing_ok=True)
            else:
                write_text(flag, "")
        write_json(root / code / "meta.json", meta)
    print(f"Preferências e {len(addons)} complementos restaurados no perfil {profile}.")


if __name__ == "__main__":
    default_base = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / "Anki2"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", type=Path, default=default_base)
    parser.add_argument("--perfil")
    args = parser.parse_args()
    restore(args.base.expanduser().resolve(), args.perfil)
